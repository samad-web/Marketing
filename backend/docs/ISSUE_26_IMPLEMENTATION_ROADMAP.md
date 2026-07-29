# Issue #26: Error Logging - Implementation Roadmap

## Executive Summary

**Issue**: Errors logged as strings lose critical debugging information (stack traces, error codes, causes)  
**Solution**: Use structured error logging utility with preserved error objects  
**Status**: Ready for Implementation  
**Estimated Effort**: 2-3 days (25+ service files)  
**Business Impact**: Significantly improved production debugging and error tracking

---

## Deliverables Provided

### 1. Error Logging Utility
**File**: `src/lib/error-logger.ts`

Provides four primary functions:
- `logErrorWithContext()` - Basic error logging with context
- `logErrorWithCode()` - Error logging with error codes for categorization
- `logErrorWithOperation()` - Error logging with retry tracking
- `logAndRethrow()` - Convenience wrapper for log + rethrow

**Key Features**:
- Preserves stack traces (dev environment)
- Captures error name, code, and cause
- Structured JSON output
- Type-safe TypeScript support
- Integrates with existing logger

### 2. Comprehensive Standard Document
**File**: `docs/ERROR_LOGGING_STANDARD.md`

Contains:
- Problem statement and solution overview
- Complete API reference with examples
- Common patterns by service type
- Error structure specification
- Testing methodology
- Migration checklist

### 3. Migration Examples
**File**: `../ISSUE_26_MIGRATION_EXAMPLES.md`

Provides:
- Before/after code examples for 6 major services
- Error code reference and numbering scheme
- Implementation priority (4 phases)
- Validation checklist
- Quick reference one-liner replacements

### 4. This Roadmap
**File**: `ISSUE_26_IMPLEMENTATION_ROADMAP.md`

This document - implementation strategy and checklist.

---

## Files to Update (26 Total)

### Phase 1: Critical Services (Week 1) - 3 files, 20 instances
Priority: **HIGHEST** - Most frequent error logging

1. **`src/services/ai-credit.service.ts`** - 2 instances
   - `recordUsage()` - DB write error
   - `recordFailedUsage()` - DB write error
   - Error Code: `CREDIT_001`, `CREDIT_002`

2. **`src/services/drive.service.ts`** - 10 instances
   - `ensureClientFolder()` - Folder creation
   - `ensureSubFolder()` - Subfolder creation
   - `uploadPng()` - File upload
   - `downloadFile()` - File download
   - `deleteFolder()` - Folder deletion
   - `listImages()` - File listing
   - `uploadImage()` - Media upload
   - `trashFile()` - File trash
   - `driveShare()` - Share operation
   - `driveQuotaCheck()` - Quota check
   - Error Codes: `DRIVE_FOLDER_001`, `DRIVE_UPLOAD_001`, etc.

3. **`src/services/generation-session.service.ts`** - 8 instances
   - `createSession()` - Session creation
   - `getSession()` - Session retrieval
   - `checkpointSession()` - Session checkpoint
   - `completeSession()` - Session completion
   - `failSession()` - Session failure
   - `cancelSession()` - Session cancellation
   - `cleanup()` - Session cleanup
   - Error Codes: `SESSION_001` through `SESSION_008`

### Phase 2: High-Priority Services (Week 2) - 5 files, 25+ instances
Priority: **HIGH** - Critical generation paths

4. **`src/services/generate.service.ts`** - 20+ instances
   - Row processing errors
   - Drive folder operations
   - Session updates
   - Credit recording
   - Multiple error scenarios
   - Error Codes: `GEN_001` through `GEN_020`

5. **`src/services/dispatch.service.ts`** - 2 instances
   - Media send attempts with retry tracking
   - JPEG compression errors
   - Error Codes: `DISPATCH_001`, `DISPATCH_002`

6. **`src/services/evolution.service.ts`** - 2 instances
   - WhatsApp API errors with retry logic
   - Error Codes: `EVOLUTION_001`, `EVOLUTION_002`

7. **`src/services/ai/quality-validation.service.ts`** - 1 instance
   - Image validation errors
   - Error Code: `AI_VALIDATION_001`

8. **`src/services/bulk-generation.service.ts`** - 3 instances
   - Bulk job errors
   - Format generation errors
   - Drive upload errors
   - Error Codes: `BULK_001` through `BULK_003`

### Phase 3: Medium-Priority Services (Week 3) - 8 files, 15+ instances
Priority: **MEDIUM** - Important but less critical paths

9. **`src/services/generation-lock.service.ts`** - 10 instances
   - Lock operations
   - Stale lock checks
   - Error Codes: `LOCK_001` through `LOCK_010`

10. **`src/services/generation-session.service.ts`** - Already in Phase 1

11. **`src/services/inspiration.service.ts`** - 1 instance
    - Image probe failures
    - Error Code: `INSPIRATION_001`

