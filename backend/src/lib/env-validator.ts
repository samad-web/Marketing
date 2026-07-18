import { logger } from './logger.js';

export interface EnvValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateEnvironment(env: any): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Critical: Database
  if (!env.databaseUrl) {
    errors.push('DATABASE_URL is required');
  }

  // Critical: JWT
  if (!env.jwtSecret) {
    errors.push('JWT_SECRET is required');
  }

  // Critical: Encryption
  if (!env.encryptionKey) {
    errors.push('ENCRYPTION_KEY is required');
  }

  // Critical: Admin credentials
  if (!env.admin?.email) {
    errors.push('ADMIN_EMAIL is required');
  }
  if (!env.admin?.password) {
    errors.push('ADMIN_PASSWORD is required');
  }

  // Critical: CORS (production only)
  if (env.nodeEnv === 'production' && (!env.corsOrigins || env.corsOrigins.length === 0)) {
    errors.push('CORS_ORIGINS is required in production');
  }

  // Warnings: Optional but recommended
  if (env.nodeEnv === 'production') {
    if (!env.google?.oauthClientId) {
      warnings.push('GOOGLE_OAUTH_CLIENT_ID not set - Google OAuth will be unavailable');
    }
    if (!env.google?.serviceAccountJsonPath) {
      warnings.push('GOOGLE_SERVICE_ACCOUNT_JSON_PATH not set - Google Drive/Sheets features unavailable');
    }
    if (!env.evolution?.apiKey) {
      warnings.push('EVOLUTION_API_KEY not set - WhatsApp dispatch will be unavailable');
    }
    if (!env.openai?.apiKey) {
      warnings.push('OPENAI_API_KEY not set - AI image generation will be unavailable');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function logEnvValidation(result: EnvValidationResult, nodeEnv: string): void {
  if (result.errors.length > 0) {
    logger.error('Environment validation FAILED', {
      errors: result.errors,
    });
  }

  if (result.warnings.length > 0) {
    logger.warn('Environment validation warnings', {
      warnings: result.warnings,
      note: 'Some features may be unavailable',
    });
  }

  if (result.valid) {
    logger.info('Environment validation passed', { nodeEnv });
  }
}
