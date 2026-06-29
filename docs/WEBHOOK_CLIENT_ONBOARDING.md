# Client Onboarding Webhook — Integration Guide

When a lead subscribes on the landing page, send a POST request to this endpoint
to create the client in Poster Studio.

---

## Endpoint

```
POST https://app.evokz.in/api/webhooks/leads
```

## Headers

| Header          | Value                                                                 |
|-----------------|-----------------------------------------------------------------------|
| `Content-Type`  | `application/json`                                                    |
| `Authorization` | `Bearer bc48499c9777b6fdf678e4c8d44f70da8bc5f284c740295f5fdc7495135fe875` |

> The token can alternatively be sent as header `X-Webhook-Secret: <token>`
> instead of `Authorization`.
>
> **Keep this token secret — server-to-server only. Never expose it in
> browser/client-side code.**

## Request Body (JSON)

| Field        | Type           | Required | Notes                                                        |
|--------------|----------------|----------|--------------------------------------------------------------|
| `lead_id`    | string (≤50)   | ✅       | Your unique lead identifier. Used for idempotency.           |
| `name`       | string (≤255)  | ✅       | Client / business name.                                      |
| `email`      | string (≤255)  | ✅       | Must be a valid email address.                               |
| `mobile`     | string (≤20)   | ✅       | WhatsApp number. **Include the country code** (e.g. `+919876543210`). |
| `plan`       | string (≤100)  | ✅       | Subscribed plan name.                                        |
| `created_at` | string/number  | optional | ISO timestamp; accepted but informational.                   |

## Example Request

```bash
curl -X POST https://app.evokz.in/api/webhooks/leads \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer bc48499c9777b6fdf678e4c8d44f70da8bc5f284c740295f5fdc7495135fe875" \
  -d '{
    "lead_id": "LD-10293",
    "name": "Acme Corp",
    "email": "owner@acme.com",
    "mobile": "+919876543210",
    "plan": "Pro",
    "created_at": "2026-06-27T10:00:00Z"
  }'
```

### Node.js (fetch)

```js
await fetch("https://app.evokz.in/api/webhooks/leads", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: "Bearer bc48499c9777b6fdf678e4c8d44f70da8bc5f284c740295f5fdc7495135fe875",
  },
  body: JSON.stringify({
    lead_id: "LD-10293",
    name: "Acme Corp",
    email: "owner@acme.com",
    mobile: "+919876543210",
    plan: "Pro",
    created_at: new Date().toISOString(),
  }),
});
```

## Responses

| Status              | Meaning                                                        | Body                                          |
|---------------------|----------------------------------------------------------------|-----------------------------------------------|
| `201 Created`       | New client created                                             | `{ "created": true, "client": { … } }`        |
| `200 OK`            | Lead already onboarded (same `lead_id`) — no duplicate created | `{ "created": false, "client": { … } }`       |
| `400 Bad Request`   | Validation failed                                              | `{ "error": "email: Required; …" }`           |
| `401 Unauthorized`  | Missing / invalid token                                        | —                                             |
| `429 Too Many Requests` | Rate limit exceeded (60 requests / minute)                 | —                                             |

## Behavior Notes

- **Idempotent — safe to retry.** Sending the same `lead_id` again returns the
  existing client with `created:false` (no duplicates). Retry-on-failure is safe.
- **Phone formatting:** spaces, dashes, and parentheses are stripped automatically
  (`+91 98765 43210` → `+919876543210`), but you **must include the country code** —
  WhatsApp delivery requires it.
- Recommended client handling: treat any `2xx` as success; retry `5xx` / network
  errors with exponential backoff. Do **not** retry `400` (fix the payload instead).

---

_Document generated for the landing-page integration. Endpoint host `app.evokz.in`
must route `/api/*` to the Poster Studio backend. If the bearer token is rotated,
update both this document and the landing-page configuration._
