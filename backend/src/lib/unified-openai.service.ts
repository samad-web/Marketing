/**
 * Unified OpenAI Service — Single entry point for all OpenAI API interactions
 * Consolidates image generation, image editing, and chat completions
 * Provides unified retry logic, error handling, and metrics collection
 */

import axios, { AxiosInstance } from 'axios';
import { logger } from './logger.js';
import { env } from '../config/env.js';

export interface ImageGenerationRequest {
  prompt: string;
  size?: string;
  quality?: 'standard' | 'hd';
  n?: number;
  responseFormat?: 'url' | 'b64_json';
}

export interface ImageGenerationResponse {
  data: Array<{
    url?: string;
    b64_json?: string;
  }>;
  created: number;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
  };
}

export interface ImageEditRequest {
  image: Buffer;
  prompt: string;
  mask?: Buffer;
  size?: string;
  quality?: 'standard' | 'hd';
  n?: number;
  responseFormat?: 'url' | 'b64_json';
}

export interface ChatCompletionRequest {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
}

export interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finishReason: string;
  }>;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface UnifiedOpenAIResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    retries: number;
  };
  metadata: {
    requestId: string;
    durationMs: number;
    retryCount: number;
    model: string;
  };
}

export class UnifiedOpenAIService {
  private client: AxiosInstance;
  private apiKey: string;
  private imageModel: string;
  private baseUrl = 'https://api.openai.com/v1';
  private maxRetries = 4;
  private requestCounter = 0;

