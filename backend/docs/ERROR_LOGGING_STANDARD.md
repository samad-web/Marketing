# Error Logging Standard (Issue #26)

## Problem
Errors were previously logged as strings (`error: String(err)`), which:
- Loses stack traces critical for debugging
- Removes error codes and error names
- Loses nested error causes
- Makes production debugging nearly impossible

## Solution
Use the error-logger utility to properly log errors with full context preservation.

## Quick Start

### Before (❌ Wrong)
```typescript
try {
  await operation();
} catch (err) {
  logger.error('Operation failed', { clientId, error: String(err) }); // ❌ Loses stack
  throw err;
}
```

### After (✅ Correct)
```typescript
import { logErrorWithContext } from '../lib/error-logger.js';

try {
  await operation();
} catch (err) {
  logErrorWithContext(logger, 'Operation failed', err, { clientId });
  throw err;
}
```

## API Reference

### logErrorWithContext()
Basic error logging with optional context.

```typescript
logErrorWithContext(logger, message, error, context?)
```

**Example:**
```typescript
try {
  const result = await prisma.user.findUnique({ where: { id } });
  if (!result) throw new Error('User not found');
} catch (err) {
  logErrorWithContext(logger, 'Failed to fetch user', err, { userId: id });
  throw err;
}
```

**Logged Output (JSON):**
```json
{
  "level": "error",
  "msg": "Failed to fetch user",
  "error": {
    "name": "Error",
    "message": "User not found",
    "stack": "Error: User not found\n    at ...",
    "code": null,
    "cause": null
  },
  "context": {
    "userId": "abc123"
  }
}
```

---

### logErrorWithCode()
Log error with a code for tracking/categorization.

```typescript
logErrorWithCode(logger, message, error, code, context?)
```

**Example:**
```typescript
try {
  const result = await drive.files.create(...);
} catch (err) {
  logErrorWithCode(logger, 'Failed to create Drive folder', err, 'DRIVE_001', {
    clientId,
    folderName: 'MyFolder'
  });
  throw err;
}
```

**Logged Output (JSON):**
```json
{
  "level": "error",
  "msg": "Failed to create Drive folder",
  "errorCode": "DRIVE_001",
  "error": {
    "name": "Error",
    "message": "Quota exceeded",
    "stack": "Error: Quota exceeded\n    at ...",
    "code": "quotaExceeded"
  },
  "context": {
    "clientId": "client123",
    "folderName": "MyFolder"
  }
}
```

**Error Codes by Service:**
- Database: `DB_001`, `DB_002`, etc.
- Drive: `DRIVE_001`, `DRIVE_002`, etc.
- AI: `AI_001`, `AI_002`, etc.
- Auth: `AUTH_001`, `AUTH_002`, etc.

---

### logErrorWithOperation()
Log error with operation tracking (useful for retries).

```typescript
logErrorWithOperation(logger, message, error, {
  operation: string;
  attempt?: number;
  maxAttempts?: number;
  context?: object;
})
```

**Example:**
```typescript
const MAX_RETRIES = 3;

for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
  try {
    return await openai.createImage({ prompt });
  } catch (err) {
    logErrorWithOperation(logger, 'Image generation failed', err, {
      operation: 'imageGeneration',
      attempt,
      maxAttempts: MAX_RETRIES,
      context: { clientId, model: 'dall-e-3' }
    });
    
    if (attempt === MAX_RETRIES) throw err;
    await delay(1000 * attempt); // Exponential backoff
  }
}
```

**Logged Output (JSON):**
```json
{
  "level": "error",
  "msg": "Image generation failed",
  "operation": "imageGeneration",
  "attempt": 1,
  "maxAttempts": 3,
  "error": {
    "name": "Error",
    "message": "Rate limit exceeded",
    "stack": "Error: Rate limit exceeded\n    at ...",
    "code": "rateLimitExceeded"
  },
  "context": {
    "clientId": "client123",
    "model": "dall-e-3"
  }
}
```

---

### logAndRethrow()
Convenience function for logging and immediately rethrowing.

```typescript
logAndRethrow(logger, message, error, context?)
```

**Example:**
```typescript
try {
  await operation();
} catch (err) {
  logAndRethrow(logger, 'Operation failed', err, { clientId });
  // Never reached - error is rethrown
}
```

