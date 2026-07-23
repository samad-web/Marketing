# EVOKZ Platform — Google Sheets & Drive Integration Flow

**Document Version:** 1.0  
**Last Updated:** 2026-07-21  
**Architecture:** Backend (Node.js + TypeScript), Frontend (React), Google APIs

---

## Table of Contents

1. **Connection Architecture**
2. **Authentication Methods**
3. **Data Structures & Schemas**
4. **Complete Integration Flow**
5. **Scenario Walkthroughs**
6. **Error Handling & Edge Cases**
7. **Concurrency & Limiting**

---

---

# 1. CONNECTION ARCHITECTURE

## 1.1 How Google Sheets & Drive Are Connected

### Overview Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    EVOKZ Backend (Node.js)                  │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────────┐              ┌──────────────────┐    │
│  │  Sheet Service   │              │   Drive Service  │    │
│  │                  │              │                  │    │
│  │ • fetchRawRows   │              │ • ensureFolder   │    │
│  │ • writeSheet     │              │ • uploadPng      │    │
│  │ • fetchRows      │              │ • downloadFile   │    │
│  │ • diffRows       │              │ • makeAnyoneRead │    │
│  └────────┬─────────┘              └────────┬─────────┘    │
│           │                                  │              │
│           └──────────────┬───────────────────┘              │
│                          │                                  │
│                    ┌─────▼──────┐                           │
│                    │ Google API  │                           │
│                    │  Service    │                           │
│                    │             │                           │
│                    │ • OAuth2    │                           │
│                    │ • Service   │                           │
│                    │   Account   │                           │
│                    └─────┬──────┘                            │
│                          │                                   │
└──────────────────────────┼───────────────────────────────────┘
                           │
                ┌──────────┴──────────┐
                │                     │
        ┌───────▼──────┐      ┌──────▼─────┐
        │  Google      │      │  Google    │
        │  Sheets API  │      │  Drive API │
        │              │      │            │
        │ v4           │      │ v3         │
        └───────┬──────┘      └──────┬─────┘
                │                     │
        ┌───────▼──────┐      ┌──────▼─────┐
        │   Master     │      │  Client    │
        │  Google      │      │  Google    │
        │  Sheet       │      │  Drive     │
        │  (Shared)    │      │  Folder    │
        │              │      │  (Private) │
        └──────────────┘      └────────────┘
        
        Stores: Row data     Stores: Generated
        for generation       PNGs, templates,
                            assets
```

---

## 1.2 The Connection Point

### The Two Services Work Together At:

**1. Poster Generation Pipeline**
```
Google Sheet (Data Source)
  ↓
  ├─ Fetch rows (SheetService.fetchRawRows)
  ├─ Validate structure (sheet-validator)
  ├─ Parse row data (rowToPosterData)
  ↓
Generate Posters (GenerateService.runGeneration)
  ├─ Render/AI-generate image
  ├─ Get filename from row data
  ↓
Upload to Drive (DriveService.uploadPng)
  ├─ Create nested folder: /Generated/{year}/{month}/{set-slug}
  ├─ Store PNG with public "read" link
  ├─ Return Drive link
  ↓
Store Reference in Database (PosterSet)
  └─ driveFileId, driveViewUrl, driveContentUrl
```

**2. Setup & Configuration**
```
Client Creation
  ├─ User specifies Sheet ID
  ├─ User specifies Drive Root Folder
  ↓
First Generation
  ├─ Create client folder under Drive Root
  ├─ Create subfolders: /Generated, /Templates, /Posters
  ├─ Test read access to Sheet
  ├─ Store folder ID in database
  ↓
Ready to Generate
```

---

## 1.3 Key Architectural Principles

### 1. **Data Source vs. Storage**
- **Google Sheet** = Concept planning (the "idea")
  - Columns: headline, sub, date, time, accent colors, etc.
  - Rows: Individual poster concepts
  - Mutable by human (edited in the UI or Sheet itself)

- **Google Drive** = Artifact storage (the "render")
  - Generated PNGs (one per format per concept)
  - Public-readable via "anyone with link" share
  - Organized by date and concept slug
  - Immutable (can only delete, not modify)

### 2. **Single Source of Truth**
- Sheet is the "plan"
- Drive is the "output"
- Database tracks "state" (which concepts generated, scheduling info)

### 3. **Idempotency & Resumability**
- Each row has a stable hash (SHA-256 of cells)
- Hashes prevent duplicate generation
- If generation crashes mid-run, restarting continues from where it stopped
- Upsert by (clientId, sourceRowHash) ensures no race conditions

---

---

# 2. AUTHENTICATION METHODS

## 2.1 Two Authentication Modes

### Mode 1: Service Account (Default, Org-Wide)

**Setup:**
```
1. Google Cloud Project created
2. Service Account created
3. Private key JSON downloaded
4. Path stored in BACKEND/.env:
   GOOGLE_SERVICE_ACCOUNT_JSON_PATH=./credentials/service-account.json

5. Scopes granted:
   - https://www.googleapis.com/auth/spreadsheets (read/write sheets)
   - https://www.googleapis.com/auth/drive (read/write drive)
```

**Usage:**
```javascript
// backend/src/services/google.service.ts
function serviceAccountAuth(): Auth.GoogleAuth {
  const keyFile = env.google.serviceAccountJsonPath;
  return new google.auth.GoogleAuth({ 
    keyFile, 
    scopes: SCOPES 
  });
}
```

**Advantages:**
- No per-client consent needed
- App can read/write all clients' sheets/drive
- Single credential for all operations

**Limitations:**
- Service account has no storage quota (can't create new Google Sheets)
- Requires pre-shared files (or team/admin creates them)

---

### Mode 2: Per-Client OAuth2

**Setup:**
```
1. Google Cloud Project OAuth2 credentials created
2. Client ID, Secret, Redirect URI configured
3. Stored in BACKEND/.env:
   GOOGLE_OAUTH_CLIENT_ID=xxx.apps.googleusercontent.com
   GOOGLE_OAUTH_CLIENT_SECRET=xxx
   GOOGLE_OAUTH_REDIRECT_URI=https://api.evokz.in/api/clients/oauth/google/callback
```

**Flow:**
```
Client Settings Page
  ├─ User clicks "Connect Google Account"
  ├─ API generates consent URL:
  │  https://accounts.google.com/o/oauth2/v2/auth?
  │    client_id=xxx
  │    scope=[sheets, drive]
  │    redirect_uri=https://api.evokz.in/api/clients/oauth/...
  │    state={clientId}
  │
  ├─ User grants permission in Google Account
  ├─ Google redirects to:
  │  https://api.evokz.in/api/clients/oauth/google/callback
  │    ?code=xxxxx&state={clientId}
  │
  ├─ Backend exchanges code for refresh token:
  │  POST https://oauth2.googleapis.com/token
  │    code=xxxxx
  │    client_id/secret
  │    grant_type=authorization_code
  │
  ├─ Backend encrypts & stores refresh_token in database
  │  Client.googleOAuthRefreshToken (encrypted)
  │  Client.sheetAuthMode = 'oauth'
  │
  └─ Future requests use stored refresh token
```

**Usage:**
```javascript
// Retrieve client's own auth
function authForClient(client) {
  if (client.sheetAuthMode === 'oauth' && client.googleOAuthRefreshToken) {
    const oauth = new google.auth.OAuth2(...);
    oauth.setCredentials({ 
      refresh_token: decryptSecret(client.googleOAuthRefreshToken)
    });
    return oauth;  // Uses client's own Google account
  }
  return serviceAccountAuth();  // Falls back to service account
}
```

**Advantages:**
- Client's own Google account = their own Drive storage
- Can create new sheets/drive folders
- Fine-grained per-client access

**Limitations:**
- Requires user consent flow
- Refresh tokens can expire
- More complex credential management

---

## 2.2 Auth Selection Logic

```javascript
authForClient(client: Client) {
  IF client.sheetAuthMode === 'oauth' AND client.googleOAuthRefreshToken:
    → Use client's OAuth2 token
  ELSE:
    → Use service account (default)
}
```

**Practical Example:**
```
Scenario A: Team uses shared service account
  └─ All clients → serviceAccountAuth()
  └─ Sheets in shared Google Drive

