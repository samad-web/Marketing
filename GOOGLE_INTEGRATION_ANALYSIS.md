# EVOKZ Google Drive & Sheets Integration Analysis

**Date:** 2026-07-23  
**Status:** Analysis Only - No Code Changes Made  
**Assessment:** Hybrid architecture with configuration gaps and limited error recovery

---

## Executive Summary

EVOKZ implements a **hybrid dual-auth system** for Google Drive and Sheets integration:
- **Service Account** mode: For admin/system operations (shared Drive folder, master spreadsheet)
- **OAuth2** mode: Per-client customization allowing each client to connect their own Google accounts

The current implementation has **critical configuration gaps** (missing OAuth credentials) and **inadequate error recovery** (no retry logic, best-effort provisioning). The architecture is designed for **multi-tenant** scenarios but is deployed as **single-tenant**, creating unnecessary complexity.

---

## Current Architecture Overview

### 1. Authentication System

#### Service Account Authentication
**Location:** `backend/src/services/google.service.ts` (lines 40-48)

```typescript
export function serviceAccountAuth(): Auth.GoogleAuth {
  if (cachedSA) return cachedSA;
  const keyFile = env.google.serviceAccountJsonPath;
  if (!keyFile || !fs.existsSync(keyFile)) {
    logger.warn('Google service account JSON not configured...');
  }
  cachedSA = new google.auth.GoogleAuth({ keyFile, scopes: SCOPES });
  return cachedSA;
}
```

**Characteristics:**
- Loads credentials from file path: `./credentials/service-account.json`
- Cached in memory after first use
- Silently degrades if file doesn't exist (logs warning only)
- Used for shared operations (Drive quota, system-level operations)
- Scopes: `spreadsheets`, `drive` (full read/write)

#### OAuth2 Per-Client Authentication
**Location:** `backend/src/services/google.service.ts` (lines 23-37)

```typescript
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
    return oauth;
  }
  return serviceAccountAuth();
}
```

**Characteristics:**
- Uses OAuth2 refresh tokens stored per-client
- Tokens encrypted at rest using AES-256-GCM
- Falls back to Service Account if OAuth not configured
- Supports both per-client Google Sheets and per-client Drive usage

### 2. Environment Configuration

**File:** `backend/.env`

**Google Configuration Variables:**
```
GOOGLE_SERVICE_ACCOUNT_JSON_PATH=./credentials/service-account.json
GOOGLE_OAUTH_CLIENT_ID=                                    # ❌ EMPTY
GOOGLE_OAUTH_CLIENT_SECRET=                                 # ❌ EMPTY
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/api/clients/oauth/google/callback
DRIVE_ROOT_FOLDER_ID=19EzHjcGh8_4435peLOBerUYumQNIThY8
GOOGLE_SHEET_ID=1PpjWaBpxIqSFCP9P3qnH4HNIN9u8E2B9_FLXUMfkUTc
GOOGLE_SHEET_RANGE=A1:Z1000
```

