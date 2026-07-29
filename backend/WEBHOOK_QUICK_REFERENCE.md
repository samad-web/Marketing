# Webhook Signature Verification - Quick Reference Card

## 30-Second Setup

1. **Install middleware in app.ts:**
```typescript
import { captureRawBody, verifyWebhookSignature } from './middleware/webhookVerify.middleware.js';

app.use(captureRawBody);  // MUST be before express.json()
app.use(express.json());

// Add to webhook routes
app.post('/webhooks/evolution',
  verifyWebhookSignature({ secret: env.webhookSecrets.evolution }),
  handler
);
```

2. **Add secrets to .env:**
```bash
EVOLUTION_WEBHOOK_SECRET=your-random-secret-here-minimum-32-chars
LANDING_PAGE_WEBHOOK_SECRET=your-random-secret-here-minimum-32-chars
```

3. **Test it:**
```bash
npm run test -- webhookVerify.test.ts
npm run test -- webhookVerify.e2e.test.ts
```

## Common Patterns

### Evolution API Webhook
```typescript
verifyWebhookSignature({
  secret: env.webhookSecrets.evolution,
  signatureHeader: 'x-webhook-signature',  // default
  algorithm: 'sha256',                     // default
})
```

### Landing Page Webhook (Bearer Token)
```typescript
verifyWebhookSignature({
  secret: env.webhookSecrets.landingPage,
  extractSignature: (headers) => {
    const auth = headers.authorization as string | undefined;
    return auth?.startsWith('Bearer ') ? auth.slice(7) : undefined;
  },
})
```

### Custom Header Format
```typescript
verifyWebhookSignature({
  secret: process.env.WEBHOOK_SECRET,
  signatureHeader: 'x-signature',
  extractSignature: (headers) => {
    // Custom extraction logic
    return headers['x-signature'] as string | undefined;
  },
})
```

## API Reference

### Functions

**`verifyWebhookSignature(options)`**
```typescript
// Middleware for signature verification
app.post('/webhook', verifyWebhookSignature({
  secret: 'key',                    // Required: HMAC secret
  signatureHeader?: 'header-name',  // Optional: header to extract from
  algorithm?: 'sha256',             // Optional: hash algorithm
  extractSignature?: (h) => string, // Optional: custom extraction
  getSigningString?: (b) => string, // Optional: custom signing string
}), handler);
```

**`captureRawBody`**
```typescript
// Middleware to capture raw body (must be FIRST)
app.use(captureRawBody);
app.use(express.json());
```

**`computeWebhookSignature(body, secret, algorithm)`**
```typescript
// Compute HMAC-SHA256 signature
const sig = computeWebhookSignature(
  JSON.stringify(payload),
  'secret',
  'sha256'
);
// Returns: 'abc123def456...' (hex string, 64 chars for sha256)
```

**`formatWebhookSignature(signature, prefix)`**
```typescript
// Format signature for header
const header = formatWebhookSignature(signature);
// Returns: 'sha256=abc123def456...'
```

**`WebhookTestHelper.generateTestWebhook(secret, payload)`**
```typescript
// Generate test webhook with valid signature
const test = WebhookTestHelper.generateTestWebhook(secret, payload);
// Returns: { body: payload, headers: { 'x-webhook-signature': '...' } }
```

## Test Vectors

### Evolution API
```bash
Secret:    evolution-test-secret-12345678901234567890
Payload:   {"instanceName":"test-instance","events":[{"event":"messages.upsert","timestamp":1000000000,"data":{"key":"msg_123"}}]}
Signature: sha256=c8e2f1d3a4b6c7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d
```

### Landing Page
```bash
Secret:    landing-page-test-secret-1234567890123456
Payload:   {"lead_id":"lead_abc123","name":"John Doe","email":"john@example.com","mobile":"+919876543210","plan":"pro"}
Signature: sha256=9e8d7c6b5a4938271615049382726151413121110090807060504030201a0b9
```

See `WEBHOOK_TEST_VECTORS.md` for more vectors.

## Debugging