---

## Error Structure in Logs

Every logged error includes:

| Field | Type | Description |
|-------|------|-------------|
| `error.name` | string | Error constructor name (e.g., "TypeError", "RangeError") |
| `error.message` | string | Error message text |
| `error.stack` | string | Full stack trace (dev only) |
| `error.code` | string? | Error code if present (e.g., "ECONNREFUSED") |
| `error.cause` | string? | Root cause if error was chained |

---

## Service Update Pattern

### Step 1: Import the utility
```typescript
import { logErrorWithContext, logErrorWithCode } from '../lib/error-logger.js';
```

### Step 2: Replace String conversion
**Before:**
```typescript
catch (err) {
  logger.error('Failed to record usage', { clientId, error: String(err) });
  throw err;
}
```

**After:**
```typescript
catch (err) {
  logErrorWithContext(logger, 'Failed to record usage', err, { clientId });
  throw err;
}
```

### Step 3: For operations with retries
```typescript
catch (err) {
  logErrorWithOperation(logger, 'Generation failed', err, {
    operation: 'imageGeneration',
    attempt,
    maxAttempts: MAX_RETRIES,
    context: { clientId }
  });
  if (attempt === MAX_RETRIES) throw err;
}
```

---

## Common Patterns

### Database Operations
```typescript
try {
  const user = await prisma.user.create({ data });
} catch (err) {
  logErrorWithCode(logger, 'Failed to create user', err, 'DB_USER_001', { email });
  throw err;
}
```

### External API Calls
```typescript
try {
  const result = await openai.createImage({ prompt });
} catch (err) {
  logErrorWithCode(logger, 'OpenAI image generation failed', err, 'AI_IMAGE_001', {
    clientId,
    model: 'dall-e-3'
  });
  throw err;
}
```

### Google Drive Operations
```typescript
try {
  const response = await drive.files.create({ requestBody });
} catch (err) {
  logErrorWithCode(logger, 'Failed to upload file to Drive', err, 'DRIVE_UPLOAD_001', {
    clientId,
    fileName,
    folderId
  });
  throw err;
}
```

### Retry Loops
```typescript
for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
  try {
    return await operation();
  } catch (err) {
    logErrorWithOperation(logger, 'Operation failed', err, {
      operation: 'myOperation',
      attempt,
      maxAttempts: MAX_RETRIES,
      context: { clientId }
    });
    if (attempt === MAX_RETRIES) throw err;
  }
}
```

### Silent Failures (Non-throwing)
```typescript
try {
  await cleanupOperation();
} catch (err) {
  logErrorWithContext(logger, 'Cleanup failed (non-critical)', err, { clientId });
  // Don't throw - cleanup failures shouldn't block the main flow
}
```

---

## Benefits

✅ **Full Stack Traces**: Preserved for debugging in development  
✅ **Error Codes**: Consistent error tracking across logs  
✅ **Structured Logging**: All errors include name, message, stack, code  
✅ **Contextual Data**: Always include relevant context (clientId, etc.)  
✅ **Retry Tracking**: Know which attempt failed when retrying  
✅ **No String Conversion**: Never lose error information  
✅ **Type Safe**: TypeScript support with proper typing  

---

## Migration Checklist

- [ ] Import error-logger utility in service
- [ ] Replace all `error: String(err)` with `logErrorWithContext()`
- [ ] Add error codes for critical operations
- [ ] Track operation + attempt for retry scenarios
- [ ] Include relevant context in every error log
- [ ] Test that stack traces appear in logs
- [ ] Verify error codes are consistent
- [ ] Update related services

---

## Testing Error Logs

### In Development
Enable stack traces by setting `NODE_ENV=development`:
```bash
NODE_ENV=development npm run dev
```

Error logs will include full stack traces.

### In Production
Stack traces are omitted for security, but all other fields remain:
```json
{
  "level": "error",
  "msg": "Operation failed",
  "error": {
    "name": "Error",
    "message": "Quota exceeded",
    "code": "quotaExceeded"
  }
}
```

---

## Related Issues
- Issue #22: Security (Credential redaction in logs)
- Issue #26: Error Logging (This issue)

---

**Updated:** 2026-07-29  
**Status:** STANDARD ESTABLISHED