Scenario B: Client brings their own Google account
  └─ client.sheetAuthMode = 'oauth'
  └─ client.googleOAuthRefreshToken = encrypted token
  └─ Sheets in client's own Google Drive

Scenario C: Mixed setup
  └─ Some clients use service account (team-owned)
  └─ Some clients use OAuth (client-owned)
  └─ Each flow chooses auth automatically via authForClient()
```

---

---

# 3. DATA STRUCTURES & SCHEMAS

## 3.1 Google Sheet Schema

### Required: Date Column
```
Column: "date" (aliases: "send date", "send_date", "scheduled", "scheduled_for")
Data: YYYY-MM-DD or ISO datetime
Validation: Must be parseable by Date constructor
Empty: Rows without date are skipped
```

### Content Columns (Poster Design)
```
headline*      → Main poster text (required for generation)
              Aliases: "title", "concept", "idea", "caption"
              Max: 300 chars

sub            → Supporting line
              Aliases: "subtitle", "description", "details", "body"
              Max: 500 chars

kicker         → Small label above headline
              Aliases: "tag", "label", "eyebrow"
              Max: 200 chars

cta            → Button text
              Aliases: "call to action", "button"
              Default: "Learn more"
              Max: 100 chars

badge          → Corner badge (discount/offer)
              Aliases: "discount", "offer"
              Max: 100 chars

logo           → Brand wordmark on poster
              Aliases: "brand"
              Default: "BRAND"
              Max: 50 chars
```

### Style Columns (Design)
```
accent         → Primary brand color (hex)
              Aliases: "color", "primary"
              Default: #E6197C
              Validation: /^#[0-9A-Fa-f]{6}$/

accent_light   → Secondary accent (hex)
              Aliases: "accentlight"
              Default: #FF7AB6

bg             → Background color (hex)
              Aliases: "background"
              Default: #2A0A1B

on             → Text/foreground color (hex)
              Aliases: "text_color", "ink"
              Default: #ffffff
```

### Scheduling Columns
```
date           → Send date
              Format: YYYY-MM-DD or ISO datetime
              Required (rows without date skipped)

time           → Time of day (24h format)
              Aliases: "send time", "send_time"
              Default: 09:00
              Format: HH:MM

frequency      → Repeat interval
              Aliases: "repeat"
              Options: once, daily, weekly, monthly, yearly
              Default: once

caption        → WhatsApp message text
              Aliases: "message", "text"
              Max: 1000 chars (WhatsApp limit)
```

### Special Columns
```
recipient_group → Which WhatsApp group to send to
                Aliases: "recipient group", "recipients", "group"

variables      → JSON object with extra variables
                Format: {"key": "value", "count": 5}
                Parsed per-row, fallback to {}

formats        → Comma-separated format IDs to render
                Format: "instagram-post,linkedin-post,facebook"
                Default: uses backend defaults
```

### Extra Columns
```
Any column not in the above lists is stored as "extra" in the database
but not used for generation. Useful for team notes, external IDs, etc.
```

---

## 3.2 Database Schema

### Client Table (Relevant Fields)
```typescript
type Client {
  id: string
  name: string
  slug: string
  phone?: string              // WhatsApp destination
  timezone: string            // e.g., "Asia/Kolkata"
  
  // Sheet Configuration
  sheetId?: string            // Google Sheet ID (shared or user's)
  sheetRange: string          // e.g., "'ClientTab'!A1:Z1000"
  sheetAuthMode: 'service_account' | 'oauth'
  googleOAuthRefreshToken?: string  // Encrypted
  
  // Drive Configuration
  driveFolderId?: string      // Client's root folder in Drive
  
  // Other integrations
  evolutionUrl?: string       // WhatsApp API
  evolutionInstance?: string  // WhatsApp instance name
  waFormatId?: string         // Which format to send via WhatsApp
  
  createdAt: DateTime
  updatedAt: DateTime
  archived: boolean
}
```

### PosterSet Table (Result of Generation)
```typescript
type PosterSet {
  id: string
  clientId: string
  templateId: string
  templateVersionId: string
  
  // Sheet Connection
  sourceRowHash: string       // Stable hash of the row that generated this
  
  // Scheduling
  caption?: string            // WhatsApp message
  recipientGroup?: string     // Target group
  scheduledFor?: DateTime     // When to send (if scheduled)
  nextFireAt?: DateTime       // Next occurrence (for recurring)
  frequency: Frequency        // once | daily | weekly | monthly | yearly
  
  // Status
  status: 'pending' | 'partial' | 'failed' | 'sent'
  
  // JSON Storage
  dataJson: Record<string, string>  // Full row data from sheet
  
  // Relationships
  posters: Poster[]           // One per format
  
  createdAt: DateTime
  updatedAt: DateTime
}
```

### Poster Table (Per Format)
```typescript
type Poster {
  id: string
  setId: string
  formatId: string
  
  // Cache Locations
  cacheFileId?: string        // Local cache file
  cacheUrl?: string          // CDN URL
  
  // Drive Locations
  driveFileId?: string        // Google Drive file ID
  driveViewUrl?: string       // View link (https://drive.google.com/file/d/{id}/view)
  driveContentUrl?: string    // Download link (https://drive.google.com/uc?id={id}&export=download)
  
  // Status
  status: 'pending' | 'sent' | 'failed'
  
  createdAt: DateTime
  updatedAt: DateTime
}
```

### SyncLog Table (Sheet Sync History)
```typescript
type SyncLog {
  id: string
  clientId: string
  
  // Results
  added: number              // New rows found
  updated: number            // Existing rows changed (not yet implemented)
  skipped: number            // Rows not changed
  
  // Status
  status: 'ok' | 'nochange' | 'error'
  error?: string
  
  durationMs: number         // How long the sync took
  
  createdAt: DateTime
}
```

---

---

# 4. COMPLETE INTEGRATION FLOW

## 4.1 Flow 1: Initial Client Setup & Configuration

```
┌─────────────────────────────────────────────────────────────┐
│              CLIENT SETUP: Connect Sheets & Drive            │
└─────────────────────────────────────────────────────────────┘

STEP 1: User creates client in Admin Dashboard
  ├─ Inputs:
  │  ├─ Name: "Sirah Digital" 
  │  ├─ Slug: "sirah-digital"
  │  ├─ Phone: "+919876543210"
  │  ├─ Timezone: "Asia/Kolkata"
  │
  └─ POST /api/clients
     Request:
     {
       "name": "Sirah Digital",
       "slug": "sirah-digital",
       "phone": "+919876543210",
       "timezone": "Asia/Kolkata",
       "sheetId": "1PpjWaBpxIqSFCP9P3qnH4...",     // Shared master sheet
       "sheetAuthMode": "service_account"
     }

STEP 2: Backend creates client record
  ├─ Execute: clientRepo.create({...})
  ├─ Store in database
  ├─ Return client ID
  │
  └─ Client {
       id: "cl_abc123",
       name: "Sirah Digital",
       sheetId: "1PpjWaBpxIqSFCP9P3qnH4...",
       sheetAuthMode: "service_account",
       driveFolderId: null  // Not yet created
     }

STEP 3: User goes to Settings → Brand Kit
  ├─ Can now add colors, logos, fonts
  ├─ These are used as defaults when columns missing in sheet
  │
  └─ Updates: client.brandColors, client.brandFonts

STEP 4: User tests Sheet connection (Button: "Test Sheet")
  ├─ POST /api/clients/{id}/test-sheet
  │
  ├─ Backend:
  │  ├─ Retrieve client
  │  ├─ Get effective sheet:
  │  │  if client.sheetId → use it
  │  │  else → use env.google.sheetId (global default)
  │  │
  │  ├─ Call SheetService.fetchRows(client)
  │  │  ├─ authForClient(client) → choose auth
  │  │  ├─ google.sheets({version: 'v4', auth})
  │  │  ├─ Get: /spreadsheets/{sheetId}/values/{range}
  │  │  ├─ Parse: header row + data rows
  │  │  └─ Filter: only rows with date column populated
  │  │
  │  └─ Return: { ok: true, rows: 42 }
  │
  ├─ Frontend displays: "✓ Connected. 42 concepts found."
  │
  └─ If error (403, 404, timeout):
     └─ Show error: "Sheet not accessible. Check ID and permissions."

