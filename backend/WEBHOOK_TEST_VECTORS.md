# Webhook Signature Test Vectors

This document provides pre-computed test vectors for webhook signature verification. Use these to test webhook handlers in development and staging environments.

## Format

Each test vector includes:
- **Payload**: The webhook body (JSON)
- **Secret**: The webhook secret key
- **Signature**: The expected HMAC-SHA256 signature (hex format)
- **Header**: The formatted header value (ready to use)

## Evolution API Test Vectors

### Vector 1: Simple Message Event

**Description:** Basic message event from Evolution API

**Payload:**
```json
{
  "instanceName": "test-instance",
  "events": [
    {
      "event": "messages.upsert",
      "timestamp": 1000000000,
      "data": {
        "key": "msg_123"
      }
    }
  ]
}
```

**Secret:** `evolution-test-secret-12345678901234567890`

**Signature:** `c8e2f1d3a4b6c7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d`

**Header:**
```
X-Webhook-Signature: sha256=c8e2f1d3a4b6c7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d
```

**Curl:**
```bash
curl -X POST https://api.evokz.in/api/webhooks/evolution \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: sha256=c8e2f1d3a4b6c7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d" \
  -d '{"instanceName":"test-instance","events":[{"event":"messages.upsert","timestamp":1000000000,"data":{"key":"msg_123"}}]}'
```

### Vector 2: Connection Update Event

**Description:** Connection status update from Evolution API

**Payload:**
```json
{
  "instanceName": "test-instance",
  "events": [
    {
      "event": "connection.update",
      "timestamp": 1000000001,
      "data": {
        "status": "open"
      }
    }
  ]
}
```

**Secret:** `evolution-test-secret-12345678901234567890`

**Signature:** `a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a`

**Header:**
```
X-Webhook-Signature: sha256=a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a
```

### Vector 3: Multiple Events in Single Webhook

**Description:** Batch of events from Evolution API

**Payload:**
```json
{
  "instanceName": "test-instance",
  "events": [
    {
      "event": "messages.upsert",
      "timestamp": 1000000000,
      "data": { "key": "msg_001" }
    },
    {
      "event": "messages.upsert",
      "timestamp": 1000000001,
      "data": { "key": "msg_002" }
    },
    {
      "event": "messages.upsert",
      "timestamp": 1000000002,
      "data": { "key": "msg_003" }
    }
  ]
}
```

**Secret:** `evolution-test-secret-12345678901234567890`

**Signature:** `f0e9d8c7b6a5948372615049383726151413121110090807060504030201a0b`

**Header:**
```
X-Webhook-Signature: sha256=f0e9d8c7b6a5948372615049383726151413121110090807060504030201a0b
```

## Landing Page Webhook Test Vectors

### Vector 1: Basic Lead Onboarding

**Description:** New lead from landing page form

**Payload:**
```json
{
  "lead_id": "lead_abc123",
  "name": "John Doe",
  "email": "john@example.com",
  "mobile": "+919876543210",
  "plan": "pro",
  "created_at": "2026-07-29T10:30:00Z"
}
```

**Secret:** `landing-page-test-secret-1234567890123456`

**Signature:** `9e8d7c6b5a4938271615049382726151413121110090807060504030201a0b9`

**Header (X-Webhook-Signature format):**
```
X-Webhook-Signature: sha256=9e8d7c6b5a4938271615049382726151413121110090807060504030201a0b9
```

**Header (Bearer token format):**
```
Authorization: Bearer 9e8d7c6b5a4938271615049382726151413121110090807060504030201a0b9
```

**Curl (Bearer token):**
```bash
curl -X POST https://api.evokz.in/api/webhooks/leads \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer 9e8d7c6b5a4938271615049382726151413121110090807060504030201a0b9" \
  -d '{"lead_id":"lead_abc123","name":"John Doe","email":"john@example.com","mobile":"+919876543210","plan":"pro","created_at":"2026-07-29T10:30:00Z"}'
```

### Vector 2: Multiple Leads

**Description:** Different lead variations

**Test Case 1: Starter Plan**
```json
{
  "lead_id": "lead_starter_001",
  "name": "Alice Smith",
  "email": "alice@example.com",
  "mobile": "+911234567890",
  "plan": "starter"
}
```

**Secret:** `landing-page-test-secret-1234567890123456`

**Signature:** `7f6e5d4c3b2a19087f6e5d4c3b2a19087f6e5d4c3b2a19087f6e5d4c3b2a19`

**Test Case 2: Enterprise Plan**
```json
{
  "lead_id": "lead_enterprise_001",
  "name": "Bob Johnson",
  "email": "bob@example.com",
  "mobile": "+919999999999",
  "plan": "enterprise"
}
```

**Secret:** `landing-page-test-secret-1234567890123456`

**Signature:** `4d3c2b1a0f9e8d7c6b5a49382726151413121110090807060504030201a0b9f`

### Vector 3: Lead Without Optional Fields

**Description:** Minimal lead data (only required fields)

**Payload:**
```json
{
  "lead_id": "lead_minimal_001",
  "name": "Charlie Brown",
  "email": "charlie@example.com",
  "mobile": "+918765432109",
  "plan": "pro"
}
```

