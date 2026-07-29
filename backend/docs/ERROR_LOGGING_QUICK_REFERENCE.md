# Error Logging Quick Reference (Issue #26)

## Import Statement
```typescript
import { 
  logErrorWithContext,
  logErrorWithCode, 
  logErrorWithOperation,
  logAndRethrow 
} from '../lib/error-logger.js';
```

---

## API Quick Reference

### 1. logErrorWithContext()
**Use for**: Basic error logging with optional context

```typescript
logErrorWithContext(logger, 'Message', error, { context: value });
```

**Examples**:
```typescript
// Simple
logErrorWithContext(logger, 'Operation failed', err);

// With context
logErrorWithContext(logger, 'User fetch failed', err, { userId: '123' });
```

---

### 2. logErrorWithCode()
**Use for**: Errors that need tracking codes

```typescript
logErrorWithCode(logger, 'Message', error, 'CODE_001', { context });
```

**Examples**:
```typescript
// Database error
logErrorWithCode(logger, 'Failed to create user', err, 'DB_USER_001', { email });

// Drive error
logErrorWithCode(logger, 'Failed to upload file', err, 'DRIVE_UPLOAD_001', { fileName });

// Credit error
logErrorWithCode(logger, 'Failed to record usage', err, 'CREDIT_001', { clientId });
```

---

### 3. logErrorWithOperation()
**Use for**: Retry scenarios and operation tracking

```typescript
logErrorWithOperation(logger, 'Message', error, {
  operation: 'operationName',
  attempt?: number,
  maxAttempts?: number,
  context?: { key: value }
});
```

**Examples**:
```typescript
for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
  try {
    return await operation();
  } catch (err) {
    logErrorWithOperation(logger, 'Operation failed', err, {
      operation: 'imageGeneration',
      attempt,
      maxAttempts: MAX_RETRIES,
      context: { clientId }
    });
    if (attempt === MAX_RETRIES) throw err;
  }
}
```

---

### 4. logAndRethrow()
**Use for**: Log and immediately throw

```typescript
logAndRethrow(logger, 'Message', error, { context });
// Throws - no code after this line executes
```

**Example**:
```typescript
try {
  const data = await fetch(url);
} catch (err) {
  logAndRethrow(logger, 'Fetch failed', err, { url });
  // Never reached
}
```

---

## Pattern Replacements

### Pattern 1: Basic Error
```typescript
// ❌ WRONG
logger.error('Failed', { error: String(err) });

// ✅ CORRECT
logErrorWithContext(logger, 'Failed', err);
```

### Pattern 2: Error with Context
```typescript
// ❌ WRONG
logger.error('Failed', { clientId, error: String(err) });

// ✅ CORRECT
logErrorWithContext(logger, 'Failed', err, { clientId });
```

### Pattern 3: Error with Code
```typescript
// ❌ WRONG
logger.error('DB operation failed', { error: String(err) });

// ✅ CORRECT
logErrorWithCode(logger, 'DB operation failed', err, 'DB_001', { table: 'users' });
```

### Pattern 4: Retry Loop
```typescript
// ❌ WRONG
for (let i = 1; i <= 3; i++) {
  try {
    return await operation();
  } catch (err) {
    logger.error(`Attempt ${i}`, { error: String(err) });
  }
}

// ✅ CORRECT
for (let i = 1; i <= 3; i++) {
  try {
    return await operation();
  } catch (err) {
    logErrorWithOperation(logger, 'Operation failed', err, {
      operation: 'myOp',
      attempt: i,
      maxAttempts: 3
    });
    if (i === 3) throw err;
  }
}
```

### Pattern 5: Try-Catch with Rethrow
```typescript
// ❌ WRONG
try {
  await operation();
} catch (err) {
  logger.error('Operation failed', { error: String(err) });
  throw err;
}

// ✅ CORRECT
try {
  await operation();
} catch (err) {
  logErrorWithContext(logger, 'Operation failed', err);
  throw err;
}

// ✅ OR SHORTER
try {
  await operation();
} catch (err) {
  logAndRethrow(logger, 'Operation failed', err);
}
```

---

## Error Code Reference

### Naming Format
```
SERVICE_OPERATION_###
```

### Common Codes
| Code | Service | Meaning |
|------|---------|---------|
| `CREDIT_001` | Credit | Failed to record usage |
| `CREDIT_002` | Credit | Failed to record failed usage |
| `DRIVE_FOLDER_001` | Drive | Failed to ensure folder |
| `DRIVE_UPLOAD_001` | Drive | Failed to upload file |
| `DRIVE_DELETE_001` | Drive | Failed to delete folder |
| `SESSION_001` | Session | Failed to create session |
| `SESSION_002` | Session | Failed to get session |
| `GEN_001` | Generation | Failed to generate poster |
| `DISPATCH_001` | Dispatch | Failed to send media |
| `EVOLUTION_001` | Evolution | Failed to call API |
| `AI_VALIDATION_001` | AI | Failed to validate image |
| `DB_QUERY_001` | Database | Query execution failed |

---

## Common Scenarios