STEP 5: User tests Drive connection (Button: "Test Drive")
  ├─ POST /api/clients/{id}/test-drive
  │
  ├─ Backend:
  │  ├─ Retrieve client
  │  ├─ Call DriveService.ensureClientFolder(client)
  │  │  ├─ if client.driveFolderId → return it (skip creation)
  │  │  │
  │  │  else:
  │  │  │  ├─ Create folder under root:
  │  │  │  │  POST /files
  │  │  │  │  {
  │  │  │  │    "name": "Sirah Digital",
  │  │  │  │    "mimeType": "application/vnd.google-apps.folder",
  │  │  │  │    "parents": [env.google.driveRootFolderId]
  │  │  │  │  }
  │  │  │  │
  │  │  │  ├─ Create standard subfolders:
  │  │  │  │  └─ /Generated
  │  │  │  │  └─ /Templates
  │  │  │  │  └─ /Posters
  │  │  │  │
  │  │  │  └─ Store: client.driveFolderId = new_folder_id
  │  │  │
  │  │  └─ Return: { ok: true, folderId: "1a2b3c4d5e" }
  │
  └─ If error (403, quota exceeded):
     └─ Show error: "Drive access denied. Check service account permissions."

STEP 6: Optional - User connects their own Google Account
  ├─ Button: "Connect my Google Account" → starts OAuth flow
  │
  ├─ GET /api/clients/{id}/oauth/start
  │  ├─ Generate consent URL with state={clientId}
  │  ├─ Return: {
  │       url: "https://accounts.google.com/o/oauth2/v2/auth?..."
  │     }
  │
  ├─ Frontend opens URL in browser
  │  └─ User sees Google consent screen
  │  └─ Grants access to Sheets & Drive
  │
  ├─ Google redirects to:
  │  GET /api/clients/oauth/google/callback?code=xxx&state={clientId}
  │
  ├─ Backend exchanges code for token:
  │  ├─ oauthClient().getToken(code)
  │  ├─ Extract: tokens.refresh_token
  │  ├─ Encrypt and store:
  │  │  client.googleOAuthRefreshToken = encryptSecret(token)
  │  │  client.sheetAuthMode = 'oauth'
  │  │
  │  └─ Future calls will use this token instead of service account
  │
  └─ Frontend receives: { ok: true }

STEP 7: Ready to Generate
  ├─ Client now has:
  │  ├─ sheetId (configured)
  │  ├─ sheetAuthMode (service_account or oauth)
  │  ├─ driveFolderId (auto-created)
  │  └─ All settings saved in database
  │
  └─ User can now:
     ├─ View concepts in Sheet page
     ├─ Generate posters (Generate page)
     ├─ Schedule sends
     └─ Manage templates
```

---

## 4.2 Flow 2: Poster Generation (Template-Based)

```
┌─────────────────────────────────────────────────────────────┐
│      POSTER GENERATION: Sheet → Render → Drive Upload       │
└─────────────────────────────────────────────────────────────┘

SETUP:
  ├─ User is in Generate page
  ├─ Selects: Template, Formats (Instagram, LinkedIn, etc.)
  ├─ Selects: Optional caption override
  ├─ Clicks: "Generate posters" button

STEP 1: Frontend submits generation job
  ├─ POST /api/generate
  │
  ├─ Payload:
  │  {
  │    "clientId": "cl_abc123",
  │    "templateId": "tmpl_xyz",
  │    "formatIds": ["fmt_ig_post", "fmt_li_post"],
  │    "caption": "Special offer — 40% off!",  // optional override
  │    "frequency": "once",
  │    "mode": "template"  // or "ai" for OpenAI
  │  }
  │
  └─ Backend queues job to BullMQ (Redis)

