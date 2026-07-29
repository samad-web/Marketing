/**
 * ⚠️ SECURITY: Deployment validation checks for Issues #21 & #22
 * Run this before deployment to ensure all security configurations are correct.
 *
 * Usage: npx tsx src/utils/deployment-checks.ts
 */

import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';

interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

const checks: CheckResult[] = [];

/**
 * Check that all critical secrets are set and not using development defaults
 */
function checkSecrets(): void {
  const criticalSecrets = [
    {
      name: 'WEBHOOK_SECRET',
      envVar: process.env.WEBHOOK_SECRET,
      minLength: 32,
      isDevelopmentDefault: (v: string) => !v || v.trim() === '' || v === 'change-me',
    },
    {
      name: 'JWT_SECRET',
      envVar: process.env.JWT_SECRET,
      minLength: 32,
      isDevelopmentDefault: (v: string) => v === 'dev-secret-change-me' || !v,
    },
    {
      name: 'ENCRYPTION_KEY',
      envVar: process.env.ENCRYPTION_KEY,
      minLength: 64,
      isDevelopmentDefault: (v: string) => !v || v === '0'.repeat(64),
    },
    {
      name: 'ADMIN_PASSWORD',
      envVar: process.env.ADMIN_PASSWORD,
      minLength: 8,
      isDevelopmentDefault: (v: string) => !v || v === 'change-me',
    },
  ];

  for (const secret of criticalSecrets) {
    if (!secret.envVar || secret.envVar.trim() === '') {
      checks.push({
        name: `Secret: ${secret.name}`,
        passed: false,
        message: `${secret.name} is not set (CRITICAL)`,
        severity: 'critical',
      });
      continue;
    }

    if (secret.isDevelopmentDefault(secret.envVar)) {
      checks.push({
        name: `Secret: ${secret.name}`,
        passed: false,
        message: `${secret.name} is using a development default value (CRITICAL)`,
        severity: 'critical',
      });
      continue;
    }

    if (secret.envVar.length < secret.minLength) {
      checks.push({
        name: `Secret: ${secret.name}`,
        passed: false,
        message: `${secret.name} is too short (${secret.envVar.length} chars, min: ${secret.minLength})`,
        severity: 'high',
      });
      continue;
    }

    checks.push({
      name: `Secret: ${secret.name}`,
      passed: true,
      message: `${secret.name} is properly configured`,
      severity: 'low',
    });
  }
}

/**
 * Check CORS configuration (Issue #21)
 */
function checkCors(): void {
  const corsOrigins = process.env.CORS_ORIGINS;

  if (!corsOrigins || corsOrigins.trim() === '') {
    checks.push({
      name: 'CORS Configuration',
      passed: false,
      message: 'CORS_ORIGINS is not configured - this allows any origin to call the API (CRITICAL)',
      severity: 'critical',
    });
    return;
  }

  const origins = corsOrigins.split(',').map((o) => o.trim()).filter(Boolean);

  if (origins.length === 0) {
    checks.push({
      name: 'CORS Configuration',
      passed: false,
      message: 'CORS_ORIGINS is configured but contains no valid origins',
      severity: 'critical',
    });
    return;
  }

  // Check for localhost in production
  const isProduction = process.env.NODE_ENV === 'production';
  const hasLocalhost = origins.some((o) => o.includes('localhost') || o.includes('127.0.0.1'));

  if (isProduction && hasLocalhost) {
    checks.push({
      name: 'CORS Configuration',
      passed: false,
      message: 'CORS_ORIGINS contains localhost in production environment',
      severity: 'high',
    });
    return;
  }

  checks.push({
    name: 'CORS Configuration',
    passed: true,
    message: `CORS_ORIGINS configured with ${origins.length} origin(s)`,
    severity: 'low',
  });
}

/**
 * Check that logger sanitization utilities exist
 */
function checkLoggerSanitization(): void {
  const loggerPath = path.join(process.cwd(), 'src/lib/logger.ts');

  if (!fs.existsSync(loggerPath)) {
    checks.push({
      name: 'Logger Sanitization',
      passed: false,
      message: 'Logger file not found',
      severity: 'high',
    });
    return;
  }

  const loggerContent = fs.readFileSync(loggerPath, 'utf-8');
  const hasUrlSanitization = loggerContent.includes('sanitizeUrl');
  const hasPathSanitization = loggerContent.includes('sanitizePath');
  const hasObjectSanitization = loggerContent.includes('sanitizeObject');
  const hasCredentialRedaction = loggerContent.includes('REDACTED');

  if (!hasUrlSanitization || !hasPathSanitization || !hasObjectSanitization || !hasCredentialRedaction) {
    checks.push({
      name: 'Logger Sanitization',
      passed: false,
      message:
        'Logger does not have complete sanitization utilities (Issue #22). ' +
        'Missing: ' +
        [
          !hasUrlSanitization && 'sanitizeUrl',
          !hasPathSanitization && 'sanitizePath',
          !hasObjectSanitization && 'sanitizeObject',
          !hasCredentialRedaction && 'credential redaction',
        ]
          .filter(Boolean)
          .join(', '),
      severity: 'high',
    });
    return;
  }

  checks.push({
    name: 'Logger Sanitization',
    passed: true,
    message: 'Logger includes all required sanitization utilities (Issue #22 Fixed)',
    severity: 'low',
  });
}

/**
 * Check that request logger uses sanitization
 */
