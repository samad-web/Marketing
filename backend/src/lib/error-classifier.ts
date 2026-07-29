/**
 * Error Classification Service
 *
 * Classifies errors into transient (recoverable) or permanent (not recoverable)
 * categories to determine retry strategies and user messaging.
 *
 * TRANSIENT ERRORS (should retry):
 * - Network timeouts
 * - Rate limiting (429)
 * - Service unavailable (503)
 * - Temporary quota exceeded
 * - Connection reset
 *
 * PERMANENT ERRORS (don't retry):
 * - File not found (404)
 * - Unauthorized (401)
 * - Forbidden (403)
 * - Invalid credentials
 * - Permanent quota exceeded
 * - Invalid parameters
 */

export type ErrorType = 'transient' | 'permanent' | 'unknown';
export type ErrorCategory =
  | 'network_timeout'
  | 'rate_limit'
  | 'service_unavailable'
  | 'temporary_quota'
  | 'connection_error'
  | 'not_found'
  | 'unauthorized'
  | 'forbidden'
  | 'invalid_credentials'
  | 'permanent_quota'
  | 'invalid_param'
  | 'unknown';

export interface ClassifiedError {
  type: ErrorType;
  category: ErrorCategory;
  message: string;
  statusCode?: number;
  retryable: boolean;
  userMessage: string;
}

/**
 * Classify a Drive API error for retry/backup decisions.
 *
 * @param error The error to classify
 * @param context Optional context (e.g., 'drive_upload', 'drive_download')
 * @returns Classified error with type, category, and retry guidance
 */
export function classifyDriveError(error: unknown, context = 'drive_operation'): ClassifiedError {
  const err = error as any;
  const message = err?.message || String(error);
  const statusCode = err?.status || err?.response?.status;

  // HTTP Status Code Classification
  if (statusCode) {
    switch (statusCode) {
      case 404:
        return {
          type: 'permanent',
          category: 'not_found',
          message: `File not found on Drive (${statusCode})`,
          statusCode,
          retryable: false,
          userMessage: 'Backup file was deleted or inaccessible on Google Drive',
        };
      case 401:
        return {
          type: 'permanent',
          category: 'unauthorized',
          message: `Unauthorized - invalid or expired credentials (${statusCode})`,
          statusCode,
          retryable: false,
          userMessage: 'Google Drive authentication failed - credentials expired or revoked',
        };
      case 403:
        return {
          type: 'permanent',
          category: 'forbidden',
          message: `Access forbidden to Drive folder (${statusCode})`,
          statusCode,
          retryable: false,
          userMessage: 'No permission to access Google Drive folder',
        };
      case 429:
        return {
          type: 'transient',
          category: 'rate_limit',
          message: `Rate limited by Google Drive API (${statusCode})`,
          statusCode,
          retryable: true,
          userMessage: 'Google Drive API rate limit reached - will retry',
        };
      case 503:
        return {
          type: 'transient',
          category: 'service_unavailable',
          message: `Google Drive service unavailable (${statusCode})`,
          statusCode,
          retryable: true,
          userMessage: 'Google Drive service temporarily unavailable - will retry',
        };
      case 500:
      case 502:
      case 504:
        return {
          type: 'transient',
          category: 'service_unavailable',
          message: `Google Drive server error (${statusCode})`,
          statusCode,
          retryable: true,
          userMessage: 'Google Drive server error - will retry',
        };
    }
  }

  // Error Message Pattern Matching
  if (message.includes('timeout') || message.includes('ETIMEDOUT') || message.includes('ECONNRESET')) {
    return {
      type: 'transient',
      category: 'network_timeout',
      message: `Network timeout: ${message}`,
      retryable: true,
      userMessage: 'Network timeout while uploading to Google Drive - will retry',
    };
  }

  if (message.includes('ECONNREFUSED') || message.includes('EHOSTUNREACH') || message.includes('ENETUNREACH')) {
    return {
      type: 'transient',
      category: 'connection_error',
      message: `Connection error: ${message}`,
      retryable: true,
      userMessage: 'Network connection error - will retry',
    };
  }

  if (message.includes('quota') || message.includes('QUOTA')) {
    // Check if permanent or temporary
    if (message.includes('User Rate Limit') || message.includes('project quota')) {
      return {
        type: 'transient',
        category: 'temporary_quota',
        message: `Temporary quota limit: ${message}`,
        retryable: true,
        userMessage: 'Google Drive quota temporarily exceeded - will retry later',
      };
    }
    return {
      type: 'permanent',
      category: 'permanent_quota',
      message: `Permanent quota limit: ${message}`,
      retryable: false,
      userMessage: 'Google Drive storage quota exceeded - contact admin',
    };
  }

  if (message.includes('Invalid Credentials') || message.includes('invalid_grant') || message.includes('INVALID_ARGUMENT')) {
    return {
      type: 'permanent',
      category: 'invalid_credentials',
      message: `Invalid credentials: ${message}`,
      retryable: false,
      userMessage: 'Google Drive authentication invalid - check credentials',
    };
  }

  if (message.includes('EACCES') || message.includes('Permission denied')) {
    return {
      type: 'permanent',
      category: 'forbidden',
      message: `Permission denied: ${message}`,
      retryable: false,
      userMessage: 'Permission denied to access Google Drive',
    };
  }

  // Default: Unknown error (assume transient with caution)
  return {
    type: 'unknown',
    category: 'unknown',
    message: `Unknown error: ${message}`,
    retryable: false, // Conservative: don't retry unknown errors
    userMessage: 'Unexpected error during backup - check logs',
  };
}

/**
 * Determine if backup should be retried based on error classification.
 *
 * STRATEGY:
 * - Transient errors: Retry immediately or let scheduler retry
 * - Permanent errors: Skip retry, use cache_only backup
 * - Unknown errors: Log extensively, don't retry
 */
export function shouldRetryBackup(classified: ClassifiedError): boolean {
  return classified.retryable && classified.type === 'transient';
}

/**
 * Determine backup location based on error classification.
 *
 * - Transient error: Keep attempting drive, mark as cache_only for now
 * - Permanent error: Mark as cache_only, don't attempt drive again
 * - Unknown error: Mark as cache_only, flag for investigation
 */
export function backupLocationForError(classified: ClassifiedError): 'cache_only' | 'failed' {
  // All Drive failures should fall back to cache_only
  // Only mark as "failed" if even cache fails
  return 'cache_only';
}

/**
 * Format error for user display in frontend.
 * Hides technical details, explains impact, suggests actions.
 */
export function userMessageForBackupError(classified: ClassifiedError, context?: string): string {
  let prefix = '';
  if (context === 'poster_details') {
    prefix = 'Backup status: ';
  }

  return prefix + classified.userMessage;
}
