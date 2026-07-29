/**
 * Test suite for error-classifier.ts
 * Verifies Drive error classification for backup decisions
 */

import { describe, it, expect } from 'vitest';
import {
  classifyDriveError,
  shouldRetryBackup,
  backupLocationForError,
  userMessageForBackupError,
  type ClassifiedError,
} from './error-classifier.js';

describe('Error Classifier', () => {
  describe('classifyDriveError - HTTP Status Codes', () => {
    it('classifies 404 Not Found as permanent', () => {
      const error = new Error('File not found');
      (error as any).status = 404;

      const result = classifyDriveError(error);

      expect(result.type).toBe('permanent');
      expect(result.category).toBe('not_found');
      expect(result.retryable).toBe(false);
      expect(result.userMessage).toContain('deleted or inaccessible');
    });

    it('classifies 401 Unauthorized as permanent', () => {
      const error = new Error('Unauthorized');
      (error as any).status = 401;

      const result = classifyDriveError(error);

      expect(result.type).toBe('permanent');
      expect(result.category).toBe('unauthorized');
      expect(result.retryable).toBe(false);
      expect(result.userMessage).toContain('authentication failed');
    });

    it('classifies 403 Forbidden as permanent', () => {
      const error = new Error('Forbidden');
      (error as any).status = 403;

      const result = classifyDriveError(error);

      expect(result.type).toBe('permanent');
      expect(result.category).toBe('forbidden');
      expect(result.retryable).toBe(false);
      expect(result.userMessage).toContain('No permission');
    });

    it('classifies 429 Rate Limit as transient', () => {
      const error = new Error('Too Many Requests');
      (error as any).status = 429;

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.category).toBe('rate_limit');
      expect(result.retryable).toBe(true);
      expect(result.userMessage).toContain('rate limit');
    });

    it('classifies 503 Service Unavailable as transient', () => {
      const error = new Error('Service Unavailable');
      (error as any).status = 503;

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.category).toBe('service_unavailable');
      expect(result.retryable).toBe(true);
      expect(result.userMessage).toContain('temporarily unavailable');
    });

    it('classifies 502 Bad Gateway as transient', () => {
      const error = new Error('Bad Gateway');
      (error as any).status = 502;

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.retryable).toBe(true);
    });

    it('classifies 504 Gateway Timeout as transient', () => {
      const error = new Error('Gateway Timeout');
      (error as any).status = 504;

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.retryable).toBe(true);
    });
  });

  describe('classifyDriveError - Network Errors', () => {
    it('classifies timeout as transient', () => {
      const error = new Error('Request timeout');

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.category).toBe('network_timeout');
      expect(result.retryable).toBe(true);
    });

    it('classifies ETIMEDOUT as transient', () => {
      const error = new Error('ETIMEDOUT');

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.category).toBe('network_timeout');
      expect(result.retryable).toBe(true);
    });

    it('classifies ECONNRESET as transient', () => {
      const error = new Error('ECONNRESET: Connection reset by peer');

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.retryable).toBe(true);
    });

    it('classifies ECONNREFUSED as connection error (transient)', () => {
      const error = new Error('ECONNREFUSED: Connection refused');

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.category).toBe('connection_error');
      expect(result.retryable).toBe(true);
    });
  });

  describe('classifyDriveError - Quota Errors', () => {
    it('classifies temporary quota as transient', () => {
      const error = new Error('User Rate Limit Exceeded');

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.category).toBe('temporary_quota');
      expect(result.retryable).toBe(true);
    });

    it('classifies permanent quota as permanent', () => {
      const error = new Error('Storage quota exceeded');

      const result = classifyDriveError(error);

      expect(result.type).toBe('permanent');
      expect(result.category).toBe('permanent_quota');
      expect(result.retryable).toBe(false);
    });
  });

  describe('classifyDriveError - Credential Errors', () => {
    it('classifies invalid credentials as permanent', () => {
      const error = new Error('Invalid Credentials');

      const result = classifyDriveError(error);

      expect(result.type).toBe('permanent');
      expect(result.category).toBe('invalid_credentials');
      expect(result.retryable).toBe(false);
    });

    it('classifies invalid_grant as permanent', () => {
      const error = new Error('invalid_grant: The access token is invalid');

      const result = classifyDriveError(error);

      expect(result.type).toBe('permanent');
      expect(result.category).toBe('invalid_credentials');
      expect(result.retryable).toBe(false);
    });
  });

  describe('shouldRetryBackup', () => {
    it('returns true for transient errors', () => {
      const classified: ClassifiedError = {
        type: 'transient',
        category: 'rate_limit',
        message: 'Rate limited',
        retryable: true,
        userMessage: 'Rate limited',
      };

      expect(shouldRetryBackup(classified)).toBe(true);
    });

    it('returns false for permanent errors', () => {
      const classified: ClassifiedError = {
        type: 'permanent',
        category: 'not_found',
        message: 'Not found',
        retryable: false,
        userMessage: 'Not found',
      };

      expect(shouldRetryBackup(classified)).toBe(false);
    });

    it('returns false for unknown errors', () => {
      const classified: ClassifiedError = {
        type: 'unknown',
        category: 'unknown',
        message: 'Unknown error',
        retryable: false,
        userMessage: 'Unknown error',
      };

      expect(shouldRetryBackup(classified)).toBe(false);
    });
  });

  describe('backupLocationForError', () => {
    it('returns cache_only for all Drive errors', () => {
      const transientError: ClassifiedError = {
        type: 'transient',
        category: 'network_timeout',
        message: 'Timeout',
        retryable: true,
        userMessage: 'Timeout',
      };

      const permanentError: ClassifiedError = {
        type: 'permanent',
        category: 'not_found',
        message: 'Not found',
        retryable: false,
        userMessage: 'Not found',
      };

      // All Drive failures should fall back to cache_only
      expect(backupLocationForError(transientError)).toBe('cache_only');
      expect(backupLocationForError(permanentError)).toBe('cache_only');
    });
  });

  describe('userMessageForBackupError', () => {
    it('formats user-friendly message without technical details', () => {
      const error: ClassifiedError = {
        type: 'permanent',
        category: 'not_found',
        message: 'File not found (404)',
        statusCode: 404,
        retryable: false,
        userMessage: 'Backup file was deleted or inaccessible on Google Drive',
      };

      const msg = userMessageForBackupError(error);

      expect(msg).not.toContain('404');
      expect(msg).not.toContain('HTTP');
      expect(msg).toContain('deleted or inaccessible');
    });

    it('includes context when provided', () => {
      const error: ClassifiedError = {
        type: 'transient',
        category: 'rate_limit',
        message: 'Rate limited',
        retryable: true,
        userMessage: 'Google Drive API rate limit reached',
      };

      const msg = userMessageForBackupError(error, 'poster_details');

      expect(msg).toContain('Backup status:');
      expect(msg).toContain('rate limit');
    });
  });

  describe('Real-world Error Scenarios', () => {
    it('handles Axios error response object', () => {
      const error = {
        message: 'Request failed with status code 429',
        response: {
          status: 429,
          data: { error: { message: 'Rate Limit Exceeded' } },
        },
      };

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.statusCode).toBe(429);
    });

    it('handles Node.js error codes', () => {
      const error = {
        code: 'ENOTFOUND',
        message: 'getaddrinfo ENOTFOUND drive.google.com',
      };

      const result = classifyDriveError(error);

      expect(result.type).toBe('transient');
      expect(result.message).toContain('ENOTFOUND');
    });

    it('handles Prisma errors', () => {
      const error = {
        message: 'Database connection failed',
        code: 'P1000',
      };

      const result = classifyDriveError(error);

      // Unknown errors are classified conservatively
      expect(result.type).toBe('unknown');
      expect(result.retryable).toBe(false);
    });
  });

  describe('Backup Status Decision Flow', () => {
    it('decides cache_only for transient Drive errors', () => {
      const error = new Error('ETIMEDOUT');
      const classified = classifyDriveError(error);

      expect(classified.type).toBe('transient');
      expect(shouldRetryBackup(classified)).toBe(true);
      expect(backupLocationForError(classified)).toBe('cache_only');
    });

    it('decides cache_only for permanent Drive errors', () => {
      const error = new Error('Forbidden');
      (error as any).status = 403;
      const classified = classifyDriveError(error);

      expect(classified.type).toBe('permanent');
      expect(shouldRetryBackup(classified)).toBe(false);
      expect(backupLocationForError(classified)).toBe('cache_only');
    });

    it('provides clear user message for authorization failure', () => {
      const error = new Error('Invalid Credentials');
      const classified = classifyDriveError(error);

      expect(classified.userMessage).toContain('authentication');
      expect(classified.userMessage).not.toContain('401');
      expect(classified.userMessage).not.toContain('Invalid Credentials');
    });
  });
});