STEP 2: BullMQ worker picks up job (GenerateWorker)
  ├─ Calls: GenerateService.runGeneration(input)
  │
  ├─ PHASE 1: SETUP & VALIDATION
  │  ├─ Fetch client from DB
  │  ├─ Fetch template & template version
  │  ├─ Fetch formats
  │  ├─ Validate all exist
  │  └─ Publish: { type: 'queued', rows: 0 }
  │
  ├─ PHASE 2: FETCH SHEET ROWS
  │  ├─ Call: SheetService.fetchRawRows(client)
  │  │  ├─ authForClient(client)
  │  │  │  └─ if client.sheetAuthMode === 'oauth' → use refresh token
  │  │  │  else → use serviceAccountAuth()
  │  │  │
  │  │  ├─ google.sheets({version: 'v4', auth})
  │  │  ├─ spreadsheets.values.get({
  │  │  │    spreadsheetId: client.sheetId,
  │  │  │    range: client.sheetRange  // e.g., "'ClientTab'!A1:Z1000"
  │  │  │  })
  │  │  │
  │  │  ├─ Parse response:
  │  │  │  ├─ values[0] → header row
  │  │  │  ├─ values[1..n] → data rows
  │  │  │  └─ Sanitize cells (strip =, +, -, @)
  │  │  │
  │  │  └─ Return: {
  │  │       header: ["headline", "date", "accent", ...],
  │  │       rows: [
  │  │         {
  │  │           hash: "a1b2c3d4e5f6",
  │  │           cells: {
  │  │             "headline": "Summer Sale",
  │  │             "date": "2026-07-21",
  │  │             "accent": "#E6197C",
  │  │             ...
  │  │           }
  │  │         }
  │  │       ]
  │  │     }
  │  │
  │  ├─ Validate sheet structure:
  │  │  └─ Must have: headline, date columns
  │  │  └─ Warnings: missing color columns, etc.
  │  │
  │  ├─ Filter rows to generate:
  │  │  ├─ If explicit row hashes → use only those
  │  │  │  (allows regenerating specific rows)
  │  │  │
  │  │  else → only generate NEW rows:
  │  │  │  ├─ Query DB: posterSetRepo.existingHashes(clientId)
  │  │  │  │  └─ Returns: Set of already-generated hashes
  │  │  │  │
  │  │  │  ├─ Filter: rows not in existing set
  │  │  │  │  └─ Only these will be generated
  │  │  │  │
  │  │  │  └─ This prevents duplicate generation
  │  │  │
  │  │  └─ Result: targetRows = 5 new concepts
  │  │
  │  └─ Publish: { type: 'queued', rows: 5 }
  │
  ├─ PHASE 3: ENSURE DRIVE FOLDER
  │  ├─ if client.driveFolderId exists → skip
  │  │
  │  else (first time):
  │  │  ├─ Call: DriveService.ensureClientFolder(client)
  │  │  │  ├─ google.drive({version: 'v3', auth: authForClient})
  │  │  │  │
  │  │  │  ├─ files.create({
  │  │  │  │    name: client.name,
  │  │  │  │    mimeType: "application/vnd.google-apps.folder",
  │  │  │  │    parents: [env.google.driveRootFolderId]
  │  │  │  │  })
  │  │  │  │
  │  │  │  └─ Create subfolders:
  │  │  │     └─ /Generated
  │  │  │     └─ /Templates
  │  │  │     └─ /Posters
  │  │  │
  │  │  └─ Store in DB: client.driveFolderId = new_id
  │  │
  │  └─ Used later for uploading renders
  │
  ├─ PHASE 4: FOR EACH ROW (loop)
  │  ├─ Row: { hash: "a1b2c3", cells: {...} }
  │  │
  │  ├─ Parse row data:
  │  │  ├─ rowToPosterData(cells)
  │  │  │  └─ Extract: headline, sub, colors, logo, etc.
  │  │  │  └─ Sanitize text: truncate, escape HTML
  │  │  │  └─ Validate colors: must be valid hex
  │  │  │  └─ Return: PosterRowData {
  │  │  │       slug: "summer-sale",
  │  │  │       headline: "Summer Sale",
  │  │  │       palette: ["#E6197C", "#FF7AB6", "#2A0A1B"],
  │  │  │       ...
  │  │  │     }
  │  │  │
  │  │  ├─ scheduleFromCells(cells)
  │  │  │  └─ Extract: date, time, frequency, caption
  │  │  │  └─ Parse: "2026-07-21" + "14:30" → Date object
  │  │  │  └─ Return: {
  │  │  │       scheduledFor: Date,
  │  │  │       frequency: "once",
  │  │  │       caption: "Summer Sale — 40% off!"
  │  │  │     }
  │
  │  ├─ Upsert PosterSet in DB:
  │  │  ├─ posterSetRepo.upsertByRowHash(
  │  │  │    clientId,
  │  │  │    row.hash,
  │  │  │    {
  │  │  │      templateId, templateVersionId,
  │  │  │      caption, frequency, scheduledFor,
  │  │  │      dataJson: row.cells,  // store full row
  │  │  │      status: 'pending',
  │  │  │      sourceRowHash: row.hash
  │  │  │    }
  │  │  │  )
  │  │  │
  │  │  ├─ Key: (clientId, sourceRowHash) is UNIQUE
  │  │  ├─ If exists → update status
  │  │  ├─ If new → create
  │  │  └─ This handles race conditions (thread-safe upsert)
  │  │
  │  ├─ Publish: { type: 'set-start', setSlug: "summer-sale", formats: 2 }
  │
  │  ├─ FOR EACH FORMAT (nested loop)
  │  │  ├─ Format: { id: "fmt_ig", slug: "instagram-post", width: 1080, height: 1350 }
  │  │  │
  │  │  ├─ Generate filename:
  │  │  │  └─ posterFileName("summer-sale", "2026-07-21", "instagram-post")
  │  │  │  └─ Result: "summer-sale_2026-07-21_instagram-post.png"
  │  │  │
  │  │  ├─ Render poster:
  │  │  │  ├─ Call: ImageService.renderPoster(data, {
  │  │  │  │    width: 1080,
  │  │  │  │    height: 1350,
  │  │  │  │    style: 'banner',
  │  │  │  │    safeZone: {top: 7, right: 7, bottom: 7, left: 7}
  │  │  │  │  })
  │  │  │  │
  │  │  │  ├─ Generates PNG buffer (Sharp library)
  │  │  │  └─ Result: Buffer (PNG bytes)
  │  │  │
  │  │  ├─ Store poster:
  │  │  │  ├─ Call: storeBuffer(client, format, setId, fileName, buffer, slug)
  │  │  │  │
  │  │  │  ├─ Try cache first (local):
  │  │  │  │  ├─ cache.service.ts
  │  │  │  │  ├─ Save to: /storage/cache/clients/{clientId}/{fileName}
  │  │  │  │  ├─ Return: { cacheFileId, cacheUrl }
  │  │  │  │  │
  │  │  │  │  └─ If fails:
  │  │  │  │     └─ Log error, continue to Drive
  │  │  │  │
  │  │  │  ├─ Try Drive (public):
  │  │  │  │  ├─ generatedFolderPath(client, "2026", "07", "summer-sale")
  │  │  │  │  │  └─ Ensures: /Generated/2026/07/summer-sale/ folder
  │  │  │  │  │
  │  │  │  │  ├─ DriveService.uploadPng(
  │  │  │  │  │    client,
  │  │  │  │  │    folderId,
  │  │  │  │  │    "summer-sale_2026-07-21_instagram-post.png",
  │  │  │  │  │    buffer
  │  │  │  │  │  )
  │  │  │  │  │
  │  │  │  │  ├─ Flow:
  │  │  │  │  │  ├─ drive.files.create({
  │  │  │  │  │  │    name: fileName,
  │  │  │  │  │  │    parents: [folderId],
  │  │  │  │  │  │    media: { mimeType: 'image/png', body: buffer }
  │  │  │  │  │  │  })
  │  │  │  │  │  │
  │  │  │  │  │  ├─ Make publicly readable:
  │  │  │  │  │  │  └─ permissions.create({
  │  │  │  │  │  │     fileId,
  │  │  │  │  │  │     role: 'reader',
  │  │  │  │  │  │     type: 'anyone'  ← "anyone with link" share
  │  │  │  │  │  │   })
  │  │  │  │  │  │
  │  │  │  │  │  └─ Result: {
  │  │  │  │  │     fileId: "1xyz...",
  │  │  │  │  │     webViewLink: "https://drive.google.com/file/d/1xyz/view",
  │  │  │  │  │     webContentLink: "https://drive.google.com/uc?id=1xyz&export=download"
  │  │  │  │  │   }
  │  │  │  │  │
  │  │  │  │  └─ If fails:
  │  │  │  │     └─ Log error, mark format as FAILED
  │  │  │  │
  │  │  │  └─ Create Poster record in DB:
  │  │  │     └─ posterRepo.create({
  │  │  │        setId,
  │  │  │        formatId,
  │  │  │        driveFileId: "1xyz...",
  │  │  │        driveViewUrl: "https://...",
  │  │  │        driveContentUrl: "https://...",
  │  │  │        status: 'pending'
  │  │  │      })
  │  │  │
  │  │  ├─ Publish: { type: 'poster', fileName: "summer-sale_...", ... }
  │  │  ├─ Publish: { type: 'progress', done: 1, total: 10, ... }
  │  │
  │  └─ (loop continues for other formats)
  │
  │  └─ After all formats for this row:
  │     ├─ If all succeeded → set status = 'pending' ✓
  │     ├─ If some failed → set status = 'partial' ⚠️
  │     └─ If all failed → set status = 'failed' ✗
  │
  └─ (loop continues for other rows)

STEP 5: Final status
  ├─ Publish: { type: 'done', sets: 5, posters: 10, failed: 0 }
  │
  └─ Database state:
     ├─ 5 PosterSets created (one per unique sheet row)
     ├─ 10 Posters created (2 formats × 5 sets)
     ├─ Each Poster linked to Drive file
     ├─ Each set status = 'pending'
     └─ Ready for scheduling/sending

STEP 6: Frontend receives completion
  ├─ Browser watches SSE stream: GET /api/generate/progress?clientId=xxx
  │
  ├─ Displays:
  │  ├─ Progress bar: 10/10 posters
  │  ├─ Live log: "[✓] summer-sale_instagram-post.png uploaded"
  │  ├─ Final message: "✓ Generated 5 poster sets, 10 posters total"
  │  ├─ Button: "Open Posters" → navigate to /posters
  │  └─ Auto-playback of generated images
  │
  └─ User can now:
     ├─ View all posters in gallery
     ├─ Download as ZIP
     ├─ Schedule for send
     └─ Send now via WhatsApp
```

---

## 4.3 Flow 3: Scheduling & Sending Posters

```
┌─────────────────────────────────────────────────────────────┐
│        SCHEDULING & SENDING: Sheet → Drive → WhatsApp       │
└─────────────────────────────────────────────────────────────┘

SETUP:
  ├─ User is in Posters page
  ├─ Selects a poster set
  ├─ Poster already generated and in Drive
  ├─ User has scheduling info from sheet row:
  │  ├─ Date: 2026-07-21
  │  ├─ Time: 14:30
  │  ├─ Frequency: once
  │  └─ Caption: "Summer Sale — 40% off!"

STEP 1: Poster is already scheduled (from generation)
  ├─ PosterSet.scheduledFor = 2026-07-21T14:30:00Z
  ├─ PosterSet.frequency = 'once'
  ├─ PosterSet.status = 'pending'  ← ready to send
  │
  └─ Cron scheduler (node-cron) monitors this

STEP 2: Scheduled time arrives
  ├─ node-cron triggers: "14:30 on 2026-07-21"
  │
  ├─ Query DB for pending sends:
  │  └─ SELECT * FROM PosterSet
  │     WHERE status = 'pending'
  │     AND nextFireAt <= NOW()
  │
  └─ For each: queue dispatch job to BullMQ

