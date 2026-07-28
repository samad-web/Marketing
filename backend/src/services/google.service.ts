import fs from 'node:fs';
import { google, type Auth } from 'googleapis';
import { env } from '../config/env.js';
import { decryptSecret } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';

// Default per-request timeout for ALL googleapis calls (Sheets + Drive). Without
// this a slow/unreachable Google endpoint leaves the HTTP request — and the UI
// spinner driving it — pending indefinitely. Rejecting after 15s lets the view
// show an error+retry instead of hanging forever.
google.options({ timeout: 15_000 });

const SCOPES = [
  // full read/write so the app can update the planning sheet from the UI
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive',
];

/**
 * Builds an authenticated Google client for a client record, using either the
 * shared service account or the client's own OAuth2 refresh token.
 */
export function authForClient(client: {
  sheetAuthMode: 'service_account' | 'oauth';
  googleOAuthRefreshToken?: string | null;
}): Auth.GoogleAuth | Auth.OAuth2Client {
  if (client.sheetAuthMode === 'oauth' && client.googleOAuthRefreshToken) {
    const oauth = new google.auth.OAuth2(
      env.google.oauthClientId,
      env.google.oauthClientSecret,
      env.google.oauthRedirectUri,
    );
    oauth.setCredentials({ refresh_token: decryptSecret(client.googleOAuthRefreshToken) });
    return oauth as any;
  }
  return serviceAccountAuth();
}

let cachedSA: Auth.GoogleAuth | null = null;
export function serviceAccountAuth(): Auth.GoogleAuth {
  if (cachedSA) return cachedSA;
  const keyFile = env.google.serviceAccountJsonPath;
  if (!keyFile || !fs.existsSync(keyFile)) {
    logger.warn('Google service account JSON not configured — Sheets/Drive calls will fail until set');
  }
  cachedSA = new google.auth.GoogleAuth({ keyFile, scopes: SCOPES }) as any;
  return cachedSA!;
}

/** OAuth2 client used for the per-client consent flow. */
export function oauthClient() {
  return new google.auth.OAuth2(
    env.google.oauthClientId,
    env.google.oauthClientSecret,
    env.google.oauthRedirectUri,
  );
}

export function consentUrl(state: string): string {
  return oauthClient().generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
    state,
  });
}