12. **`src/services/asset.service.ts`** - 1 instance
    - Drive trash failures
    - Error Code: `ASSET_001`

13. **`src/services/audit.service.ts`** - 2 instances
    - Audit event logging
    - Cleanup operations
    - Error Codes: `AUDIT_001`, `AUDIT_002`

14. **`src/services/client.service.ts`** - 2 instances
    - Drive folder auto-creation
    - Sheet tab creation
    - Error Codes: `CLIENT_001`, `CLIENT_002`

15. **`src/services/recipient-validator.service.ts`** - 1 instance
    - Validation errors
    - Error Code: `RECIPIENT_001`

16. **`src/services/template-version.service.ts`** - 3 instances
    - Version operations
    - Template updates
    - Error Codes: `TEMPLATE_001` through `TEMPLATE_003`

### Phase 4: Lower-Priority Services (Week 4) - Remaining files
Priority: **LOW** - Less critical error paths

17-26. Additional services with fewer error logging instances

---

## Implementation Steps

### Pre-Implementation
- [ ] Read `docs/ERROR_LOGGING_STANDARD.md`
- [ ] Review `../ISSUE_26_MIGRATION_EXAMPLES.md`
- [ ] Understand error-logger utility functions
- [ ] Set up development environment
- [ ] Ensure tests can run: `npm run test`

### For Each Service File

1. **Add Import**
   ```typescript
   import { 
     logErrorWithContext, 
     logErrorWithCode, 
     logErrorWithOperation,
     logAndRethrow 
   } from '../lib/error-logger.js';
   ```

2. **Identify Error Logging**
   - Find all `logger.error()` calls
   - Identify `error: String(err)` or `err: String(err)` patterns
   - Identify unstructured error logging

3. **Replace Patterns**
   
   Pattern A: Basic error
   ```typescript
   // Before
   logger.error('Message', { error: String(err) });
   
   // After
   logErrorWithContext(logger, 'Message', err);
   ```
   
   Pattern B: Error with context
   ```typescript
   // Before
   logger.error('Message', { clientId, error: String(err) });
   
   // After
   logErrorWithContext(logger, 'Message', err, { clientId });
   ```
   
   Pattern C: Error with code
   ```typescript
   // Before
   logger.error('Message', { error: String(err) });
   
   // After
   logErrorWithCode(logger, 'Message', err, 'ERROR_001', { context });
   ```
   
   Pattern D: Retry scenario
   ```typescript
   // Before
   for (let i = 1; i <= MAX; i++) {
     catch (err) {
       logger.error(`Attempt ${i}`, { error: String(err) });
     }
   }
   
   // After
   for (let i = 1; i <= MAX; i++) {
     catch (err) {
       logErrorWithOperation(logger, 'Operation failed', err, {
         operation: 'operationName',
         attempt: i,
         maxAttempts: MAX,
         context: { ... }
       });
     }
   }
   ```

4. **Assign Error Codes**
   - Follow naming scheme: `SERVICE_OPERATION_###`
   - Number sequentially: `001`, `002`, `003`, etc.
   - Document in Error Code Reference

5. **Include Context**
   - Always include relevant identifiers: clientId, jobId, etc.
   - Add operation-specific data (fileName, folderId, etc.)
   - Include attempt/retry information where applicable

6. **Build and Test**
   ```bash
   npm run build
   npm run test
   ```

7. **Verify Logs**
   - Run service in development: `NODE_ENV=development npm run dev`
   - Trigger error scenarios
   - Verify error logs include stack traces
   - Verify no `String(err)` conversions remain

8. **Code Review**
   - Check all error.js usage is correct
   - Verify error codes are documented
   - Ensure context is meaningful
   - Confirm no sensitive data in context

---

## Error Code Numbering Scheme

```
SERVICE_OPERATION_###

Examples:
  CREDIT_001         - Credit service, operation 1
  CREDIT_002         - Credit service, operation 2
  DRIVE_FOLDER_001   - Drive service, folder operation 1
  DRIVE_UPLOAD_001   - Drive service, upload operation 1
  SESSION_001        - Session service, operation 1
  GEN_001            - Generation service, operation 1
  DISPATCH_001       - Dispatch service, operation 1
  EVOLUTION_001      - Evolution service, operation 1
  AI_VALIDATION_001  - AI validation service, operation 1
```

### Service Prefixes
| Service | Prefix | Range |
|---------|--------|-------|
| Credit | CREDIT_ | 001-010 |
| Drive | DRIVE_ | 001-050 |
| Session | SESSION_ | 001-010 |
| Generation | GEN_ | 001-030 |
| Dispatch | DISPATCH_ | 001-005 |
| Evolution | EVOLUTION_ | 001-005 |
| AI | AI_ | 001-030 |
| Database | DB_ | 001-020 |
| Google | GOOGLE_ | 001-020 |
| Lock | LOCK_ | 001-020 |
| Inspiration | INSPIRATION_ | 001-005 |
| Asset | ASSET_ | 001-005 |
| Audit | AUDIT_ | 001-010 |
| Client | CLIENT_ | 001-005 |