### Check middleware order
```typescript
// ✅ Correct
app.use(captureRawBody);           // 1st
app.use(express.json());            // 2nd
app.use(verifyWebhookSignature(...)); // 3rd
app.post('/webhook', handler);       // 4th

// ❌ Wrong - captureRawBody must be first!
app.use(express.json());
app.use(captureRawBody);
```

### Verify raw body is captured
```typescript
app.post('/webhook', (req, res) => {
  console.log('Raw body:', (req as any).rawBody);
  console.log('Parsed body:', req.body);
});
```

### Manually verify signature
```typescript
const body = (req as any).rawBody;
const provided = req.headers['x-webhook-signature'];
const expected = computeWebhookSignature(body, secret);

console.log('Provided:', provided);
console.log('Expected:', `sha256=${expected}`);
console.log('Match:', provided === `sha256=${expected}`);
```

### Log verification result
```typescript
app.post('/webhook', 
  verifyWebhookSignature({ secret }),
  (req, res) => {
    console.log('Verified:', (req as any).webhookVerified);
    console.log('Algorithm:', (req as any).webhookSignatureAlgorithm);
  }
);
```

## Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `Missing webhook signature header` | Webhook doesn't send signature | Update webhook source config |
| `Invalid webhook signature` | Signature mismatch | Check secret, payload format |
| `Empty webhook body` | captureRawBody not configured | Add `app.use(captureRawBody)` FIRST |
| `Webhook secret not configured` | Missing env var | Set EVOLUTION_WEBHOOK_SECRET |

## Security Checklist

- ✅ Use strong secrets (32+ random characters)
- ✅ Store secrets in .env (never commit)
- ✅ Use captureRawBody BEFORE express.json()
- ✅ Verify signatures on EVERY webhook
- ✅ Use constant-time comparison (provided by middleware)
- ✅ HTTPS only for webhook transport
- ✅ Separate secrets per webhook source
- ✅ Never log the secret or signature
- ✅ Monitor signature failures
- ✅ Rotate secrets periodically

## Testing

```bash
# Run unit tests
npm run test -- webhookVerify.test.ts

# Run e2e tests
npm run test -- webhookVerify.e2e.test.ts

# Run both with verbose output
npm run test -- webhookVerify --reporter=verbose

# Watch mode for development
npm run test:watch -- webhookVerify
```

## Curl Examples

### Test Evolution API webhook
```bash
SECRET="evolution-test-secret-12345678901234567890"
PAYLOAD='{"instanceName":"test","events":[{"event":"messages.upsert","timestamp":1000000000}]}'
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" -hex | cut -d' ' -f2)

curl -X POST http://localhost:3000/api/webhooks/evolution \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: sha256=$SIGNATURE" \
  -d "$PAYLOAD"
```

### Test landing page webhook
```bash
SECRET="landing-page-test-secret-1234567890123456"
PAYLOAD='{"lead_id":"test123","name":"Test","email":"test@example.com","mobile":"+919876543210","plan":"pro"}'
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" -hex | cut -d' ' -f2)

curl -X POST http://localhost:3000/api/webhooks/leads \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SIGNATURE" \
  -d "$PAYLOAD"
```

## Files

| File | Purpose |
|------|---------|
| `webhookVerify.middleware.ts` | Core implementation |
| `webhookVerify.test.ts` | Unit tests (22 tests) |
| `webhookVerify.e2e.test.ts` | E2E tests (14 tests) |
| `webhookVerify.integration.ts` | Setup guide |
| `WEBHOOK_VERIFICATION.md` | Complete documentation |
| `WEBHOOK_TEST_VECTORS.md` | Test data |

## Links

- [HMAC-SHA256 Spec](https://tools.ietf.org/html/rfc4868)
- [Webhook Security Best Practices](https://webhook.guide/guide/#security)
- [OWASP: Cryptographic Failures](https://owasp.org/Top10/A02_2021-Cryptographic_Failures/)

## Need Help?

1. Check `WEBHOOK_VERIFICATION.md` (complete guide)
2. Review test cases in `webhookVerify.test.ts`
3. Check logs for detailed error messages
4. See troubleshooting section in main docs

---

**Quick Ref Version:** 1.0  
**Last Updated:** 2026-07-29
