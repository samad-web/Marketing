import { logger } from './logger.js';

export interface EnvVarSpec {
  description: string;
  example: string;
  minLength?: number;
  maxLength?: number;
  regex?: RegExp;
  production?: boolean;
  default?: string;
}

/**
 * Comprehensive list of all required environment variables,
 * organized by category and criticality level.
 * Used for validation and documentation.
 */
export const REQUIRED_ENV_VARS: Record<string, Record<string, EnvVarSpec>> = {
  critical: {
    // Core application
    DATABASE_URL: {
      description: 'PostgreSQL connection string',
      example: 'postgresql://user:pass@localhost:5432/evokz',
      minLength: 10,
      regex: /^postgresql:\/\//,
    },
    JWT_SECRET: {
      description: 'Secret key for JWT token signing',
      example: 'your-super-secret-key-min-32-chars',
      minLength: 32,
      production: true,
    },
    ENCRYPTION_KEY: {
      description: '64-character hex string for data encryption',
      example: 'a1b2c3d4e5f6...', // 64 chars
      minLength: 64,
      maxLength: 64,
      production: true,
    },
    // Admin access
    ADMIN_EMAIL: {
      description: 'Administrator email address',
      example: 'admin@evokz.in',
      regex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    ADMIN_PASSWORD: {
      description: 'Administrator password',
      example: 'strong-password-min-8-chars',
      minLength: 8,
      production: true,
    },
  },
  important: {
    // Security & CORS
    CORS_ORIGINS: {
      description: 'Comma-separated list of allowed origins',
      example: 'https://app.evokz.in,https://www.evokz.in',
      production: true,
    },
    WEBHOOK_SECRET: {
      description: 'Secret for securing incoming webhooks',
      example: 'webhook-secret-min-32-chars',
      minLength: 32,
      production: true,
    },
    // Server config
    PORT: {
      description: 'Server port',
      example: '3000',
      regex: /^\d+$/,
      default: '3000',
    },
    BASE_URL: {
      description: 'Public base URL of the API',
      example: 'https://api.evokz.in',
      regex: /^https?:\/\//,
      default: 'http://localhost:3000',
    },
    NODE_ENV: {
      description: 'Environment: development, staging, or production',
      example: 'production',
      regex: /^(development|staging|production)$/,
      default: 'development',
    },
    // Cache & storage
    REDIS_URL: {
      description: 'Redis connection string',
      example: 'redis://:password@localhost:6379',
      default: 'redis://localhost:6379',
    },
  },
  features: {
    // Google integrations
    GOOGLE_OAUTH_CLIENT_ID: {
      description: 'Google OAuth 2.0 Client ID for authentication',
      example: 'xxx.apps.googleusercontent.com',
    },
    GOOGLE_OAUTH_CLIENT_SECRET: {
      description: 'Google OAuth 2.0 Client Secret',
      example: 'GOCSPX-xxxxx',
    },
    GOOGLE_OAUTH_REDIRECT_URI: {
      description: 'OAuth redirect URI callback',
      example: 'https://api.evokz.in/auth/google/callback',
    },
    GOOGLE_SERVICE_ACCOUNT_JSON_PATH: {
      description: 'Path to Google Service Account JSON file',
      example: '/app/config/google-service-account.json',
    },
    GOOGLE_SHEET_ID: {
      description: 'Default Google Sheet ID for planning',
      example: '1xxx_spreadsheet_id_xxx',
    },
    GOOGLE_SHEET_RANGE: {
      description: 'Google Sheet range to use',
      example: 'A1:Z1000',
      default: 'A1:Z1000',
    },
    DRIVE_ROOT_FOLDER_ID: {
      description: 'Google Drive root folder ID',
      example: '0xxx_folder_id_xxx',
    },
    // Evolution API (WhatsApp)
    EVOLUTION_API_URL: {
      description: 'Evolution API base URL',
      example: 'https://evolution-api.example.com',
    },
    EVOLUTION_API_KEY: {
      description: 'API key for Evolution API authentication',
      example: 'your-api-key-here',
    },
    EVOLUTION_INSTANCE_NAME: {
      description: 'Evolution API instance name',
      example: 'evokz-whatsapp',
    },
    EVOLUTION_WEBHOOK_SECRET: {
      description: 'Webhook secret for Evolution API',
      example: 'webhook-secret-here',
    },
    EVOLUTION_THROTTLE: {
      description: 'Rate limit: messages per second',
      example: '5',
      default: '5',
      regex: /^\d+$/,
    },
    // OpenAI
    OPENAI_API_KEY: {
      description: 'OpenAI API key for image generation and AI tasks',
      example: 'sk-proj-xxx',
    },
    OPENAI_IMAGE_MODEL: {
      description: 'OpenAI image generation model',
      example: 'dall-e-3',
      default: 'dall-e-3',
    },
    OPENAI_IMAGE_QUALITY: {
      description: 'Image quality: standard or hd',
      example: 'standard',
      default: 'standard',
      regex: /^(standard|hd)$/,
    },
  },
  optional: {
    TIMEZONE_DEFAULT: {
      description: 'Default timezone for date operations',
      example: 'Asia/Kolkata',
      default: 'Asia/Kolkata',
    },
    CACHE_TTL_DAYS: {
      description: 'Cache time-to-live in days',
      example: '7',
      default: '7',
      regex: /^\d+$/,
    },
    CACHE_DIR: {
      description: 'Directory for cache storage',
      example: 'storage/cache/clients',
      default: 'storage/cache/clients',
    },
    LANDING_PAGE_WEBHOOK_SECRET: {
      description: 'Webhook secret for landing page integrations',
      example: 'landing-webhook-secret',
    },
    ADMIN_API_KEY: {
      description: 'API key for admin endpoints',
      example: 'admin-api-key-here',
    },
    APP_VERSION: {
      description: 'Application version string',
      example: '1.0.0',
    },
    RUN_WORKERS: {
      description: 'Whether to run background workers (false to disable)',
      example: 'true',
      default: 'true',
    },
  },
};

export type RequiredEnvVarType = typeof REQUIRED_ENV_VARS;

export interface EnvValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  details: {
    environment: string;
    checkedAt: string;
    criticalVarsFound: number;
    totalVarsFound: number;
  };
}

