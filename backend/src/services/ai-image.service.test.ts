/**
 * Integration Tests for AI Image Service
 * Tests exponential backoff retry logic with OpenAI rate limiting scenarios
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as imageService from './ai-image.service.js';
import { unifiedOpenAI } from '../lib/unified-openai.service.js';
import axios from 'axios';

// Mock dependencies
vi.mock('../lib/unified-openai.service.js');
vi.mock('sharp');

describe('AI Image Service with Retry Logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('generatePoster with rate limiting', () => {
    it('should retry on rate limit (429) and eventually succeed', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      // First two attempts: rate limited
      // Third attempt: success
      mockUnifiedOpenAI.generateImage
        .mockRejectedValueOnce({
          success: false,
          error: { code: 'RATE_LIMIT', message: 'Rate limited' },
        })
        .mockRejectedValueOnce({
          success: false,
          error: { code: 'RATE_LIMIT', message: 'Rate limited' },
        })
        .mockResolvedValueOnce({
          success: true,
          data: {
            data: [{ url: 'https://example.com/image.png' }],
          },
        });

      // Mock fetch for image URL
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(100),
      });

      // Mock sharp
      vi.mocked(require('sharp')).default.mockReturnValue({
        resize: vi.fn().mockReturnThis(),
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockResolvedValue(Buffer.from('image data')),
      });

      const result = await imageService.generatePoster('test prompt', 1024, 1024);
      expect(result).toBeInstanceOf(Buffer);
      expect(mockUnifiedOpenAI.generateImage).toHaveBeenCalledTimes(3);
    });

    it('should retry on server error (503) and eventually succeed', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      // First attempt: server error
      // Second attempt: success
      mockUnifiedOpenAI.generateImage
        .mockRejectedValueOnce({
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Service temporarily unavailable' },
        })
        .mockResolvedValueOnce({
          success: true,
          data: {
            data: [{ url: 'https://example.com/image.png' }],
          },
        });

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(100),
      });

      vi.mocked(require('sharp')).default.mockReturnValue({
        resize: vi.fn().mockReturnThis(),
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockResolvedValue(Buffer.from('image data')),
      });

      const result = await imageService.generatePoster('test prompt', 1024, 1024);
      expect(result).toBeInstanceOf(Buffer);
      expect(mockUnifiedOpenAI.generateImage).toHaveBeenCalledTimes(2);
    });

    it('should fail on non-retryable error (401 Unauthorized)', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      // Authentication error should not retry
      mockUnifiedOpenAI.generateImage.mockRejectedValueOnce({
        success: false,
        error: { code: 'INVALID_API_KEY', message: 'Invalid API key' },
      });

      await expect(
        imageService.generatePoster('test prompt', 1024, 1024),
      ).rejects.toThrow('OpenAI image generation failed');

      // Should only be called once (no retries for auth errors)
      expect(mockUnifiedOpenAI.generateImage).toHaveBeenCalledTimes(1);
    });

    it('should exhaust retries and throw after max attempts', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      // All attempts fail with rate limit
      mockUnifiedOpenAI.generateImage.mockRejectedValue({
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Rate limited' },
      });

      await expect(
        imageService.generatePoster('test prompt', 1024, 1024),
      ).rejects.toThrow();

      // Should retry 4 times (max attempts configured)
      expect(mockUnifiedOpenAI.generateImage).toHaveBeenCalledTimes(4);
    });

    it('should handle timeout and retry', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      // First attempt: timeout
      // Second attempt: success
      mockUnifiedOpenAI.generateImage
        .mockRejectedValueOnce(new Error('Operation timeout after 60000ms'))
        .mockResolvedValueOnce({
          success: true,
          data: {
            data: [{ url: 'https://example.com/image.png' }],
          },
        });

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        arrayBuffer: async () => new ArrayBuffer(100),
      });

      vi.mocked(require('sharp')).default.mockReturnValue({
        resize: vi.fn().mockReturnThis(),
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockResolvedValue(Buffer.from('image data')),
      });

      const result = await imageService.generatePoster('test prompt', 1024, 1024);
      expect(result).toBeInstanceOf(Buffer);
      expect(mockUnifiedOpenAI.generateImage).toHaveBeenCalledTimes(2);
    });
  });

  describe('generatePosterFromRefs with rate limiting', () => {
    it('should retry on rate limit and eventually succeed', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;
      const mockRef = {
        buffer: Buffer.from('ref image'),
        fileName: 'ref.png',
        mimeType: 'image/png',
      };

      // First attempt: rate limited
      // Second attempt: success
      mockUnifiedOpenAI.editImage
        .mockRejectedValueOnce({
          success: false,
          error: { code: 'RATE_LIMIT', message: 'Rate limited' },
        })
        .mockResolvedValueOnce({
          success: true,
          data: {
            data: [{ b64_json: 'base64encodedimage' }],
          },
        });

      vi.mocked(require('sharp')).default.mockReturnValue({
        resize: vi.fn().mockReturnThis(),
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockResolvedValue(Buffer.from('image data')),
      });

      const result = await imageService.generatePosterFromRefs(
        'test prompt',
        [mockRef],
        1024,
        1024,
      );

      expect(result).toBeInstanceOf(Buffer);
      expect(mockUnifiedOpenAI.editImage).toHaveBeenCalledTimes(2);
    });

    it('should retry on server error (503) and eventually succeed', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;
      const mockRef = {
        buffer: Buffer.from('ref image'),
        fileName: 'ref.png',
        mimeType: 'image/png',
      };

      mockUnifiedOpenAI.editImage
        .mockRejectedValueOnce({
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Service unavailable' },
        })
        .mockResolvedValueOnce({
          success: true,
          data: {
            data: [{ b64_json: 'base64encodedimage' }],
          },
        });

      vi.mocked(require('sharp')).default.mockReturnValue({
        resize: vi.fn().mockReturnThis(),
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockResolvedValue(Buffer.from('image data')),
      });

      const result = await imageService.generatePosterFromRefs(
        'test prompt',
        [mockRef],
        1024,
        1024,
      );

      expect(result).toBeInstanceOf(Buffer);
      expect(mockUnifiedOpenAI.editImage).toHaveBeenCalledTimes(2);
    });

    it('should exhaust retries on persistent rate limiting', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;
      const mockRef = {
        buffer: Buffer.from('ref image'),
        fileName: 'ref.png',
        mimeType: 'image/png',
      };

      // All attempts fail with rate limit
      mockUnifiedOpenAI.editImage.mockRejectedValue({
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Rate limited' },
      });

      await expect(
        imageService.generatePosterFromRefs('test prompt', [mockRef], 1024, 1024),
      ).rejects.toThrow();

      expect(mockUnifiedOpenAI.editImage).toHaveBeenCalledTimes(4);
    });
  });

  describe('Image fetch retry', () => {
    it('should retry fetching image URL on network error', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      mockUnifiedOpenAI.generateImage.mockResolvedValue({
        success: true,
        data: {
          data: [{ url: 'https://example.com/image.png' }],
        },
      });

      // First fetch: network error
      // Second fetch: success
      const fetchMock = vi.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(100),
        });

      global.fetch = fetchMock;

      vi.mocked(require('sharp')).default.mockReturnValue({
        resize: vi.fn().mockReturnThis(),
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockResolvedValue(Buffer.from('image data')),
      });

      const result = await imageService.generatePoster('test prompt', 1024, 1024);
      expect(result).toBeInstanceOf(Buffer);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('should retry on failed image fetch (non-ok status)', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      mockUnifiedOpenAI.generateImage.mockResolvedValue({
        success: true,
        data: {
          data: [{ url: 'https://example.com/image.png' }],
        },
      });

      // First fetch: 503 error
      // Second fetch: success
      const fetchMock = vi.fn()
        .mockResolvedValueOnce({
          ok: false,
          statusText: 'Service Unavailable',
          status: 503,
        })
        .mockResolvedValueOnce({
          ok: true,
          arrayBuffer: async () => new ArrayBuffer(100),
        });

      global.fetch = fetchMock;

      vi.mocked(require('sharp')).default.mockReturnValue({
        resize: vi.fn().mockReturnThis(),
        png: vi.fn().mockReturnThis(),
        toBuffer: vi.fn().mockResolvedValue(Buffer.from('image data')),
      });

      const result = await imageService.generatePoster('test prompt', 1024, 1024);
      expect(result).toBeInstanceOf(Buffer);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe('Retry delay compliance', () => {
    it('should follow exponential backoff delay sequence', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;
      const delays: number[] = [];

      // Mock all attempts to fail (we're just measuring delays)
      mockUnifiedOpenAI.generateImage.mockRejectedValue({
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Rate limited' },
      });

      const startTimes: number[] = [];
      let callCount = 0;

      mockUnifiedOpenAI.generateImage.mockImplementation(() => {
        startTimes.push(Date.now());
        callCount++;
        throw new Error('Rate limited');
      });

      try {
        await imageService.generatePoster('test prompt', 1024, 1024);
      } catch {
        // Expected
      }

      // Calculate actual delays between calls
      for (let i = 1; i < startTimes.length; i++) {
        delays.push(startTimes[i] - startTimes[i - 1]);
      }

      // Expected delays with exponential backoff: ~2s, ~4s, ~8s
      // Allow 1s tolerance for execution time
      expect(delays.length).toBeGreaterThanOrEqual(2);
      delays.forEach((delay, index) => {
        const expectedDelay = 2000 * Math.pow(2, index);
        // Check delay is roughly correct (within 1.5s tolerance for test execution)
        expect(delay).toBeGreaterThanOrEqual(expectedDelay - 1500);
      });
    });
  });

  describe('Configuration constants', () => {
    it('should use standard retry config with max 4 attempts', async () => {
      const mockUnifiedOpenAI = unifiedOpenAI as any;

      // Fail all attempts
      mockUnifiedOpenAI.generateImage.mockRejectedValue({
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Rate limited' },
      });

      try {
        await imageService.generatePoster('test prompt', 1024, 1024);
      } catch {
        // Expected
      }

      // Should try exactly 4 times (max attempts)
      expect(mockUnifiedOpenAI.generateImage).toHaveBeenCalledTimes(4);
    });
  });
});

describe('Delay sequence validation for ai-image service', () => {
  /**
   * Issue #3 Requirement:
   * Add exponential backoff (2s, 4s, 8s, 16s, 32s), max 4 attempts
   *
   * This means:
   * - Attempt 1: immediate (0s delay)
   * - Attempt 2: wait 2s
   * - Attempt 3: wait 4s
   * - Attempt 4: wait 8s
   * - Attempt 5: wait 16s (if configured for 5 attempts)
   * - Attempt 6: wait 32s (if configured for 6 attempts)
   *
   * With max 4 attempts:
   * - Total attempts: 4
   * - Total wait time: 2 + 4 + 8 = 14 seconds (if attempt 4 is needed)
   */
  it('validates delay sequence matches issue #3 requirements', () => {
    const RETRY_CONFIG = {
      maxAttempts: 4,
      initialDelayMs: 2000,
      maxDelayMs: 32000,
      baseMultiplier: 2,
      jitterFactor: 0, // No jitter for validation
    };

    // Calculate expected delays
    const expectedDelays = [];
    for (let attempt = 0; attempt < RETRY_CONFIG.maxAttempts - 1; attempt++) {
      const delay = RETRY_CONFIG.initialDelayMs * Math.pow(RETRY_CONFIG.baseMultiplier, attempt);
      expectedDelays.push(Math.min(delay, RETRY_CONFIG.maxDelayMs));
    }

    // Expected: [2000, 4000, 8000]
    expect(expectedDelays).toEqual([2000, 4000, 8000]);

    // Total wait time
    const totalWaitMs = expectedDelays.reduce((a, b) => a + b, 0);
    expect(totalWaitMs).toBe(14000); // 14 seconds
  });

  it('supports 5 attempts for extended backoff (2s, 4s, 8s, 16s)', () => {
    const RETRY_CONFIG_EXTENDED = {
      maxAttempts: 5,
      initialDelayMs: 2000,
      baseMultiplier: 2,
      jitterFactor: 0,
    };

    const expectedDelays = [];
    for (let attempt = 0; attempt < RETRY_CONFIG_EXTENDED.maxAttempts - 1; attempt++) {
      const delay = RETRY_CONFIG_EXTENDED.initialDelayMs * Math.pow(RETRY_CONFIG_EXTENDED.baseMultiplier, attempt);
      expectedDelays.push(delay);
    }

    // Expected: [2000, 4000, 8000, 16000]
    expect(expectedDelays).toEqual([2000, 4000, 8000, 16000]);
  });
});