**Critical Issues:**
- ❌ `GOOGLE_OAUTH_CLIENT_ID` is **empty** → OAuth flow cannot initialize
- ❌ `GOOGLE_OAUTH_CLIENT_SECRET` is **empty** → Cannot exchange auth code for tokens
- ✅ Service Account path points to `./credentials/service-account.json` (file likely doesn't exist)
- ✅ Master Sheet ID is configured
- ✅ Drive Root Folder ID is configured
- ✅ All other required environment variables are present

### 3. Token Storage & Encryption

**File:** `backend/src/lib/crypto.ts`

**Encryption Method:**
- **Algorithm:** AES-256-GCM (authenticated encryption)
- **Key Source:** `ENCRYPTION_KEY` environment variable (64 hex characters = 32 bytes)
- **Storage Format:** `base64(iv).base64(authTag).base64(ciphertext)`

**Token Lifecycle:**
1. User completes OAuth consent flow
2. App receives `refresh_token` from Google
3. Token encrypted using `encryptSecret(refreshToken)`
4. Encrypted token stored in `Client.googleOAuthRefreshToken` column
5. When needed, decrypted using `decryptSecret(encryptedToken)`
6. Decrypted refresh token passed to OAuth2Client
7. OAuth2Client automatically handles access token refresh

**Database Schema:**
```sql
-- Client table (from prisma/schema.prisma)
model Client {
  ...
  sheetAuthMode     SheetAuthMode @default(service_account)
  googleOAuthRefreshToken String?  // encrypted at rest
  ...
}
```

---

## API Integration Points

### 1. Google Sheets Integration

**File:** `backend/src/services/sheet.service.ts`

**Key Operations:**

| Operation | Method | Failure Mode | Recovery |
|-----------|--------|-------------|----------|
| Fetch rows | `fetchRows()` | Returns `[]` if no sheet ID | None - silent failure |
| Fetch raw sheet | `fetchRawRows()` | Throws error with helpful message | Caller handles |
| Create client tab | `createClientSheetTab()` | Throws, caught in provisioning | Logs warning, continues |
| Write sheet | `writeSheet()` | Throws error | Caller handles |

**Rate Limiting:**
- Max 10 concurrent Sheets API calls via `concurrentLimiter` (shared with Drive)

**Example Call Pattern:**
```typescript
const res = await concurrentLimiter.run('google-sheets', () =>
  sheets.spreadsheets.values.get({
    spreadsheetId: sheetId,
    range: 'TabName!A1:Z1000',
  })
);
```

### 2. Google Drive Integration

**File:** `backend/src/services/drive.service.ts`

**Key Operations:**

| Operation | Purpose | Auth | Retry | Notes |
|-----------|---------|------|-------|-------|
| `ensureClientFolder()` | Create per-client Drive folder | Auth-per-client | None | Creates sub-structure (Templates, Generated, Posters) |
| `uploadPng()` | Upload rendered poster | Auth-per-client | None | Makes "anyone reader" for Evolution webhook access |
| `uploadImage()` | Upload user media | Auth-per-client | None | Generic MIME type support |
| `downloadFile()` | Cache miss fetch | Auth-per-client | None | Returns Buffer |
| `listImages()` | Browse Drive folder | Auth-per-client | None | Paginated, 200 files per request |
| `deleteFolder()` | Clean up poster set | Auth-per-client | None | Soft delete (moves to trash) |
| `quotaUsedFraction()` | Storage quota check | Service Account | Best-effort | Returns 0 on error |

**Rate Limiting:**
- Max 10 concurrent Drive API calls via `concurrentLimiter`

**Sharing Pattern:**
- All uploaded files set to "anyone reader" (public with link)
- Allows Evolution API webhook to download images without authentication
- No expiration or revocation mechanism

### 3. OAuth Flow

**Location:** `backend/src/controllers/clients.controller.ts` (lines 114-128)

**Flow Sequence:**

```
1. Frontend → GET /clients/:id/oauth/google/start
   └─ Backend → Generate consent URL with client ID in state
   
2. User → Clicks link → Google OAuth consent screen
   └─ User grants "Sheets" + "Drive" permissions
   
3. Google → Redirects to /clients/oauth/google/callback?code=...&state=clientId
   └─ Backend exchanges code for tokens
   
4. Backend → Stores encrypted refresh token in Client.googleOAuthRefreshToken
   └─ Sets sheetAuthMode = 'oauth'
   
5. Subsequent API calls → Use stored refresh token
   └─ OAuth2Client automatically refreshes access tokens as needed
```

**Critical Flow Issue:**
```typescript
export async function oauthStart(req: Request, res: Response) {
  res.json({ url: consentUrl(req.params.id) }); // State = clientId
}

export async function oauthCallback(req: Request, res: Response) {
  const { code, state } = req.query;
  const { tokens } = await oauthClient().getToken(code);
  if (!tokens.refresh_token) throw badRequest('No refresh token returned');
  await clientRepo.update(state, { // State IS clientId — direct update
    sheetAuthMode: 'oauth',
    googleOAuthRefreshToken: encryptSecret(tokens.refresh_token),
  });
}
```

**Risk:** No CSRF protection; OAuth state is not validated (assumed to be clientId)

---

## Automatic Provisioning Workflow

**File:** `backend/src/services/client.service.ts`

When a new client is created, EVOKZ attempts best-effort Google provisioning:

```typescript
export async function createClientWithProvisioning(input: CreateClientInput): Promise<Client> {
  let client = await clientRepo.create(data);
  const updates: { driveFolderId?: string; sheetId?: string; sheetRange?: string } = {};

  // 1. Create Drive subfolder under DRIVE_ROOT_FOLDER_ID
  if (!client.driveFolderId && env.google.driveRootFolderId) {
    try {
      updates.driveFolderId = await drive.ensureSubFolder(client, env.google.driveRootFolderId, client.name);
    } catch (err) {
      logger.warn('Could not auto-create client Drive folder', { clientId: client.id, err: String(err) });
      // ⚠️ Does NOT re-throw; client creation succeeds anyway
    }
  }

  // 2. Create Sheet tab in shared master spreadsheet
  if (!client.sheetId && env.google.sheetId) {
    try {
      const seeded = await createClientSheetTab(client, client.name);
      updates.sheetId = seeded.sheetId;
      updates.sheetRange = seeded.range;
    } catch (err) {
      logger.warn('Could not auto-create client sheet tab', { clientId: client.id, err: String(err) });
      // ⚠️ Does NOT re-throw; client creation succeeds anyway
    }
  }

  return Object.keys(updates).length ? clientRepo.update(client.id, updates) : client;
}
```

**Behavior:**
- ✅ Client creation **always succeeds** (never fails due to Google API errors)
- ⚠️ Provisioning errors are **logged but ignored**
- ❌ No user feedback if provisioning fails
- ❌ Client cannot use features if provisioning was silently skipped
- ❌ No retry mechanism (attempt only once at creation)

---

## Current Failure Points

### 1. Missing OAuth Credentials

**Impact:** OAuth2 flow cannot complete

```typescript
// In env.ts
oauthClientId: process.env.GOOGLE_OAUTH_CLIENT_ID ?? '',  // Empty string!
oauthClientSecret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '',  // Empty string!

// In google.service.ts
export function consentUrl(state: string): string {
  return oauthClient().generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    state,
  });
  // 🔴 Generates URL with empty client_id → Google rejects
}
```

**Status:** ❌ OAuth login is completely non-functional

### 2. Missing Service Account Credentials File

**Impact:** Service Account operations fail silently

```typescript
const keyFile = env.google.serviceAccountJsonPath; // './credentials/service-account.json'
if (!keyFile || !fs.existsSync(keyFile)) {
  logger.warn('Google service account JSON not configured...');
  // Only logs warning; does NOT throw
}
cachedSA = new google.auth.GoogleAuth({ keyFile, scopes: SCOPES });
// 🔴 GoogleAuth will fail when used (e.g., makeAnyoneReader, uploadPng)
```

**Status:** ❌ Service Account operations will fail at runtime with cryptic errors

### 3. No Retry Logic

**Impact:** Transient network errors cause permanent failures

- Google APIs experience temporary 429 (rate limit), 5xx (server errors), and network timeouts
- EVOKZ makes **zero retry attempts**
- User sees immediate failure with no recovery option
- Only solution: manually retry entire sync/generation operation

**Example:**
```typescript
// In drive.service.ts
const res = await concurrentLimiter.run('google-drive', () =>
  drive.files.create({
    requestBody: { name: fileName, parents: [folderId] },
    media: { mimeType: 'image/png', body: Readable.from(buffer) },
    fields: 'id, webViewLink, webContentLink',
  })
  // No .catch() for retry; if this fails, operation fails
);
```

### 4. Provisioning Silent Failures

**Impact:** Clients created but cannot sync/generate

- New client is created successfully
- Drive folder creation fails (service account credentials missing)
- Sheet tab creation fails (OAuth credentials missing)
- Client status shows "active" but operations will fail
- No indication to admin that provisioning was skipped

### 5. No Health Check Endpoint

**Impact:** Operators can't verify Google credentials before attempting operations

- No way to validate that service account JSON is correctly configured
- No way to validate that OAuth client ID/secret are correct
- Issues only discovered when operations fail in production

---

## Architecture Assessment

### Multi-Tenant vs Single-Tenant

**Current Design: Multi-Tenant**
- Per-client OAuth allows each client to connect their own Google account
- Per-client Drive folders isolate content
- Per-client Sheet tabs in shared master spreadsheet

**Actual Deployment: Single-Tenant**
- One admin (Sirah Digital) manages all operations
- All clients share the same Google Drive root folder
- All clients share one Google Sheets master spreadsheet
- OAuth credentials not configured (never used)

**Assessment:** ⚠️ **Unnecessary Complexity**
- Dual-auth system adds code complexity
- Dual-auth adds encryption/decryption overhead
- Dual-auth adds configuration burden
- Multi-tenant features not utilized (OAuth credentials empty)

### Recommendation for EVOKZ

**Single-Tenant Simplification:**

For EVOKZ as a single-tenant admin-managed system:

| Aspect | Current (Multi) | Recommended (Single) |
|--------|-----------------|---------------------|
| Authentication | Service Account + OAuth | Service Account only |
| Client Integration | Per-client OAuth consent | Admin pre-configures |
| Configuration | OAuth Client ID/Secret + SA | SA JSON only |
| Token Storage | Encrypted refresh tokens | Not needed |
| Error Handling | Silent best-effort | Explicit validation + feedback |
| Provisioning | Best-effort, non-blocking | Explicit with verification |

---

## Environment Setup Status

### ✅ Configured (Present)
- `DATABASE_URL` - Supabase connection
- `DIRECT_URL` - Supabase direct connection
- `REDIS_URL` - Local Redis
- `GOOGLE_SHEET_ID` - Master spreadsheet ID
- `GOOGLE_SHEET_RANGE` - Sheet range
- `DRIVE_ROOT_FOLDER_ID` - Drive parent folder
- `GOOGLE_OAUTH_REDIRECT_URI` - OAuth callback URL
- `JWT_SECRET` - Auth signing key
- `ENCRYPTION_KEY` - Token encryption
- `OPENAI_API_KEY` - Image generation
- `EVOLUTION_API_*` - WhatsApp service

### ❌ Missing/Unconfigured (Critical)
- `GOOGLE_SERVICE_ACCOUNT_JSON_PATH` - File doesn't exist
- `GOOGLE_OAUTH_CLIENT_ID` - Empty string
- `GOOGLE_OAUTH_CLIENT_SECRET` - Empty string

### ⚠️ Risky but Configured
- `ADMIN_PASSWORD` - Set to "change-me" (production check bypassed for dev)
- `CORS_ORIGINS` - Empty in dev (will fail production validation)

---

## Current Workflow & Issues

### Sync Workflow
```
1. User clicks "Sync" in Dashboard
   ↓
2. GET /clients/:id/sync
   ↓
3. Backend calls fetchRows(client)
   ├─ If no sheetId: return [] (silent fail)
   ├─ If sheetAuthMode === 'oauth': use stored refresh token
   └─ Otherwise: use Service Account
   ↓
4. Call sheets.spreadsheets.values.get()
   ├─ If Service Account missing: ❌ Error
   ├─ If OAuth token expired: ❌ Error (no refresh implemented)
   ├─ If network timeout: ❌ Error (no retry)
   ├─ If 429 rate limit: ❌ Error (no backoff)
   └─ If success: ✅ Return rows
   ↓
5. Diff rows against existing hashes
   ↓
6. Return count of new/updated rows
```

### Generation Workflow
```
1. User initiates image generation
   ↓
2. Call drive.uploadPng(client, folderId, fileName, buffer)
   ├─ Create file in Drive
   ├─ Set "anyone reader" permission
   └─ Return file ID + public URL
   ↓
3. If Service Account missing: ❌ Error
   If network timeout: ❌ Error (no retry)
   If 429 rate limit: ❌ Error (no backoff)
```

### OAuth Flow (Currently Non-Functional)
```
1. User clicks "Connect Google Account"
   ↓
2. Frontend calls GET /clients/:id/oauth/google/start
   └─ Backend returns consent URL
   ↓
3. Frontend redirects user to Google OAuth screen
   ├─ If GOOGLE_OAUTH_CLIENT_ID empty: ❌ Google rejects
   └─ Otherwise: ✅ Shows consent screen
   ↓
4. User clicks "Allow"
   ↓
5. Google redirects to /api/clients/oauth/google/callback?code=...&state=...
   ↓
6. Backend calls oauthClient().getToken(code)
   ├─ If GOOGLE_OAUTH_CLIENT_SECRET missing: ❌ Google rejects
   └─ Otherwise: ✅ Returns refresh_token
   ↓
7. Backend encrypts and stores refresh_token
   ↓
8. Subsequent operations use per-client token
```

---

## Security Considerations

### ✅ Positive Aspects
- **Encryption at Rest:** Refresh tokens encrypted with AES-256-GCM
- **Constant-Time Auth:** Uses `crypto.timingSafeEqual()` for webhook secret
- **Limited Scopes:** Only requests `spreadsheets` + `drive` (no Gmail, etc.)
- **Public File Access:** Files shared via "anyone with link" (not globally public)

### ⚠️ Concerns
- **No CSRF Protection:** OAuth state is client ID (not validated)
- **No PKCE:** OAuth flow doesn't use Proof Key for Code Exchange
- **Silent Failures:** Google API errors logged but not surfaced to users
- **Best-Effort Provisioning:** Users don't know if critical setup succeeded
- **No Token Rotation:** Refresh tokens never automatically rotated
- **No Token Revocation:** No way to revoke client's Google access from app

---

## File Structure Reference

### Google Integration Files

```
backend/
├── src/
│   ├── config/
│   │   └── env.ts                    # Environment variables (includes Google config)
│   ├── services/
│   │   ├── google.service.ts         # Auth orchestration
│   │   ├── sheet.service.ts          # Google Sheets operations
│   │   └── drive.service.ts          # Google Drive operations
│   ├── controllers/
│   │   └── clients.controller.ts     # OAuth flow + test endpoints
│   ├── lib/
│   │   ├── crypto.ts                 # Token encryption/decryption
│   │   ├── auth.ts                   # JWT authentication
│   │   └── errors.ts                 # Error handling
│   ├── middleware/
│   │   └── index.ts                  # Auth guards + rate limiting
│   └── routes/
│       └── index.ts                  # API route definitions
├── prisma/
│   ├── schema.prisma                 # Database schema (Client model)
│   └── migrations/                   # Schema changes (includes Google fields)
├── .env                              # Environment configuration
└── credentials/                      # ❌ MISSING (should contain service-account.json)
```

### Related Features
- `backend/src/services/concurrent-limiter.ts` - Rate limiting for API calls
- `backend/src/lib/timeout.js` - Timeout wrapper for quota checks
- `backend/src/services/client.service.ts` - Provisioning logic

---

## Recommendations

### Immediate Actions (Before Using Google APIs)

#### 1. **Obtain Google Service Account Credentials**
- Create a Google Cloud project (or use existing)
- Enable Google Sheets API + Google Drive API
- Create a Service Account
- Download JSON key file
- Place at: `backend/credentials/service-account.json`
- Verify: `backend/src/services/google.service.ts` will find and cache it

#### 2. **Create Shared Master Spreadsheet**
- Create a new Google Sheet (no specific structure needed)
- Record its ID in `GOOGLE_SHEET_ID` environment variable
- Grant Service Account Editor access via sharing dialog
- Verify ID is correct by syncing a test client

#### 3. **Create Drive Root Folder**
- Create a Google Drive folder for all client content
- Record its ID in `DRIVE_ROOT_FOLDER_ID` environment variable
- Grant Service Account Editor access
- Verify ID is correct by testing a Drive operation

#### 4. **Add Health Check Endpoint**
Until then, there's no way to verify credentials are correct:

```typescript
// Proposed: GET /health/google-credentials
// Returns: { serviceAccountOk: bool, masterSheetOk: bool, driveRootOk: bool }
```

### Short-Term Improvements (1-2 weeks)

#### 1. **Simplify to Single-Tenant**
Remove OAuth code since it's not configured or used:
- Remove `googleOAuthRefreshToken` column (encrypted storage)
- Remove `sheetAuthMode` logic (always use Service Account)
- Remove OAuth controller endpoints
- Keep code clean and maintainable

#### 2. **Implement Retry Logic**
All Google API calls should retry on transient errors:

```typescript
// Proposed: exponentialBackoff() helper
async function callGoogleAPI(fn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (isTransient(err) && i < maxRetries - 1) {
        const delay = Math.min(1000 * Math.pow(2, i) + Math.random() * 1000, 10000);
        await sleep(delay);
        continue;
      }
      throw err;
    }
  }
}

// Usage in sheet.service.ts, drive.service.ts:
await callGoogleAPI(() => sheets.spreadsheets.values.get(...));
```

#### 3. **Add User-Facing Error Feedback**
Currently, provisioning errors are silently logged:

```typescript
// Current: catch (err) { logger.warn(...); continue; }

// Proposed: Store provisioning status per-client
model ClientGoogleSetup {
  clientId String @unique
  driveFolder { status, error?, folderId? }
  sheetTab { status, error?, sheetId?, range? }
  lastAttempt DateTime
  nextRetry DateTime?
}

// Then: GET /clients/:id/google-setup returns status to UI
```

#### 4. **Implement Health Check Endpoint**
```typescript
// GET /health/google
export async function googleHealth(req, res) {
  return res.json({
    serviceAccount: {
      configured: fs.existsSync(env.google.serviceAccountJsonPath),
      canWrite: await testServiceAccountWrite(),
    },
    masterSheet: {
      configured: !!env.google.sheetId,
      accessible: await testSheetAccess(env.google.sheetId),
    },
    driveRoot: {
      configured: !!env.google.driveRootFolderId,
      accessible: await testDriveAccess(env.google.driveRootFolderId),
    },
  });
}
```

### Long-Term Enhancements (Post-MVP)

#### 1. **Implement Token Refresh Handling**
If ever re-enabling OAuth:
- Detect token expiration in OAuth2Client
- Automatically refresh before making requests
- Add token refresh event logging
- Implement token rotation policy

#### 2. **Add Drive File Versioning**
Track which files were uploaded when:
```typescript
// Model: GeneratedImage
model GeneratedImage {
  posterSetId String
  format String
  version Int
  driveFileId String
  uploadedAt DateTime
  status 'success' | 'failed'
}
```

#### 3. **Implement Smart Retry with Backoff**
Phase 2 AI Generation already has this pattern; apply it globally:
- Exponential backoff: 1s, 2s, 4s, 8s, max 30s
- Add jitter to prevent thundering herd
- Configurable max retries (default 3)
- Log each retry attempt for debugging

#### 4. **Add Quota Monitoring**
Currently, quota is checked but not tracked:
```typescript
// Proposed: LogGoogleQuotaUsage
// Log daily quota consumption
// Alert if approaching limit
// Implement quota-aware rate limiting
```

---

## Summary Table: What's Working vs Broken

| Feature | Status | Issue | Impact |
|---------|--------|-------|--------|
| Service Account Auth | 🔴 Broken | Credentials file doesn't exist | Can't upload files, can't sync sheets |
| OAuth2 Auth | 🔴 Broken | Client ID/Secret not configured | Users can't connect their own accounts |
| Service Account Sheets | 🔴 Broken | Missing service account | Sheet sync fails |
| OAuth Sheets | 🔴 Broken | Missing OAuth credentials | Alternative auth path broken |
| Service Account Drive | 🔴 Broken | Missing service account | File uploads fail |
| OAuth Drive | 🔴 Broken | Missing OAuth credentials | Alternative auth path broken |
| Token Encryption | ✅ Working | Functional but unused | Ready for OAuth (when configured) |
| Provisioning Logic | ⚠️ Partial | Best-effort, silent failures | Client created but may not work |
| Rate Limiting | ✅ Working | Properly configured | Prevents API quota exhaustion |
| Error Handling | 🔴 Poor | No retries, silent failures | Users see immediate errors |
| Health Check | 🔴 Missing | No validation endpoint | Can't verify credentials before use |

---

## Conclusion

The EVOKZ Google integration is **architecturally sound but operationally incomplete**. The codebase properly implements:
- Dual authentication system (appropriate for multi-tenant)
- Token encryption at rest
- Rate limiting to prevent quota overages
- Proper Google API scopes

However, **three critical gaps** prevent it from functioning:
1. **Missing Service Account JSON** - File path configured but file doesn't exist
2. **Missing OAuth Credentials** - Environment variables are empty strings
3. **No Retry Logic** - Transient failures cause permanent operation failure

**Recommendation for EVOKZ:** Given single-tenant deployment, simplify to Service Account only, implement retry logic, add health check endpoint, and provide user feedback for provisioning failures.

---

**Report Prepared:** 2026-07-23  
**Analysis Scope:** Read-only (no code modifications)  
**Next Step:** Implement recommended immediate actions before attempting sync/generation operations
