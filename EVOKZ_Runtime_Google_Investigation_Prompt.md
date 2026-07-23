# EVOKZ Runtime Investigation – Google Drive Provisioning

> **Objective:** Investigate why Google Drive is **not automatically connected** when a new client is onboarded. Do **not** modify any code. Perform a runtime investigation and produce a root-cause analysis.

---

## Rules

- Do NOT modify code.
- Do NOT implement fixes.
- Do NOT refactor.
- Run the application if needed.
- Trace execution.
- Inspect logs.
- Verify environment variables.
- Verify database state.
- Capture actual exceptions.
- Explain the exact root cause.

---

## Step 1 – Trace the onboarding flow

Starting from the API endpoint that creates a client:

- Identify the controller.
- Identify every service invoked.
- Trace execution until the response is returned.

Produce a sequence diagram.

---

## Step 2 – Verify provisioning execution

Confirm whether `createClientWithProvisioning()` is actually executed.

If not:
- Identify which method executes instead.
- Explain why.

---

## Step 3 – Verify Google Drive provisioning

Determine whether `ensureSubFolder()` is called.

If yes, provide:
- Arguments
- Parent folder ID
- Authentication used
- Returned folder ID
- Execution time
- Any exception thrown

If not, explain why.

---

## Step 4 – Runtime configuration validation

Verify at runtime:

- GOOGLE_SERVICE_ACCOUNT_JSON_PATH
- Service account file exists
- JSON parses successfully
- Credentials load successfully
- Drive API initializes
- Sheets API initializes
- Authentication method actually used

Do not infer from source code.

---

## Step 5 – Validate Google Drive

Verify:

- DRIVE_ROOT_FOLDER_ID
- Folder exists
- Folder accessible
- Service account has Editor permission
- Can create subfolders

---

## Step 6 – Validate Google Sheets

Verify:

- GOOGLE_SHEET_ID
- Spreadsheet exists
- Service account has Editor permission
- Read access
- Write access

---

## Step 7 – Database verification

Create a test client.

Immediately inspect the database.

Verify:

- driveFolderId
- sheetId
- sheetRange

If NULL, identify where they should have been written.

---

## Step 8 – Exception tracing

Capture every exception during provisioning.

Include:
- Exception type
- Error message
- Stack trace
- Source file
- Source line

---

## Step 9 – Logging analysis

Inspect backend logs.

Look for:

- Authentication failures
- Permission errors
- Google API errors
- Missing credentials
- HTTP 403 / 404 / 429 / 5xx
- Network timeouts

Identify swallowed exceptions.

---

## Step 10 – Explain current behaviour

Observed behaviour:

Client created successfully

↓

Google Drive not connected

↓

No visible error

Explain:
- Why client creation succeeds.
- Which catch block suppresses the error.
- Why the UI shows no failure.

---

## Step 11 – Root Cause Analysis

Answer:

1. Root cause
2. Configuration issue?
3. Coding issue?
4. Google permission issue?
5. Environment issue?
6. Missing credentials?
7. Runtime bug?
8. Reproducible?

Rank by probability.

---

## Step 12 – Recommendations

Do NOT implement.

Provide:
- Immediate fix
- Short-term fix
- Long-term architectural recommendation

---

# Deliverables

Produce a report with:

1. Executive Summary
2. Execution Flow
3. Runtime Findings
4. Environment Validation
5. Google Drive Validation
6. Google Sheets Validation
7. Database Validation
8. Exception Analysis
9. Logging Analysis
10. Root Cause
11. Probability Ranking
12. Recommended Fixes
13. Supporting Evidence

Base the conclusions on runtime evidence rather than static analysis alone.