/**
 * Validates all environment variables against the requirements.
 * Runs at startup to fail fast if critical config is missing or invalid.
 *
 * Issue #30 Fix: Comprehensive validation ensures bad config is caught
 * immediately at startup, not later during runtime.
 */
export function validateEnvironment(env: any): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let criticalVarsFound = 0;
  let totalVarsFound = 0;

  const isProd = env.nodeEnv === 'production';

  // Validate critical variables
  for (const [varName, spec] of Object.entries(REQUIRED_ENV_VARS.critical)) {
    totalVarsFound++;
    const value = process.env[varName];

    if (!value) {
      errors.push(
        `❌ CRITICAL: ${varName} is missing. ${spec.description} ` +
        `(Expected: ${spec.example})`,
      );
      continue;
    }

    criticalVarsFound++;

    // Validate format
    if (spec.regex && !spec.regex.test(value)) {
      errors.push(
        `❌ CRITICAL: ${varName} has invalid format. ` +
        `Expected format: ${spec.example}`,
      );
    }

    // Validate length (critical for security secrets)
    if (spec.minLength && value.length < spec.minLength) {
      errors.push(
        `❌ CRITICAL: ${varName} is too short (${value.length} chars). ` +
        `Minimum required: ${spec.minLength} characters.`,
      );
    }

    if (spec.maxLength && value.length > spec.maxLength) {
      errors.push(
        `❌ CRITICAL: ${varName} is too long (${value.length} chars). ` +
        `Maximum allowed: ${spec.maxLength} characters.`,
      );
    }

    // Validate production-only secrets
    if (spec.production && isProd) {
      if (isWeakSecret(value)) {
        errors.push(
          `❌ SECURITY: ${varName} appears to use a development default. ` +
          `Must be a unique, strong value in production.`,
        );
      }
    }
  }

  // Validate important variables (required, but some can be empty in dev)
  for (const [varName, spec] of Object.entries(REQUIRED_ENV_VARS.important)) {
    const value = process.env[varName];

    if (value) {
      totalVarsFound++;
      // Validate format if provided
      if (spec.regex && !spec.regex.test(value)) {
        errors.push(
          `❌ ${varName} has invalid format. Expected: ${spec.example}`,
        );
      }
      if (spec.minLength && value.length < spec.minLength) {
        warnings.push(
          `⚠️  ${varName} is short (${value.length} chars), ` +
          `recommend minimum: ${spec.minLength}`,
        );
      }
      if (spec.production && isProd && isWeakSecret(value)) {
        errors.push(
          `❌ ${varName} appears to be a development default in production`,
        );
      }
    } else if (spec.production && isProd) {
      // These are required in production
      errors.push(
        `❌ PRODUCTION: ${varName} is required in production. ` +
        `${spec.description}`,
      );
    } else if (!spec.default) {
      // Optional in dev but missing
      warnings.push(
        `⚠️  ${varName} not configured. ${spec.description}`,
      );
    }
  }

  // Validate feature variables (warn if missing)
  if (isProd) {
    for (const [varName, spec] of Object.entries(REQUIRED_ENV_VARS.features)) {
      const value = process.env[varName];

      if (!value) {
        warnings.push(
          `⚠️  FEATURE: ${varName} not configured. ` +
          `${spec.description}`,
        );
      } else {
        totalVarsFound++;
        if (spec.regex && !spec.regex.test(value)) {
          warnings.push(
            `⚠️  ${varName} may have invalid format. ` +
            `Expected: ${spec.example}`,
          );
        }
      }
    }
  }

  // Database-specific validations
  if (env.databaseUrl) {
    const dbUrl = env.databaseUrl;
    if (!dbUrl.includes('postgresql://') && !dbUrl.includes('postgres://')) {
      errors.push(
        '❌ DATABASE_URL must be a PostgreSQL connection string ' +
        '(postgresql://user:pass@host:port/dbname)',
      );
    }
  }

  // CORS validation for production
  if (isProd && (!env.corsOrigins || env.corsOrigins.length === 0)) {
    errors.push(
      '❌ PRODUCTION: CORS_ORIGINS must be explicitly configured with trusted domains',
    );
  }

  // Special security checks for production
  if (isProd) {
    if (env.encryptionKey === '0'.repeat(64)) {
      errors.push(
        '❌ SECURITY: ENCRYPTION_KEY cannot use the default all-zeros value',
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    details: {
      environment: env.nodeEnv,
      checkedAt: new Date().toISOString(),
      criticalVarsFound,
      totalVarsFound,
    },
  };
}

/**
 * Check if a string looks like a development default (weak credential pattern).
 * Used to prevent production deployments with default/placeholder credentials.
 */
function isWeakSecret(value: string): boolean {
  const weakPatterns = [
    /^change-?me$/i,
    /^dev-/i,
    /^test-/i,
    /^0+$/,
    /^dummy/i,
    /^placeholder/i,
    /^default/i,
    /^xxx/i,
    /^your-/i,
  ];
  return weakPatterns.some((pattern) => pattern.test(value));
}

/**
 * Logs environment validation results with appropriate severity.
 * Provides actionable error messages for startup failures.
 */
export function logEnvValidation(result: EnvValidationResult, nodeEnv: string): void {
  const separator = '═'.repeat(80);

  console.log(`\n${separator}`);
  console.log('🔐 ENVIRONMENT VALIDATION REPORT');
  console.log(separator);

  // Critical errors
  if (result.errors.length > 0) {
    console.error('\n❌ CRITICAL VALIDATION ERRORS (Server startup BLOCKED):');
    console.error('-'.repeat(80));
    result.errors.forEach((error, i) => {
      console.error(`  ${i + 1}. ${error}`);
    });
    console.error();
  }

  // Warnings
  if (result.warnings.length > 0) {
    console.warn('\n⚠️  VALIDATION WARNINGS:');
    console.warn('-'.repeat(80));
    result.warnings.forEach((warning, i) => {
      console.warn(`  ${i + 1}. ${warning}`);
    });
    console.warn();
  }

  // Success message
  if (result.valid) {
    console.log('\n✅ Environment validation PASSED');
    console.log(
      `   Environment: ${result.details.environment.toUpperCase()}`,
    );
    console.log(
      `   Critical variables: ${result.details.criticalVarsFound}/${Object.keys(REQUIRED_ENV_VARS.critical).length}`,
    );
    console.log();
  }

  console.log(separator);
  console.log();

  // Log to logger if available
  if (result.errors.length > 0) {
    logger.error('Environment validation FAILED - startup blocked', {
      errorCount: result.errors.length,
      warningCount: result.warnings.length,
      errors: result.errors.slice(0, 10), // Limit to first 10 for log readability
    });
  } else if (result.warnings.length > 0) {
    logger.warn('Environment validation passed with warnings', {
      warningCount: result.warnings.length,
      environment: nodeEnv,
    });
  } else {
    logger.info('Environment validation passed', {
      environment: nodeEnv,
      checkedAt: result.details.checkedAt,
    });
  }
}

/**
 * Returns a formatted string listing all required environment variables
 * organized by category. Useful for documentation and setup guides.
 */
export function getRequiredEnvVarsList(): string {
  let output = 'REQUIRED ENVIRONMENT VARIABLES\n';
  output += '='.repeat(80) + '\n\n';

  const printCategory = (category: string, vars: Record<string, any>) => {
    output += `${category.toUpperCase()}\n`;
    output += '-'.repeat(80) + '\n';

    for (const [varName, spec] of Object.entries(vars)) {
      const prodNote = spec.production ? ' [PRODUCTION REQUIRED]' : '';
      const defaultNote = spec.default ? ` [default: ${spec.default}]` : '';
      output += `\n${varName}${prodNote}${defaultNote}\n`;
      output += `  Description: ${spec.description}\n`;
      output += `  Example: ${spec.example}\n`;
      if (spec.minLength) output += `  Min length: ${spec.minLength}\n`;
      if (spec.maxLength) output += `  Max length: ${spec.maxLength}\n`;
      if (spec.regex) output += `  Format: Must match ${spec.regex}\n`;
    }

    output += '\n';
  };

  printCategory('Critical Variables', REQUIRED_ENV_VARS.critical);
  printCategory('Important Variables', REQUIRED_ENV_VARS.important);
  printCategory('Feature Variables', REQUIRED_ENV_VARS.features);
  printCategory('Optional Variables', REQUIRED_ENV_VARS.optional);

  return output;
}

/**
 * Returns only the names of required environment variables.
 * Useful for checking what's missing at a glance.
 */
export function getRequiredEnvVarNames(
  includeOptional: boolean = false,
): string[] {
  const names: string[] = [];

  names.push(...Object.keys(REQUIRED_ENV_VARS.critical));
  names.push(...Object.keys(REQUIRED_ENV_VARS.important));
  names.push(...Object.keys(REQUIRED_ENV_VARS.features));

  if (includeOptional) {
    names.push(...Object.keys(REQUIRED_ENV_VARS.optional));
  }

  return names;
}