  constructor(apiKey: string, imageModel: string = 'dall-e-3') {
    this.apiKey = apiKey;
    this.imageModel = imageModel;
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 60000,
    });
  }

  /**
   * Generate image from text prompt (DALL-E 3 or gpt-image-1)
   */
  async generateImage(
    request: ImageGenerationRequest,
  ): Promise<UnifiedOpenAIResponse<ImageGenerationResponse>> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    logger.info('OpenAI image generation started', {
      requestId,
      prompt: request.prompt.substring(0, 100),
      size: request.size,
      model: this.imageModel,
    });

    try {
      // gpt-image-1 uses different quality values and doesn't support response_format
      const isGptImage1 = this.imageModel === 'gpt-image-1';
      const quality = isGptImage1
        ? (request.quality === 'hd' ? 'high' : 'medium')
        : (request.quality || 'standard');

      const payload: any = {
        model: this.imageModel,
        prompt: request.prompt,
        size: request.size || '1024x1024',
        quality,
        n: request.n || 1,
      };

      // Only add response_format for non-gpt-image-1 models
      if (!isGptImage1) {
        payload.response_format = request.responseFormat || 'url';
      }

      const response = await this.retryWithBackoff(
        async () => {
          return await this.client.post<ImageGenerationResponse>(
            '/images/generations',
            payload,
          );
        },
        requestId,
      );

      const durationMs = Date.now() - startTime;

      logger.info('OpenAI image generation succeeded', {
        requestId,
        durationMs,
        imageCount: response.data.data.length,
      });

      return {
        success: true,
        data: response.data,
        metadata: {
          requestId,
          durationMs,
          retryCount: 0,
          model: this.imageModel,
        },
      };
    } catch (error) {
      const durationMs = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : String(error);

      // Extract OpenAI error details if available
      let openaiError = '';
      let fullResponse = '';
      try {
        const axiosError = error as any;
        // Log full response for debugging
        if (axiosError.response) {
          fullResponse = JSON.stringify(axiosError.response.data);
          logger.info('OpenAI raw response', { requestId, status: axiosError.response.status, data: fullResponse.substring(0, 500) });
        }
        if (axiosError.response?.data?.error?.message) {
          openaiError = axiosError.response.data.error.message;
          logger.error('OpenAI API error details', {
            requestId,
            status: axiosError.response?.status,
            openaiMessage: openaiError,
            openaiCode: axiosError.response?.data?.error?.code,
          });
        }
      } catch (e) {
        // Ignore nested logging errors
      }

      logger.error('OpenAI image generation failed', {
        requestId,
        durationMs,
        error: errorMsg,
        openaiError,
      });

      return {
        success: false,
        error: {
          code: 'IMAGE_GENERATION_FAILED',
          message: errorMsg,
          retries: this.maxRetries,
        },
        metadata: {
          requestId,
          durationMs,
          retryCount: this.maxRetries,
          model: 'dall-e-3',
        },
      };
    }
  }

  /**
   * Edit image with mask and prompt (DALL-E 2)
   */
  async editImage(
    request: ImageEditRequest,
  ): Promise<UnifiedOpenAIResponse<ImageGenerationResponse>> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    logger.info('OpenAI image edit started', {
      requestId,
      prompt: request.prompt.substring(0, 100),
    });

    try {
      const formData = new FormData();
      formData.append('image', new Blob([request.image]), 'image.png');
      formData.append('prompt', request.prompt);
      if (request.mask) {
        formData.append('mask', new Blob([request.mask]), 'mask.png');
      }
      formData.append('size', request.size || '1024x1024');
      formData.append('n', String(request.n || 1));
      formData.append('response_format', request.responseFormat || 'url');

      const response = await this.retryWithBackoff(
        async () => {
          return await this.client.post<ImageGenerationResponse>(
            '/images/edits',
            formData,
            {
              headers: {
                'Content-Type': 'multipart/form-data',
              },
            },
          );
        },
        requestId,
      );

      const durationMs = Date.now() - startTime;

      logger.info('OpenAI image edit succeeded', {
        requestId,
        durationMs,
        imageCount: response.data.data.length,
      });

      return {
        success: true,
        data: response.data,
        metadata: {
          requestId,
          durationMs,
          retryCount: 0,
          model: 'dall-e-2',
        },
      };
    } catch (error) {
      const durationMs = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : String(error);

      logger.error('OpenAI image edit failed', {
        requestId,
        durationMs,
        error: errorMsg,
      });

      return {
        success: false,
        error: {
          code: 'IMAGE_EDIT_FAILED',
          message: errorMsg,
          retries: this.maxRetries,
        },
        metadata: {
          requestId,
          durationMs,
          retryCount: this.maxRetries,
          model: 'dall-e-2',
        },
      };
    }
  }

  /**
   * Chat completion (text generation)
   */
  async chatCompletion(
    request: ChatCompletionRequest,
  ): Promise<UnifiedOpenAIResponse<ChatCompletionResponse>> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    logger.info('OpenAI chat completion started', {
      requestId,
      model: request.model,
      messageCount: request.messages.length,
    });

    try {
      const response = await this.retryWithBackoff(
        async () => {
          return await this.client.post<ChatCompletionResponse>(
            '/chat/completions',
            {
              model: request.model,
              messages: request.messages,
              temperature: request.temperature ?? 0.7,
              max_tokens: request.maxTokens,
              top_p: request.topP,
            },
          );
        },
        requestId,
      );

      const durationMs = Date.now() - startTime;

      logger.info('OpenAI chat completion succeeded', {
        requestId,
        durationMs,
        model: request.model,
        tokens: response.data.usage.totalTokens,
      });

      return {
        success: true,
        data: response.data,
        metadata: {
          requestId,
          durationMs,
          retryCount: 0,
          model: request.model,
        },
      };
    } catch (error) {
      const durationMs = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : String(error);

      logger.error('OpenAI chat completion failed', {
        requestId,
        durationMs,
        model: request.model,
        error: errorMsg,
      });

      return {
        success: false,
        error: {
          code: 'CHAT_COMPLETION_FAILED',
          message: errorMsg,
          retries: this.maxRetries,
        },
        metadata: {
          requestId,
          durationMs,
          retryCount: this.maxRetries,
          model: request.model,
        },
      };
    }
  }

  /**
   * Private: Retry logic with exponential backoff
   */
  private async retryWithBackoff<T>(
    fn: () => Promise<any>,
    requestId: string,
  ): Promise<any> {
    let lastError: Error | undefined;
    let retryCount = 0;

    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        retryCount++;

        const isRetryable = this.isRetryableError(error);
        if (!isRetryable && attempt > 0) {
          logger.warn('Non-retryable error, stopping retries', {
            requestId,
            attempt,
            error: lastError.message,
          });
          throw lastError;
        }

        if (attempt < this.maxRetries - 1) {
          const backoffMs = this.calculateBackoff(attempt);
          logger.info('Retrying OpenAI request', {
            requestId,
            attempt: attempt + 1,
            backoffMs,
            error: lastError.message,
          });

          await this.sleep(backoffMs);
        }
      }
    }

    throw lastError || new Error('OpenAI request failed after retries');
  }

  /**
   * Private: Determine if error is retryable
   */
  private isRetryableError(error: any): boolean {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      // Retry on: 429 (rate limit), 500-599 (server errors), timeout
      return status ? status >= 500 || status === 429 : true;
    }
    return true;
  }

  /**
   * Private: Calculate exponential backoff with jitter
   */
  private calculateBackoff(attempt: number): number {
    const baseDelay = 1000; // 1 second
    const maxDelay = 30000; // 30 seconds
    const exponentialDelay = baseDelay * Math.pow(2, attempt);
    const delayWithJitter = exponentialDelay * (0.5 + Math.random());
    return Math.min(delayWithJitter, maxDelay);
  }

  /**
   * Private: Generate unique request ID
   */
  private generateRequestId(): string {
    this.requestCounter++;
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    return `openai-${timestamp}-${this.requestCounter}-${random}`;
  }

  /**
   * Private: Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Singleton instance
let instance: UnifiedOpenAIService | null = null;

export function getUnifiedOpenAI(apiKey: string): UnifiedOpenAIService {
  if (!instance) {
    instance = new UnifiedOpenAIService(apiKey);
  }
  return instance;
}

// Default export using environment variable
const apiKey = process.env.OPENAI_API_KEY || '';
export const unifiedOpenAI = new UnifiedOpenAIService(apiKey, env.openai.imageModel);