STEP 3: Dispatch worker processes send
  ├─ Retrieve PosterSet and its Poster records
  ├─ Get Evolution config for client:
  │  ├─ client.evolutionUrl (e.g., "https://message.sirahagents.com")
  │  ├─ client.evolutionApiKey (authentication)
  │  ├─ client.evolutionInstance (WhatsApp instance name)
  │
  ├─ For each Poster:
  │  ├─ If format not for WhatsApp → skip
  │  │  (e.g., LinkedIn-only formats don't send to WhatsApp)
  │  │
  │  ├─ Get media URL:
  │  │  ├─ Try: Poster.driveContentUrl (Drive link)
  │  │  │  └─ Evolution API fetches from this URL
  │  │  │  └─ Must be public ("anyone with link")
  │  │  │
  │  │  └─ If missing: try cache
  │  │
  │  ├─ Send via Evolution API:
  │  │  ├─ POST https://message.sirahagents.com/message/sendMedia
  │  │  │
  │  │  ├─ Payload:
  │  │  │  {
  │  │  │    "instance": client.evolutionInstance,  // "sirah-demo"
  │  │  │    "media": {
  │  │  │      "type": "image",
  │  │  │      "url": poster.driveContentUrl
  │  │  │    },
  │  │  │    "recipientNumber": client.phone,  // "+919876543210"
  │  │  │    "caption": posterSet.caption,      // "Summer Sale..."
  │  │  │    "delay": 1200  // optional: 1200ms between sends
  │  │  │  }
  │  │  │
  │  │  ├─ Response:
  │  │  │  {
  │  │  │    "id": "msg_abc123",
  │  │  │    "status": "pending",  // or "sent", "failed"
  │  │  │    "timestamp": "2026-07-21T14:30:00Z"
  │  │  │  }
  │  │  │
  │  │  └─ Store in SendLog for audit trail
  │  │
  │  ├─ Update Poster status:
  │  │  ├─ If success → status = 'sent'
  │  │  └─ If fails → status = 'failed'
  │  │
  │  └─ Publish progress event
  │
  ├─ Update PosterSet:
  │  ├─ If all posters sent:
  │  │  ├─ status = 'sent'
  │  │  ├─ nextFireAt = calculate next occurrence (for recurring)
  │  │  │  └─ if frequency = 'weekly' → add 7 days
  │  │  │  └─ if frequency = 'once' → don't reschedule
  │  │  │
  │  │  └─ log audit event
  │  │
  │  └─ If some failed:
  │     └─ status remains 'pending' (retry next cycle)
  │
  └─ For recurring schedules:
     ├─ frequency = 'daily'
     │  └─ nextFireAt = tomorrow at same time
     │
     ├─ frequency = 'weekly'
     │  └─ nextFireAt = next week at same time
     │
     ├─ frequency = 'monthly'
     │  └─ nextFireAt = same day next month
     │
     └─ Cycle repeats until user cancels

STEP 4: User can send immediately (skip schedule)
  ├─ Button: "Send now" on Poster tile
  │
  ├─ POST /api/posters/{posterId}/send-now
  │
  ├─ Backend:
  │  ├─ Bypass scheduled time check
  │  ├─ Immediately queue dispatch job
  │  ├─ Follow same Evolution API flow
  │  │
  │  └─ Toast: "Queued for dispatch"
  │
  └─ Send completes same as scheduled send

STEP 5: User views send history
  ├─ Page: Logs → Dispatch logs
  │
  ├─ Displays all sends:
  │  ├─ Timestamp (when sent)
  │  ├─ Phone number
  │  ├─ Format
  │  ├─ Attempts (1, 2, 3 if retries)
  │  ├─ Latency (how long API took)
  │  ├─ Status (sent, failed, etc.)
  │  └─ Error message (if failed)
  │
  └─ Search/filter by:
     ├─ Phone number
     ├─ Format
     ├─ Status
     └─ Date range
```

---

## 4.4 Flow 4: Sheet Edit & Sync

```
┌─────────────────────────────────────────────────────────────┐
│    EDITING SHEET IN APP: View → Edit → Save → Drive Update  │
└─────────────────────────────────────────────────────────────┘

SETUP:
  ├─ User is in Sheet page
  ├─ Sees current sheet contents fetched from Google Sheets
  ├─ Wants to add/edit/delete concepts

STEP 1: View current sheet (read-only)
  ├─ GET /api/clients/{id}/sheet/rows
  │
  ├─ Frontend sends request
  │
  ├─ Backend:
  │  ├─ Retrieve client
  │  ├─ Get effective sheet ID & range
  │  ├─ Call: SheetService.fetchRawRows(client)
  │  │  ├─ (same flow as generation Step 2)
  │  │  └─ Sanitize, parse, return header + rows
  │  │
  │  └─ Return:
  │     {
  │       "sheetId": "1PpjWaBpxIqSFCP9P3qnH4...",
  │       "sheetRange": "'Concepts'!A1:Z1000",
  │       "header": ["headline", "date", "time", "accent", ...],
  │       "rows": [
  │         {
  │           "hash": "a1b2c3...",
  │           "cells": {
  │             "headline": "Summer Sale",
  │             "date": "2026-07-21",
  │             ...
  │           }
  │         }
  │       ]
  │     }
  │
  ├─ Frontend renders as table:
  │  ├─ Column headers (editable on click)
  │  ├─ Data rows (editable on click)
  │  ├─ "Generate" button per row
  │  └─ Read-only view initially

STEP 2: User clicks "Edit sheet" button
  ├─ Frontend enters edit mode
  │
  ├─ Enables:
  │  ├─ Edit any cell
  │  ├─ Delete row button (per row)
  │  ├─ Add row button (appends empty row)
  │  ├─ Add column button (appends empty column)
  │  │
  │  └─ Changes tracked in local state (not sent yet)
  │
  └─ Grid becomes mutable

STEP 3: User makes edits
  ├─ Edit cell: "Summer Sale" → "Summer Clearance"
  ├─ Edit cell: date "2026-07-21" → "2026-07-28"
  ├─ Delete row: removes concept entirely
  ├─ Add row: appends empty row
  ├─ Add column: appends empty column
  │
  └─ All stored in frontend state (data grid)

STEP 4: User clicks "Save to Sheet" button
  ├─ PUT /api/clients/{id}/sheet/rows
  │
  ├─ Payload:
  │  {
  │    "header": ["headline", "date", "time", "accent", ...],
  │    "rows": [
  │      {
  │        "headline": "Summer Clearance",    // EDITED
  │        "date": "2026-07-28",              // EDITED
  │        "time": "14:30",
  │        ...
  │      },
  │      {
  │        "headline": "New Product Launch",  // NEW ROW (added)
  │        "date": "2026-08-01",
  │        ...
  │      }
  │      // Deleted rows removed from list
  │    ]
  │  }
  │
  ├─ Backend validates:
  │  ├─ Payload schema (header array, rows array)
  │  ├─ At least 1 header column
  │  ├─ All cells are strings
  │  │
  │  └─ Reject if invalid → 400 Bad Request
  │
  ├─ Backend writes to Google Sheet:
  │  ├─ Call: SheetService.writeSheet(client, header, rows)
  │  │
  │  ├─ Flow:
  │  │  ├─ Get effective sheet ID and range
  │  │  │
  │  │  ├─ Determine tab name from range:
  │  │  │  └─ if "'Concepts'!A1:Z1000" → use "'Concepts'!" prefix
  │  │  │
  │  │  ├─ Format data for Google Sheets:
  │  │  │  ├─ values = [header, ...rows]
  │  │  │  │  └─ Convert to 2D array of strings
  │  │  │  │
  │  │  │  └─ Sanitize: escape HTML, strip formulas
  │  │  │
  │  │  ├─ Update Sheet:
  │  │  │  └─ sheets.spreadsheets.values.update({
  │  │  │     spreadsheetId: sheetId,
  │  │  │     range: "'Concepts'!A1",
  │  │  │     valueInputOption: 'RAW',  ← prevent formula injection
  │  │  │     requestBody: { values }
  │  │  │   })
  │  │  │
  │  │  ├─ Clear old rows below new grid:
  │  │  │  └─ sheets.spreadsheets.values.clear({
  │  │  │     range: "'Concepts'!A{newRowCount+1}:Z1000"
  │  │  │   })
  │  │  │  └─ Handles deletion: if you had 10 rows, now 8,
  │  │  │     old rows 9-10 are cleared
  │  │  │
  │  │  └─ All writes wrapped in concurrentLimiter
  │  │     ├─ Max 10 concurrent Google Sheets calls
  │  │     └─ Prevents rate limiting
  │  │
  │  ├─ Return: { written: 9, header: [...], rows: [...] }
  │  │
  │  └─ Frontend:
  │     ├─ Toast: "✓ Sheet saved"
  │     ├─ Re-render table with fresh data
  │     ├─ Exit edit mode
  │     └─ Back to read-only view

STEP 5: Optional - Auto-sync sheet to find new concepts
  ├─ When user next generates, OR
  ├─ User clicks "Sync sheet" button → POST /api/clients/{id}/sync
  │
  ├─ Backend:
  │  ├─ Fetch current rows from Sheet
  │  ├─ Query DB for existing hashes
  │  ├─ Diff: find rows NOT in DB yet
  │  │  └─ { fresh: 2, skipped: 8 }
  │  │
  │  └─ Log in SyncLog table
  │     ├─ added: 2
  │     ├─ skipped: 8
  │     ├─ status: 'ok'
  │     └─ timestamp: now()
  │
  └─ Frontend displays: "2 new concepts found"
```

---

---

# 5. SCENARIO WALKTHROUGHS

## Scenario A: Happy Path — New Client, Generate, Schedule, Send

```
ACTOR: Marketing manager at "Sirah Digital"

MINUTE 0: Setup
  ├─ Admin creates client "Sirah Digital"
  │  └─ Selects shared master Google Sheet
  │  └─ Enables service account auth (default)
  │
  └─ System auto-creates Drive folder

MINUTE 5: Plan Content
  ├─ User opens Sheet page
  ├─ Sees 5 concepts from the shared master sheet
  │  ├─ "Independence Day Sale" (2026-08-15)
  │  ├─ "Back to School" (2026-09-01)
  │  ├─ "Diwali Campaign" (2026-10-29)
  │  ├─ "New Year New You" (2026-01-01)
  │  └─ "Flash Sale" (2026-07-25)
  │
  └─ All have: headline, date, time, colors, logos

MINUTE 10: Generate Posters
  ├─ User goes to Generate page
  ├─ Selects:
  │  ├─ Template: "Banner Modern"
  │  ├─ Formats: Instagram, LinkedIn, Facebook
  │  └─ Caption: "Offer ends tomorrow!"
  │
  ├─ Clicks "Generate posters"
  │
  └─ System:
     ├─ Fetches all 5 concepts from sheet
     ├─ For each concept × 3 formats:
     │  ├─ Render PNG using template
     │  ├─ Upload to Drive: /Generated/2026/08/independence-day-sale/
     │  ├─ Make public ("anyone with link")
     │  └─ Store in DB
     │
     └─ Result: 15 posters (5 concepts × 3 formats)

MINUTE 20: Schedule Sends
  ├─ User sees all 15 posters in gallery
  ├─ Selects "Independence Day Sale" set
  ├─ Notices it was auto-scheduled from sheet:
  │  ├─ Date: 2026-08-15
  │  ├─ Time: 09:00
  │  ├─ Frequency: once
  │
  └─ All 3 formats are pending send

MINUTE 21: Send Now (Early)
  ├─ User clicks "Send now" on the Instagram poster
  │
  └─ System:
     ├─ Retrieves poster from DB
     ├─ Gets Drive download link: https://drive.google.com/uc?id=1xyz&export=download
     ├─ Calls Evolution API:
     │  POST https://message.sirahagents.com/message/sendMedia
     │  {
     │    "instance": "sirah-demo",
     │    "media": { "type": "image", "url": "https://drive.google.com/uc?..." },
     │    "recipientNumber": "+919876543210",
     │    "caption": "Offer ends tomorrow!"
     │  }
     │
     ├─ Evolution queues to WhatsApp
     ├─ Logs attempt in SendLog
     │
     └─ Toast: "✓ Queued for dispatch"

MINUTE 22: Monitor Scheduling
  ├─ User goes to Schedule page
  ├─ Views content calendar
  ├─ Sees "Independence Day Sale" on 2026-08-15
  │
  └─ System auto-sends at 09:00 UTC on that date

MINUTE 23: Review Logs
  ├─ User checks Logs page
  ├─ Sees dispatch attempt from earlier:
  │  ├─ Time: 2026-07-21 14:30
  │  ├─ Phone: +919876543210
  │  ├─ Format: instagram-post
  │  ├─ Status: ✓ sent
  │  ├─ Latency: 450ms
  │
  └─ Knows message is on its way

SUMMARY: Success ✓
  ├─ 1 sheet → 5 concepts
  ├─ 5 × 3 = 15 posters generated
  ├─ 1 poster sent immediately
  ├─ 4 sets scheduled for auto-send
  └─ No manual intervention needed after setup
```

---

## Scenario B: Error Path — Sheet Not Configured

```
ACTOR: New user trying to generate without sheet setup

SETUP:
  ├─ User creates client
  └─ Forgets to set sheetId (leaves blank)

STEP 1: User tries to view sheet
  ├─ GET /api/clients/{id}/sheet/rows
  │
  └─ Backend:
     ├─ Retrieve client
     ├─ effectiveSheet(client)
     │  ├─ client.sheetId = null
     │  ├─ env.google.sheetId = also null (no global default)
     │  │
     │  └─ eff.sheetId = null
     │
     ├─ Return:
     │  {
     │    "sheetId": null,
     │    "sheetRange": null,
     │    "header": [],
     │    "rows": []
     │  }
     │
     └─ Frontend displays:
        ├─ Empty state
        ├─ Message: "Sheet not configured"
        └─ CTA: "Go to Settings to add your sheet"

STEP 2: User tries to generate
  ├─ POST /api/generate
  │
  └─ Backend:
     ├─ Call: fetchRawRows(client)
     │  └─ throw Error("Client has no sheet configured...")
     │
     ├─ Catch error
     ├─ Return: 400 Bad Request
     │
     └─ Frontend displays error toast:
        └─ "❌ Error: Client has no sheet configured. Set sheetId first."

STEP 3: User fixes it
  ├─ Goes to Settings
  ├─ Enters sheet ID (copy-paste from Google Sheets URL)
  ├─ Clicks "Test sheet"
  │
  └─ If configured correctly:
     ├─ POST /api/clients/{id}/test-sheet
     ├─ Backend fetches rows successfully
     └─ Toast: "✓ Connected. 5 concepts found."

STEP 4: Retry generation
  ├─ Now has sheet configured
  ├─ Generation succeeds
  └─ Returns: 15 posters (5 × 3 formats)

SUMMARY: Self-service fix ✓
  └─ User sees clear error messages
     └─ Can quickly find and resolve the issue
```

---

## Scenario C: Concurrent Generation Problem (Avoided)

```
ACTOR: Two users both click "Generate" at the same time
        (on same client, same sheet)

TIMING:
  ├─ User A: Click Generate at 14:30:00
  ├─ User B: Click Generate at 14:30:01 (1 second later)

TRADITIONAL APPROACH (Without Upsert):
  ├─ User A:
  │  ├─ Fetch sheet rows: headline="Summer Sale", hash=ABC123
  │  ├─ Check if exists in DB: NO
  │  ├─ Create PosterSet (ABC123)
  │  └─ Insert 3 posters (one per format)
  │
  ├─ User B (1 second later):
  │  ├─ Fetch sheet rows: headline="Summer Sale", hash=ABC123
  │  ├─ Check if exists in DB: NO  ← RACE CONDITION!
  │  ├─ Create PosterSet (ABC123) again  ← DUPLICATE!
  │  └─ Insert 3 more posters  ← 6 POSTERS FOR 1 CONCEPT!

EVOKZ APPROACH (With Atomic Upsert):
  ├─ User A & B:
  │  ├─ Fetch sheet rows (same data)
  │  ├─ Filter to new rows
  │  │  └─ Both see: { hash: ABC123, cells: {...} }
  │  │
  │  └─ Upsert with atomic transaction:
  │     
  │     User A executes:
  │     posterSetRepo.upsertByRowHash(clientId, "ABC123", {
  │       templateId, caption, etc.
  │     })
  │     ↓
  │     DB Transaction (Atomic):
  │     INSERT INTO PosterSet (clientId, sourceRowHash, ...)
  │     ON CONFLICT (clientId, sourceRowHash) DO UPDATE SET status='pending'
  │     ↓
  │     Result: 1 PosterSet inserted
  │     
  │     User B executes (nearly simultaneously):
  │     posterSetRepo.upsertByRowHash(clientId, "ABC123", {
  │       templateId, caption, etc.
  │     })
  │     ↓
  │     DB Transaction (Atomic):
  │     INSERT INTO PosterSet (clientId, sourceRowHash, ...)
  │     ON CONFLICT (clientId, sourceRowHash) DO UPDATE SET status='pending'
  │     ↓
  │     Result: Existing row is UPDATEd (not duplicated)

RESULT: Only 1 PosterSet + 3 Posters ✓
  ├─ No duplicates
  ├─ Both clients succeed
  └─ Database stays consistent

KEY: The UNIQUE constraint on (clientId, sourceRowHash)
     + UPSERT logic = thread-safe generation

SUMMARY: System prevents duplicate posters ✓
  └─ Even with concurrent requests
```

---

## Scenario D: Generation Crash & Resume

```
ACTOR: System crashes mid-generation
       (e.g., backend server restarts)

SETUP:
  ├─ Generation of 10 concepts started
  ├─ Formats: Instagram, LinkedIn, Facebook (3 per concept = 30 total)
  ├─ Progress: 18 posters completed (6 concepts done)
  │
  └─ Generator crashes (server killed)

CRASH:
  ├─ Poster 19 (7th concept, Instagram) partially written to Drive
  │ (file upload incomplete)
  │
  └─ DB state: 18 posters created, 7th concept's PosterSet exists
               but posters 19-21 don't exist

RESUME (Auto):
  ├─ BullMQ job is not marked complete (no ACK sent)
  ├─ BullMQ re-queues the job after 30 seconds
  ├─ Worker picks it up again
  │
  ├─ Re-fetch sheet rows (same data)
  ├─ Diff against DB:
  │  ├─ 6 concept hashes already exist → skip
  │  ├─ Concept 7-10 hashes don't exist → regenerate
  │  │  └─ Fresh work list: 4 concepts × 3 formats = 12 posters
  │  │
  │  └─ But concept 7's PosterSet already created
  │     ├─ Upsert finds existing row
  │     ├─ Status still 'pending'
  │     └─ Regenerate missing posters 19-21
  │
  ├─ Generate posters 19-30 (continuing where it crashed)
  │
  └─ Final state: All 30 posters exist, no duplicates, no gaps

MONITORING:
  ├─ User watching SSE stream sees:
  │  ├─ "Connection lost" (server restart)
  │  ├─ "Reconnecting..." (browser retries)
  │  ├─ Live log resumes: "Poster 19 uploading..."
  │  └─ Final: "✓ Generated 30 posters across 10 sets"
  │
  └─ Toast: Generation completed successfully

SUMMARY: Resumable generation ✓
  ├─ No data loss
  ├─ No duplicate work
  ├─ Transparent to user
  └─ Crash recovery automatic via BullMQ + idempotent upsert
```

---

---

# 6. ERROR HANDLING & EDGE CASES

## 6.1 Common Errors

### **Error 1: Sheet Not Found (404)**

```
Scenario:
  ├─ User deletes the shared Google Sheet
  └─ System tries to fetch rows

Error Flow:
  ├─ sheets.spreadsheets.values.get() → 404 Not Found
  ├─ Catch in fetchRawRows():
  │  └─ throw Error("Could not fetch sheet '1abc...': notFound...")
  │
  └─ Return to user: "Sheet not found. Verify sheet ID exists and you have access."

Fix:
  ├─ User goes to Settings
  ├─ Updates sheetId to correct sheet
  └─ Retry generation
```

---

### **Error 2: Drive Quota Exceeded**

```
Scenario:
  ├─ Service account has no storage quota
  └─ System tries to upload PNG to Drive

Error Flow:
  ├─ files.create() → 403 Quota exceeded
  ├─ Catch in DriveService.uploadPng():
  │  └─ throw Error("Drive storage quota exceeded...")
  │
  ├─ Cache as fallback (if configured):
  │  ├─ Save to /storage/cache/clients/{clientId}/
  │  └─ Poster.cacheFileId = set
  │
  └─ Return to user: 
     ├─ Partial success: "2/5 uploaded to Drive, 3 cached locally"
     └─ If cache also fails: "Error: Could not store posters. Check Drive quota."

Fix:
  ├─ Service account: Admin increases quota or uses client's OAuth
  ├─ Client: Can use their own Google Drive (OAuth mode)
  └─ Retry generation
```

---

### **Error 3: Sheet Structure Invalid (Missing Date)**

```
Scenario:
  ├─ User edits sheet and deletes "date" column
  └─ System tries to generate

Error Flow:
  ├─ fetchRawRows() returns header without "date"
  ├─ validateSheetStructure(header):
  │  ├─ Looks for: "date", "headline" columns
  │  ├─ Not found: date column
  │  └─ return { valid: false, missingRequired: ["date"] }
  │
  ├─ generateService throws:
  │  └─ "Sheet is missing required columns: date"
  │
  └─ Return to user: 
     └─ "Error: Sheet must have a 'date' column to schedule sends."

Fix:
  ├─ User goes to Sheet page
  ├─ Clicks "Edit sheet"
  ├─ Adds "date" column back
  ├─ Populates dates for concepts
  ├─ Saves
  └─ Retry generation
```

---

### **Error 4: OpenAI API Rate Limited**

```
Scenario:
  ├─ Generating with AI mode (not template)
  └─ OpenAI API returns 429 Too Many Requests

Error Flow:
  ├─ ai.generatePoster() → OpenAI 429 response
  ├─ Retry with exponential backoff:
  │  ├─ Retry 1: wait 1s, try again
  │  ├─ Retry 2: wait 2s, try again
  │  ├─ Retry 3: wait 4s, try again
  │  └─ If still fails: catch error
  │
  ├─ renderResults shows:
  │  ├─ { formatId: "fmt_ai", success: false, error: "Rate limited" }
  │
  └─ Status for that format set to "partial" or "failed"

Fix:
  ├─ Wait a few minutes
  ├─ Retry generation
  └─ Or switch to template mode (doesn't use OpenAI)
```

---

### **Error 5: Evolution API Timeout (WhatsApp Send)**

```
Scenario:
  ├─ User sends poster to WhatsApp
  └─ Evolution API takes >30 seconds or times out

Error Flow:
  ├─ dispatchService.sendMedia() → timeout after 30s
  ├─ Catch in sendMedia():
  │  ├─ Log error in SendLog
  │  ├─ SendLog.status = 'failed'
  │  ├─ SendLog.error = "Evolution API timeout"
  │  └─ Mark for retry
  │
  └─ Return to user:
     └─ "❌ Send failed. Check Evolution configuration or try again."

Retry Logic:
  ├─ System retries up to 3 times automatically
  ├─ User can manually retry from Logs page
  └─ Message eventually sent or marked as failed
```

---

## 6.2 Safety Mechanisms

### **Formula Injection Prevention**

```
Problem:
  ├─ User puts "=cmd|'/c calc'!A1" in sheet cell
  └─ Google Sheets interprets as formula (malicious)

Solution:
  ├─ SheetService.sanitizeCell(value):
  │  └─ Remove leading: =, +, -, @
  │  └─ Before saving to DB or displaying
  │
  └─ sheets.update(..., { valueInputOption: 'RAW' }):
     └─ Force Google Sheets to treat all values as text (not formulas)

Example:
  Input: "=cmd|'/c calc'!A1"
  After sanitize: "cmd|'/c calc'!A1"
  Google Sheets: Stores as plain text
```

---

### **HTML Injection Prevention (Captions)**

```
Problem:
  ├─ User puts "<img src=x onerror='alert(1)'>" in caption
  └─ Rendered unsafely on page or in Discord/Slack previews

Solution:
  ├─ generateService.sanitizeText(caption):
  │  ├─ Escape: & → &amp;
  │  ├─ Escape: < → &lt;
  │  ├─ Escape: > → &gt;
  │  ├─ Escape: " → &quot;
  │  └─ Escape: ' → &#39;
  │
  └─ Result sent to Evolution API (safe to display)

Example:
  Input: "<img src=x onerror='alert(1)'>"
  After escape: "&lt;img src=x onerror=&#39;alert(1)&#39;&gt;"
  Displayed as: Plain text (no script execution)
```

---

### **Color Validation**

```
Problem:
  ├─ User puts "purple" or "rgb(255,0,0)" instead of hex
  └─ Image rendering fails or falls back to black

Solution:
  ├─ generateService.sanitizeColor(input):
  │  ├─ Check: /^#[0-9A-Fa-f]{6}$/
  │  ├─ If valid hex: use it
  │  └─ If invalid: fallback #000000 (black) + log warning
  │
  └─ Image renders with valid color (or black fallback)

Example:
  Input: "purple"
  Validation: Fails regex check
  Fallback: "#000000"
  Image: Renders with black accent
```

---

---

# 7. CONCURRENCY & RATE LIMITING

## 7.1 Concurrent Limiter

```
Why Needed:
  ├─ Google APIs have rate limits:
  │  ├─ Sheets API: 500 calls/minute
  │  ├─ Drive API: 1000 calls/minute
  │
  └─ Without limiting, many concurrent requests → 429 errors

Implementation:
  ├─ backend/src/lib/concurrent-limiter.ts
  │  └─ PQueue library (priority queue for concurrency)
  │
  ├─ Per-resource limits:
  │  ├─ 'google-sheets': max 10 concurrent
  │  ├─ 'google-drive': max 10 concurrent
  │  ├─ 'openai': max 5 concurrent
  │  └─ 'evolution-api': max 20 concurrent

Usage:
  ├─ Before:
  │  └─ const res = await sheets.spreadsheets.values.get(...)
  │
  ├─ After:
  │  └─ const res = await concurrentLimiter.run('google-sheets', () =>
  │       sheets.spreadsheets.values.get(...)
  │     )
  │
  └─ Automatically queues if at limit, executes when slot frees

Example:
  ├─ 30 requests queued
  ├─ Only 10 can execute (limit)
  ├─ As each completes, next in queue starts
  └─ All complete, none get 429 errors
```

---

## 7.2 Request Timeout

```
Why Needed:
  ├─ Google API might be slow or unreachable
  └─ Browser spinner would hang forever

Implementation:
  ├─ google.options({ timeout: 15_000 })
  │  ├─ Set at SDK level (affects all googleapis calls)
  │  └─ 15 second timeout per request
  │
  └─ withTimeout() wrapper for special cases:
     ├─ Api.overview() calls drive.quotaUsedFraction()
     ├─ That can be slow, so:
     │  └─ withTimeout(drive.quotaUsedFraction(), 3000, null)
     │  └─ Returns null if takes >3 seconds
     │
     └─ Dashboard still loads (quota just shows "unknown")

Example:
  ├─ Start: GET /spreadsheets/{id}/values/{range}
  ├─ Google takes 20 seconds (slow or offline)
  ├─ After 15s: Timeout error
  ├─ Return: 504 Gateway Timeout
  └─ Frontend shows: "Sheet request timed out. Try again."
```

---

## 7.3 Auth Token Refresh

```
Why Needed:
  ├─ OAuth2 refresh tokens expire
  └─ System must request new access token before expired one fails

Implementation:
  ├─ oauth2client.setCredentials({ refresh_token: 'xxx' })
  │
  ├─ First API call:
  │  ├─ If no access token: exchange refresh token for new one
  │  ├─ If access token exists: use it
  │  └─ Call API with token
  │
  ├─ Response 401 (token expired):
  │  ├─ Automatically refresh (OAuth2Client does this)
  │  ├─ Retry request with new token
  │  └─ Continue
  │
  └─ Transparent to caller: getTokens() happens automatically

Example:
  ├─ 10:00 AM: Generate posters (refresh token saved from auth flow)
  ├─ 10:05 AM: Fetch sheet
  │  └─ oauth2client auto-refreshes access token
  │  └─ Sheets API call succeeds
  │
  └─ User never sees "token expired" error
```

---

---

# APPENDIX: Configuration Checklist

```
For Google Sheets + Drive Integration to work:

☐ BACKEND CONFIGURATION

  ☐ Environment Variables (.env)
    ├─ GOOGLE_SERVICE_ACCOUNT_JSON_PATH
    │  └─ Path to service account JSON key file
    │  └─ Example: ./credentials/service-account.json
    │
    ├─ GOOGLE_SHEET_ID
    │  └─ Master sheet ID (shared for all clients)
    │  └─ Get from: https://docs.google.com/spreadsheets/d/{ID}/edit
    │
    ├─ GOOGLE_SHEET_RANGE
    │  └─ Default range to fetch
    │  └─ Example: A1:Z1000
    │
    ├─ GOOGLE_DRIVE_ROOT_FOLDER_ID
    │  └─ Root folder ID where client folders are created
    │  └─ Get from: https://drive.google.com/drive/folders/{ID}
    │
    ├─ GOOGLE_OAUTH_CLIENT_ID
    │  └─ From Google Cloud Console (OAuth2 credentials)
    │
    ├─ GOOGLE_OAUTH_CLIENT_SECRET
    │  └─ From Google Cloud Console
    │
    └─ GOOGLE_OAUTH_REDIRECT_URI
       └─ Example: https://api.evokz.in/api/clients/oauth/google/callback

  ☐ Google Cloud Project Setup
    ├─ Enable APIs:
    │  ├─ Google Sheets API
    │  └─ Google Drive API
    │
    ├─ Create Service Account:
    │  ├─ Google Cloud Console → Service Accounts
    │  ├─ Create new account
    │  ├─ Create key (JSON type)
    │  ├─ Download JSON file
    │  ├─ Grant permissions:
    │  │  ├─ Editor role on master Google Sheet
    │  │  └─ Editor role on Drive root folder
    │  │
    │  └─ Share:
    │     ├─ Shared master Google Sheet with service account
    │     └─ Drive root folder with service account
    │
    ├─ Create OAuth2 Credentials:
    │  ├─ Type: OAuth2 Client ID
    │  ├─ Application type: Web application
    │  ├─ Authorized redirect URIs:
    │  │  ├─ https://api.evokz.in/api/clients/oauth/google/callback
    │  │  └─ http://localhost:3000/api/clients/oauth/google/callback (dev)
    │  │
    │  └─ Download: Store Client ID + Secret in .env
    │
    └─ Scopes Needed:
       ├─ https://www.googleapis.com/auth/spreadsheets
       └─ https://www.googleapis.com/auth/drive

☐ FRONTEND CONFIGURATION

  ☐ Environment Variables (.env)
    ├─ VITE_API_BASE_URL
    │  └─ Example: http://localhost:3000/api (dev)
    │  └─ Example: https://api.evokz.in/api (prod)
    │
    └─ No Google credentials needed on frontend

  ☐ Settings Page
    ├─ Allow user to:
    │  ├─ Enter sheet ID
    │  ├─ Test sheet connection
    │  ├─ Connect Google account (OAuth)
    │  └─ Test Drive connection

☐ DATABASE

  ☐ Client Table
    ├─ sheetId (optional)
    ├─ sheetRange (default: A1:Z1000)
    ├─ sheetAuthMode ('service_account' or 'oauth')
    ├─ googleOAuthRefreshToken (encrypted, if OAuth)
    ├─ driveFolderId (auto-created on first generate)
    │
    └─ Example:
       {
         id: "cl_abc123",
         sheetId: "1PpjWaBpxIqSFCP9P3qnH4...",
         sheetRange: "'Concepts'!A1:Z1000",
         sheetAuthMode: "service_account",
         driveFolderId: "1a2b3c4d5e",
       }

  ☐ PosterSet Table
    ├─ sourceRowHash (tracks sheet row)
    ├─ dataJson (full row data for audit trail)
    └─ scheduledFor, nextFireAt (scheduling)

  ☐ Poster Table
    ├─ driveFileId (Google Drive file ID)
    ├─ driveViewUrl (public view link)
    ├─ driveContentUrl (public download link)
    └─ cacheFileId (local fallback)

☐ MONITORING

  ☐ Logs to Check
    ├─ Sheet fetch errors (bad ID, access denied)
    ├─ Drive upload errors (quota, permissions)
    ├─ Rate limiting (429 errors)
    └─ Auth failures (401, token refresh issues)

  ☐ Health Checks
    ├─ /health endpoint checks: Drive quota, Sheet access
    └─ Dashboard shows: Drive usage, sync status

```

---

**End of Google Sheets & Drive Integration Flow**

Generated: 2026-07-21  
Coverage: ✓ Complete Architecture + 4 Scenarios + Error Handling