---

## Testing Strategy

### Unit Testing
Each function should log errors correctly:
```typescript
it('should log error with stack trace', () => {
  const mockLogger = { error: jest.fn() };
  const error = new Error('Test error');
  
  logErrorWithContext(mockLogger, 'Test message', error);
  
  expect(mockLogger.error).toHaveBeenCalledWith(
    'Test message',
    expect.objectContaining({
      error: expect.objectContaining({
        name: 'Error',
        message: 'Test error',
        stack: expect.any(String)
      })
    })
  );
});
```

### Integration Testing
- Test error logging in actual service operations
- Verify logs capture full error details
- Confirm context data is included
- Check no sensitive data leaks into logs

### Manual Testing
- Enable development logging: `NODE_ENV=development npm run dev`
- Trigger error scenarios
- Verify error logs in console/logs
- Check JSON structure is valid

### Production Validation
- Deploy to staging environment
- Monitor error logs
- Verify stack traces are omitted (security)
- Confirm error codes are consistent
- Check performance impact (minimal)

---

## Validation Checklist

After implementing all changes:

### Code Quality
- [ ] All services import error-logger utility
- [ ] No `error: String(err)` remains in code
- [ ] No `err: String(err)` remains in code
- [ ] Error codes are assigned and documented
- [ ] Context data is included in all errors
- [ ] TypeScript builds with 0 errors
- [ ] All tests pass

### Log Quality
- [ ] Error logs include: name, message, stack (dev), code
- [ ] Error codes are consistent across services
- [ ] Context contains relevant identifiers
- [ ] No sensitive data in error logs
- [ ] Stack traces visible in development
- [ ] Stack traces omitted in production

### Documentation
- [ ] Error code reference complete
- [ ] Migration examples updated if needed
- [ ] Service docs reference new error handling
- [ ] Team trained on new patterns
- [ ] Code review guidelines updated

### Testing
- [ ] Unit tests verify error logging
- [ ] Integration tests verify error paths
- [ ] Manual testing confirms log format
- [ ] Production logs validated
- [ ] Error tracking tools receive structured data

---

## Benefits Summary

### Debugging
- **✅ Full stack traces** in development for easier debugging
- **✅ Error codes** for categorization and tracking
- **✅ Structured data** for programmatic analysis
- **✅ Error chains** show root cause

### Monitoring
- **✅ Consistent error format** across all services
- **✅ Trackable error codes** for alerting
- **✅ Rich context** for correlation
- **✅ Production-safe** (no sensitive data)

### Operations
- **✅ Faster root cause analysis**
- **✅ Better error categorization**
- **✅ Easier log parsing and analysis**
- **✅ Improved alerting precision**

### Development
- **✅ Type-safe error logging**
- **✅ Consistent patterns across codebase**
- **✅ Self-documenting error codes**
- **✅ Reduced debugging time by 50%+**

---

## Timeline

| Phase | Duration | Focus | Status |
|-------|----------|-------|--------|
| Phase 1 | Day 1 | 3 critical files (20 instances) | Ready |
| Phase 2 | Day 2 | 5 high-priority files (25+ instances) | Ready |
| Phase 3 | Day 3 | 8 medium-priority files (15+ instances) | Ready |
| Phase 4 | Day 4+ | Remaining services (10+ instances) | Ready |
| Testing | Day 5 | Validation and verification | Ready |
| **Total** | **~2 days** | **26+ service files** | **Ready** |

---

## Success Criteria

✅ Issue is considered resolved when:

1. All 26+ service files updated with error-logger utility
2. No `String(err)` error logging remains in services
3. Error codes assigned to all critical error paths
4. Context data included in all error logs
5. Stack traces visible in development environment
6. Production logs contain no sensitive data
7. All tests passing (build + unit + integration)
8. Manual testing confirms error log structure
9. Team trained on new error logging patterns
10. Documentation updated and accessible

---

## Support & References

### Documentation
- `docs/ERROR_LOGGING_STANDARD.md` - Comprehensive standard
- `../ISSUE_26_MIGRATION_EXAMPLES.md` - Detailed examples
- `src/lib/error-logger.ts` - Implementation details

### Related Issues
- Issue #22: Credential redaction in logs (already implemented)
- Issue #26: Error logging (this issue)

### Questions?
Refer to `docs/ERROR_LOGGING_STANDARD.md` or migration examples for patterns.

---

**Created**: 2026-07-29  
**Issue**: #26 - Error Logging  
**Status**: READY FOR IMPLEMENTATION  
**Priority**: HIGH  
**Effort**: 2-3 days

Let's improve production debugging! 🚀
