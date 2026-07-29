import 'dotenv/config';

/**
 * Parses CORS_ORIGINS env var into a trimmed array of origins.
 * Each origin must be a valid URL with scheme and host.
 */
function parseCorsOrigins(value: string | undefined): string[] {
  if (!value) return [];
  const origins = value.split(',').map((origin) => origin.trim()).filter(Boolean);

  // Validate each origin is a proper URL
  for (const origin of origins) {
    try {
      const url = new URL(origin);
      if (!/^https?:$/.test(url.protocol)) {
        throw new Error(`Origin '${origin}' must use http:// or https://`);
      }
      if (!url.host) {
        throw new Error(`Origin '${origin}' must have a valid hostname`);
      }
    } catch (err) {
      throw new Error(
        `Invalid CORS origin '${origin}': ${err instanceof Error ? err.message : String(err)}. ` +
        'Origins must be full URLs like "https://example.com" or "http://localhost:3000"',
      );
    }
  }

  return origins;
}

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${name}`);
  return v;
}

/**
 * Validate that a string is not empty and meets minimum length requirements
 */
function validateSecret(name: string, value: string, minLength: number = 8): void {
  if (!value || value.trim() === '') {
    throw new Error(`❌ ${name} cannot be empty. This is a critical security requirement.`);
  }
  if (value.length < minLength) {
    throw new Error(
      `❌ ${name} is too short (${value.length} chars). ` +
      `Minimum required: ${minLength} characters for production security.`,
    );
  }
}

/**
 * Check if a string looks like a development default (weak credential pattern)
 */
function isDevelopmentDefault(value: string): boolean {
  const weakPatterns = [
    /^change-?me$/i,
    /^dev-/i,
    /^test-/i,
    /^0+$/,
    /^dummy/i,
    /^placeholder/i,
    /^default/i,
  ];
  return weakPatterns.some((pattern) => pattern.test(value));
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  baseUrl: process.env.BASE_URL ?? 'http://localhost:3000',
  // Comma-separated browser origins allowed to call the API with credentials.
  corsOrigins: parseCorsOrigins(process.env.CORS_ORIGINS),
  databaseUrl: required('DATABASE_URL', 'postgresql://poster:poster@localhost:5432/poster'),
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  timezoneDefault: process.env.TIMEZONE_DEFAULT ?? 'Asia/Kolkata',

  google: {
    serviceAccountJsonPath: process.env.GOOGLE_SERVICE_ACCOUNT_JSON_PATH ?? '',
    oauthClientId: process.env.GOOGLE_OAUTH_CLIENT_ID ?? '',
    oauthClientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '',
    oauthRedirectUri: process.env.GOOGLE_OAUTH_REDIRECT_URI ?? '',
    driveRootFolderId: process.env.DRIVE_ROOT_FOLDER_ID ?? '',
    // global default planning sheet (used when a client has no sheetId of its own)
    sheetId: process.env.GOOGLE_SHEET_ID ?? '',
    sheetRange: process.env.GOOGLE_SHEET_RANGE ?? 'A1:Z1000',
  },

  evolution: {
    url: process.env.EVOLUTION_API_URL ?? '',
    apiKey: process.env.EVOLUTION_API_KEY ?? '',
    instance: process.env.EVOLUTION_INSTANCE_NAME ?? '',
    throttlePerSec: Number(process.env.EVOLUTION_THROTTLE ?? 5),
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? '',
    imageModel: process.env.OPENAI_IMAGE_MODEL ?? 'dall-e-3',
    // low | medium | high | auto  (controls cost/quality)
    imageQuality: process.env.OPENAI_IMAGE_QUALITY ?? 'standard',
  },

  jwtSecret: required('JWT_SECRET', 'dev-secret-change-me'),
  encryptionKey: process.env.ENCRYPTION_KEY ?? '0'.repeat(64),
  // Shared secret external systems present to the inbound webhooks
  // (as `Authorization: Bearer <secret>` or an `X-Webhook-Secret` header).
  // ⚠️ CRITICAL: Must not be empty in production
  webhookSecret: process.env.WEBHOOK_SECRET ?? '',
  admin: {
    email: process.env.ADMIN_EMAIL ?? 'admin@studio.co',
    password: process.env.ADMIN_PASSWORD ?? 'change-me',
  },

  cacheTtlDays: Number(process.env.CACHE_TTL_DAYS ?? 7),
  cacheDir: process.env.CACHE_DIR ?? 'storage/cache/clients',
};

export type Env = typeof env;

/**
 * Fail fast rather than silently booting production with the built-in
 * development fallbacks (a known JWT secret, an all-zero encryption key, or the
 * default admin password). Called once at startup.
 *
 * ⚠️ SECURITY CRITICAL: This validates all secrets before the server starts.
 * Violations will cause immediate termination with clear error messages.
 */
function assertProductionSecrets(): void {
  if (env.nodeEnv !== 'production') {
    console.warn('⚠️  RUNNING IN DEVELOPMENT MODE - Some security restrictions are relaxed');
    return;
  }

  console.info('🔐 Production mode detected - enforcing security requirements');

  const criticalIssues: string[] = [];
  const warnings: string[] = [];

  // CRITICAL: Webhook secret cannot be empty (Issue #21)
  if (!env.webhookSecret || env.webhookSecret.trim() === '') {
    criticalIssues.push(
      'WEBHOOK_SECRET is empty (Issue #21). Webhooks cannot be secured without this. ' +
      'Set WEBHOOK_SECRET to a strong, unique secret (minimum 32 characters).',
    );
  }

  // CRITICAL: JWT secret cannot be default
  if (isDevelopmentDefault(env.jwtSecret)) {
    criticalIssues.push(
      `JWT_SECRET is using development default "${env.jwtSecret}". ` +
      'Generate a strong, random secret for production.',
    );
  }

  // CRITICAL: Encryption key cannot be all zeros
  if (env.encryptionKey === '0'.repeat(64)) {
    criticalIssues.push(
      'ENCRYPTION_KEY is using the weak all-zeros default. ' +
      'Generate a random 64-character hex string.',
    );
  }

  // CRITICAL: Admin password cannot be default
  if (isDevelopmentDefault(env.admin.password)) {
    criticalIssues.push(
      `ADMIN_PASSWORD is using development default. Change to a strong password.`,
    );
  }

  // CRITICAL: CORS must be explicitly configured
  if (env.corsOrigins.length === 0) {
    criticalIssues.push(
      'CORS_ORIGINS is not configured. This allows any origin to call the API. ' +
      'Set CORS_ORIGINS to a comma-separated list of trusted domains.',
    );
  }

  // WARNING: Check for weak secrets (length < 32)
  if (env.webhookSecret && env.webhookSecret.length < 32) {
    warnings.push(
      `WEBHOOK_SECRET is short (${env.webhookSecret.length} chars). ` +
      'Recommended minimum: 32 characters for production.',
    );
  }

  if (env.jwtSecret.length < 32) {
    warnings.push(
      `JWT_SECRET is short (${env.jwtSecret.length} chars). ` +
      'Recommended minimum: 32 characters for production.',
    );
  }

  // Report issues
  if (criticalIssues.length > 0) {
    console.error('❌ CRITICAL SECURITY ISSUES DETECTED:');
    criticalIssues.forEach((issue, i) => {
      console.error(`  ${i + 1}. ${issue}`);
    });
    throw new Error(
      `Refusing to start in production with critical security issues. ` +
      'Please resolve all issues above and try again.',
    );
  }

  if (warnings.length > 0) {
    console.warn('⚠️  SECURITY WARNINGS:');
    warnings.forEach((warning, i) => {
      console.warn(`  ${i + 1}. ${warning}`);
    });
  }

  console.info('✅ All production security requirements verified');
}

assertProductionSecrets();