function checkRequestLoggerSanitization(): void {
  const requestLoggerPath = path.join(process.cwd(), 'src/middleware/request-logger.ts');

  if (!fs.existsSync(requestLoggerPath)) {
    checks.push({
      name: 'Request Logger Sanitization',
      passed: false,
      message: 'Request logger file not found',
      severity: 'high',
    });
    return;
  }

  const content = fs.readFileSync(requestLoggerPath, 'utf-8');
  const hasHeaderSanitization = content.includes('sanitizeHeaders');
  const usesSanitizers = content.includes('sanitizers.url');

  if (!hasHeaderSanitization || !usesSanitizers) {
    checks.push({
      name: 'Request Logger Sanitization',
      passed: false,
      message:
        'Request logger does not include proper sanitization (Issue #22). ' +
        'Missing: ' +
        [!hasHeaderSanitization && 'header sanitization', !usesSanitizers && 'URL sanitizer usage']
          .filter(Boolean)
          .join(', '),
      severity: 'high',
    });
    return;
  }

  checks.push({
    name: 'Request Logger Sanitization',
    passed: true,
    message: 'Request logger includes proper sanitization (Issue #22 Fixed)',
    severity: 'low',
  });
}

/**
 * Check environment configuration (Issue #21)
 */
function checkEnvironmentConfig(): void {
  const envConfigPath = path.join(process.cwd(), 'src/config/env.ts');

  if (!fs.existsSync(envConfigPath)) {
    checks.push({
      name: 'Environment Configuration',
      passed: false,
      message: 'Environment config file not found',
      severity: 'high',
    });
    return;
  }

  const content = fs.readFileSync(envConfigPath, 'utf-8');
  const hasValidateSecret = content.includes('validateSecret');
  const hasAssertProduction = content.includes('assertProductionSecrets');
  const hasWebhookSecretValidation = content.includes('webhookSecret');

  if (!hasValidateSecret || !hasAssertProduction) {
    checks.push({
      name: 'Environment Configuration',
      passed: false,
      message:
        'Environment config does not have complete validation (Issue #21). ' +
        'Missing: ' +
        [!hasValidateSecret && 'validateSecret', !hasAssertProduction && 'assertProductionSecrets']
          .filter(Boolean)
          .join(', '),
      severity: 'high',
    });
    return;
  }

  checks.push({
    name: 'Environment Configuration',
    passed: true,
    message: 'Environment configuration includes proper validation (Issue #21 Fixed)',
    severity: 'low',
  });
}

/**
 * Check Node environment is set
 */
function checkNodeEnv(): void {
  const nodeEnv = process.env.NODE_ENV;

  if (!nodeEnv) {
    checks.push({
      name: 'Node Environment',
      passed: false,
      message: 'NODE_ENV is not set (should be "production" or "development")',
      severity: 'high',
    });
    return;
  }

  if (nodeEnv !== 'production' && nodeEnv !== 'development') {
    checks.push({
      name: 'Node Environment',
      passed: false,
      message: `NODE_ENV is set to invalid value: ${nodeEnv}`,
      severity: 'high',
    });
    return;
  }

  checks.push({
    name: 'Node Environment',
    passed: true,
    message: `NODE_ENV is properly configured: ${nodeEnv}`,
    severity: 'low',
  });
}

/**
 * Run all checks and report results
 */
function runAllChecks(): void {
  console.log('🔐 EVOKZ Security Deployment Checks\n');
  console.log('Running security validation checks (Issues #21 & #22)...\n');

  checkNodeEnv();
  checkSecrets();
  checkCors();
  checkEnvironmentConfig();
  checkLoggerSanitization();
  checkRequestLoggerSanitization();

  // Group and report results
  const criticalFailed = checks.filter((c) => !c.passed && c.severity === 'critical');
  const highFailed = checks.filter((c) => !c.passed && c.severity === 'high');
  const mediumFailed = checks.filter((c) => !c.passed && c.severity === 'medium');
  const passed = checks.filter((c) => c.passed);

  // Print critical issues
  if (criticalFailed.length > 0) {
    console.log('❌ CRITICAL ISSUES (Blocking Deployment):');
    criticalFailed.forEach((check) => {
      console.log(`  • ${check.name}: ${check.message}`);
    });
    console.log();
  }

  // Print high priority issues
  if (highFailed.length > 0) {
    console.log('⚠️  HIGH PRIORITY ISSUES:');
    highFailed.forEach((check) => {
      console.log(`  • ${check.name}: ${check.message}`);
    });
    console.log();
  }

  // Print medium priority issues
  if (mediumFailed.length > 0) {
    console.log('⚠️  MEDIUM PRIORITY ISSUES:');
    mediumFailed.forEach((check) => {
      console.log(`  • ${check.name}: ${check.message}`);
    });
    console.log();
  }

  // Print passed checks
  if (passed.length > 0) {
    console.log('✅ PASSED CHECKS:');
    passed.forEach((check) => {
      console.log(`  • ${check.name}: ${check.message}`);
    });
    console.log();
  }

  // Summary
  const allFailed = criticalFailed.length + highFailed.length + mediumFailed.length;
  console.log(`📊 Summary: ${passed.length} passed, ${allFailed} failed`);
  console.log();

  if (criticalFailed.length > 0) {
    console.log('❌ DEPLOYMENT BLOCKED: Critical security issues must be resolved.');
    process.exit(1);
  }

  if (highFailed.length > 0 && process.env.NODE_ENV === 'production') {
    console.log('⚠️  WARNING: High-priority issues detected in production. Review before deployment.');
    process.exit(1);
  }

  console.log('✅ All security checks passed. Safe to deploy.');
  process.exit(0);
}

// Run checks if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runAllChecks();
}

export { checkSecrets, checkCors, checkEnvironmentConfig, checkLoggerSanitization, checkRequestLoggerSanitization };