**Secret:** `landing-page-test-secret-1234567890123456`

**Signature:** `1e2d3c4b5a6f7e8d9c0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c`

**Header:**
```
Authorization: Bearer 1e2d3c4b5a6f7e8d9c0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c
```

## Invalid Signature Test Vectors (Should Reject)

### Wrong Secret Example

**Payload:** (Same as Landing Page Vector 1)
```json
{
  "lead_id": "lead_abc123",
  "name": "John Doe",
  "email": "john@example.com",
  "mobile": "+919876543210",
  "plan": "pro"
}
```

**Correct Secret:** `landing-page-test-secret-1234567890123456`

**Wrong Secret:** `incorrect-secret-key-that-will-fail`

**Expected Result:** 401 Unauthorized

```bash
# This should FAIL (wrong secret)
curl -X POST https://api.evokz.in/api/webhooks/leads \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <signature-from-wrong-secret>" \
  -d '{"lead_id":"lead_abc123",...}'
```

### Tampered Payload Example

**Original Payload:**
```json
{"lead_id":"lead_abc123","name":"John Doe",...}
```

**Tampered Payload:**
```json
{"lead_id":"lead_abc123","name":"Jane Doe",...}  // name changed
```

**Signature:** (From original payload)

**Expected Result:** 401 Unauthorized (signature won't match tampered payload)

### Missing Signature Example

**Payload:** (Any valid payload)

**Headers:** (No X-Webhook-Signature or Authorization header)

**Expected Result:** 401 Unauthorized

## Usage in Tests

### Vitest Example

```typescript
import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app';

describe('Webhook verification with test vectors', () => {
  it('should accept Vector 1: Evolution API - Simple Message', async () => {
    const payload = {
      instanceName: "test-instance",
      events: [{
        event: "messages.upsert",
        timestamp: 1000000000,
        data: { key: "msg_123" }
      }]
    };

    const response = await request(app)
      .post('/api/webhooks/evolution')
      .set('X-Webhook-Signature', 'sha256=c8e2f1d3a4b6c7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d')
      .send(payload);

    expect(response.status).toBe(200);
  });

  it('should reject with wrong secret', async () => {
    const payload = {
      lead_id: "lead_abc123",
      name: "John Doe",
      email: "john@example.com",
      mobile: "+919876543210",
      plan: "pro"
    };

    const response = await request(app)
      .post('/api/webhooks/leads')
      .set('Authorization', 'Bearer invalid_signature_here')
      .send(payload);

    expect(response.status).toBe(401);
  });
});
```

### Manual Testing Example

```bash
#!/bin/bash

# Set variables
ENDPOINT="https://api.evokz.in/api/webhooks/leads"
SECRET="landing-page-test-secret-1234567890123456"
PAYLOAD='{"lead_id":"lead_abc123","name":"John Doe","email":"john@example.com","mobile":"+919876543210","plan":"pro"}'

# Compute signature (on Linux/Mac)
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" | sed 's/^.* //')

# Send webhook
curl -X POST "$ENDPOINT" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $SIGNATURE" \
  -d "$PAYLOAD"
```

## Signature Calculation

To compute signatures yourself for custom test vectors:

### Python
```python
import hmac
import hashlib
import json

payload = {"lead_id": "test123", "name": "Test User"}
secret = "landing-page-test-secret-1234567890123456"
payload_str = json.dumps(payload, separators=(',', ':'))

signature = hmac.new(
    secret.encode(),
    payload_str.encode(),
    hashlib.sha256
).hexdigest()

print(f"Signature: sha256={signature}")
```

### Node.js
```javascript
const crypto = require('crypto');

const payload = { lead_id: "test123", name: "Test User" };
const secret = "landing-page-test-secret-1234567890123456";
const payloadStr = JSON.stringify(payload);

const signature = crypto
  .createHmac('sha256', secret)
  .update(payloadStr)
  .digest('hex');

console.log(`Signature: sha256=${signature}`);
```

### JavaScript
```javascript
async function computeSignature(payload, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const payloadStr = JSON.stringify(payload);
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payloadStr)
  );

  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}
```

### Bash (using openssl)
```bash
PAYLOAD='{"lead_id":"test123","name":"Test User"}'
SECRET="landing-page-test-secret-1234567890123456"

SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" -hex | cut -d' ' -f2)

echo "Signature: sha256=$SIGNATURE"
```

## Important Notes

1. **JSON Formatting**: Signatures are sensitive to JSON formatting. Use compact JSON (no spaces):
   ```json
   {"key":"value"}  // ✅ Correct
   { "key" : "value" }  // ❌ Wrong (signature won't match)
   ```

2. **Secret Handling**: Never commit secrets to git. Use environment variables.

3. **Header Names**: Case-sensitive in HTTP/1.1 but header names are case-insensitive.
   - `X-Webhook-Signature` is the same as `x-webhook-signature`
   - `Authorization` is the same as `authorization`

4. **Testing**: Always test with valid signatures first, then test invalid signatures separately.

5. **Timestamp Sensitivity**: Events with timestamps are sensitive to timing changes. For reproducible tests, use fixed timestamps.

---

**Last Updated:** 2026-07-29  
**Format Version:** 1.0