### Database Operation
```typescript
try {
  const result = await prisma.user.create({ data });
} catch (err) {
  logErrorWithCode(logger, 'Failed to create user', err, 'DB_USER_001', { email });
  throw err;
}
```

### External API Call
```typescript
try {
  const result = await openai.createImage({ prompt });
} catch (err) {
  logErrorWithCode(logger, 'OpenAI failed', err, 'AI_IMAGE_001', { model: 'dall-e-3' });
  throw err;
}
```

### Google Drive Operation
```typescript
try {
  const response = await drive.files.create({ requestBody });
} catch (err) {
  logErrorWithCode(logger, 'Failed to create Drive folder', err, 'DRIVE_001', { 
    clientId, 
    folderName 
  });
  throw err;
}
```

### Retry Loop
```typescript
for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
  try {
    return await operation();
  } catch (err) {
    logErrorWithOperation(logger, 'Operation failed', err, {
      operation: 'imageGeneration',
      attempt,
      maxAttempts: MAX_RETRIES,
      context: { clientId }
    });
    if (attempt === MAX_RETRIES) throw err;
  }
}
```

### Silent Error (Non-Critical)
```typescript
try {
  await cleanupOperation();
} catch (err) {
  logErrorWithContext(logger, 'Cleanup failed (non-critical)', err, { clientId });
  // Don't throw - continue
}
```

---

## Logged Output Examples

### With logErrorWithContext()
```json
{
  "level": "error",
  "msg": "Operation failed",
  "error": {
    "name": "Error",
    "message": "Connection refused",
    "stack": "Error: Connection refused\n    at ...",
    "code": null,
    "cause": null
  },
  "context": {
    "clientId": "123"
  }
}
```

### With logErrorWithCode()
```json
{
  "level": "error",
  "msg": "Failed to create user",
  "errorCode": "DB_USER_001",
  "error": {
    "name": "PrismaClientValidationError",
    "message": "Invalid email format",
    "stack": "...",
    "code": "P2016"
  },
  "context": {
    "email": "invalid"
  }
}
```

### With logErrorWithOperation()
```json
{
  "level": "error",
  "msg": "Image generation failed",
  "operation": "imageGeneration",
  "attempt": 2,
  "maxAttempts": 3,
  "error": {
    "name": "RateLimitError",
    "message": "Too many requests",
    "stack": "...",
    "code": "429"
  },
  "context": {
    "clientId": "123"
  }
}
```

---

## Checklist for Each File

- [ ] Add import statement
- [ ] Find all `logger.error()` calls
- [ ] Replace `error: String(err)` patterns
- [ ] Replace `err: String(err)` patterns
- [ ] Assign error codes
- [ ] Add context data
- [ ] Build: `npm run build`
- [ ] Test: `npm run test`

---

## Development Tips

### Enable Stack Traces
```bash
NODE_ENV=development npm run dev
```

### View Error Logs
Look for JSON lines with `"level": "error"` containing:
```json
{
  "error": {
    "stack": "..." // Only in development
  }
}
```

### Verify No String Conversion
```bash
grep -r "String(err)" src/services/ | grep logger
# Should return: No matches
```

### Check Error Codes Used
```bash
grep -r "errorCode:" src/services/ --include="*.ts"
```

---

## Common Mistakes to Avoid

❌ **Don't**: Pass raw error object without context
```typescript
logger.error('Failed', error);
```

✅ **Do**: Use error-logger utility
```typescript
logErrorWithContext(logger, 'Failed', error);
```

---

❌ **Don't**: Convert error to string
```typescript
logger.error('Failed', { error: String(err) });
```

✅ **Do**: Pass error object
```typescript
logErrorWithContext(logger, 'Failed', err);
```

---

❌ **Don't**: Lose error context in retries
```typescript
for (let i = 0; i < 3; i++) {
  catch (err) {
    logger.error('Failed', { error: String(err) });
  }
}
```

✅ **Do**: Track attempt number
```typescript
for (let attempt = 1; attempt <= 3; attempt++) {
  catch (err) {
    logErrorWithOperation(logger, 'Failed', err, {
      operation: 'op',
      attempt,
      maxAttempts: 3
    });
  }
}
```

---

## Questions?

1. **Which function should I use?**
   - Basic: `logErrorWithContext()`
   - Categorized: `logErrorWithCode()`
   - Retries: `logErrorWithOperation()`

2. **How do I assign error codes?**
   - Format: `SERVICE_OPERATION_###`
   - Examples: `DB_USER_001`, `DRIVE_UPLOAD_001`

3. **What context should I include?**
   - Always: clientId, jobId, userId, etc.
   - Operation-specific: fileName, folderId, etc.
   - Retry scenarios: attempt number

4. **Should I still throw errors?**
   - Yes, use `logErrorWithContext()` then `throw err`
   - Or use `logAndRethrow()` for convenience

5. **Are stack traces shown in production?**
   - No, for security (omitted when NODE_ENV != 'development')
   - Error name, message, and code still included

---

**Issue #26**: Error Logging  
**Status**: Ready for Implementation  
**Updated**: 2026-07-29
