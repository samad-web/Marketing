import 'dotenv/config';

function parseCorsOrigins(value: string | undefined): string[] {
  if (!value) return [];
  return value.split(',').map((origin) => origin.trim()).filter(Boolean);
}

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${name}`);
  return v;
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
    imageModel: process.env.OPENAI_IMAGE_MODEL ?? 'gpt-image-1',
    // low | medium | high | auto  (controls cost/quality)
    imageQuality: process.env.OPENAI_IMAGE_QUALITY ?? 'medium',
  },

  jwtSecret: required('JWT_SECRET', 'dev-secret-change-me'),
  encryptionKey: process.env.ENCRYPTION_KEY ?? '0'.repeat(64),
  // Shared secret external systems present to the inbound webhooks
  // (as `Authorization: Bearer <secret>` or an `X-Webhook-Secret` header).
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
 */
function assertProductionSecrets(): void {
  if (env.nodeEnv !== 'production') {
    console.warn('⚠️  RUNNING IN DEVELOPMENT MODE - Some security restrictions are relaxed');
    return;
  }

  console.info('🔐 Production mode detected - enforcing security requirements');

  const insecure: string[] = [];
  if (env.jwtSecret === 'dev-secret-change-me') insecure.push('JWT_SECRET');
  if (env.encryptionKey === '0'.repeat(64)) insecure.push('ENCRYPTION_KEY (weak default detected)');
  if (env.admin.password === 'change-me') insecure.push('ADMIN_PASSWORD');
  if (env.corsOrigins.length === 0) insecure.push('CORS_ORIGINS (permissive CORS detected)');
  if (!env.webhookSecret || env.webhookSecret === '') insecure.push('WEBHOOK_SECRET (cannot be empty)');

  // Warn (but don't fail) if CORS is not explicitly configured
  if (env.corsOrigins.length === 0 && env.nodeEnv === 'production') {
    console.error(
      '❌ CORS_ORIGINS not configured for production! ' +
      'This allows any origin to call the API. Set CORS_ORIGINS to a comma-separated list of trusted domains.',
    );
    insecure.push('CORS_ORIGINS');
  }

  if (insecure.length) {
    throw new Error(
      `❌ Refusing to start in production with insecure default(s): ${insecure.join(', ')}. ` +
        'Set each to a strong, unique value. For ENCRYPTION_KEY, generate a random 64-char hex string.',
    );
  }

  console.info('✅ All production security requirements verified');
}

assertProductionSecrets();
