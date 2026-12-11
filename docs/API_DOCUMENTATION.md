# API Documentation — JANRAKSHAK

**Base URL**: `/api/v1`  
**Format**: JSON (`application/json`), except file uploads (`multipart/form-data`) and authorized binary downloads (`application/octet-stream`, `application/pdf`, `image/*`).  
**Authentication**: HttpOnly `SameSite=Lax` cookie (`janrakshak_session`) containing a signed JWT (`sub`, `jti`, `iat`, `exp`). Chosen over `Authorization: Bearer` in browser storage so tokens are never exposed to `localStorage` or `sessionStorage`. State-changing cookie requests validate `Origin`/`Referer` against `CORS_ORIGINS`. All protected endpoints enforce strict ownership (`record.user_id == current_user.id`).

---

## Standard Error Format

```json
{
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Human-readable description of the error.",
    "details": {}
  }
}
```

Common HTTP status codes: `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `413 Payload Too Large`, `415 Unsupported Media Type`, `422 Unprocessable Entity`, `500 Internal Server Error`.

---

## 1. Authentication

### 1.1 Register User
- **Method & URL**: `POST /api/v1/auth/register`
- **Purpose**: Create a new user account.
- **Auth**: Public
- **Request**:
  ```json
  {
    "email": "user@example.com",
    "password": "StrongPassword!123",
    "full_name": "Asha Verma"
  }
  ```
- **Response (`201 Created`)**:
  ```json
  {
    "id": "uuid",
    "email": "user@example.com",
    "full_name": "Asha Verma",
    "external_ai_consent": false,
    "created_at": "2026-12-11T10:00:00Z"
  }
  ```
- **Errors**: `409 Conflict` (email already exists), `422 Unprocessable Entity` (weak password / invalid email).

### 1.2 Login
- **Method & URL**: `POST /api/v1/auth/login`
- **Purpose**: Authenticate user and issue JWT access token.
- **Auth**: Public
- **Request**:
  ```json
  {
    "email": "user@example.com",
    "password": "StrongPassword!123"
  }
  ```
- **Response (`200 OK`)**:
  ```json
  {
    "access_token": "jwt-token",
    "token_type": "bearer",
    "expires_in": 1800
  }
  ```
- **Errors**: `401 Unauthorized` (invalid credentials), `403 Forbidden` (inactive account).

### 1.3 Logout
- **Method & URL**: `POST /api/v1/auth/logout`
- **Purpose**: Invalidate current session/token by persisting its `jti` in `RevokedToken` storage and logging an audit event.
- **Auth**: Required
- **Request**: Empty body
- **Response (`200 OK`)**: `{ "message": "Logged out successfully." }`
- **Errors**: `401 Unauthorized`

### 1.3a Verify Email
- **Method & URL**: `POST /api/v1/auth/verify-email`
- **Purpose**: Verify a user's email address using a signed, single-use verification token.
- **Auth**: Public (token-authenticated)
- **Request**: `{ "token": "verification-token-string" }`
- **Response (`200 OK`)**: `{ "message": "Email verified successfully.", "email_verified": true }`
- **Errors**: `400 Bad Request` (invalid or expired token), `409 Conflict` (already verified)

### 1.3b Resend Verification Email
- **Method & URL**: `POST /api/v1/auth/resend-verification`
- **Purpose**: Issue a new email verification token for an unverified account (rate-limited).
- **Auth**: Public
- **Request**: `{ "email": "user@example.com" }`
- **Response (`202 Accepted`)**: `{ "message": "If the account exists and is unverified, a verification email has been sent." }`
- **Errors**: `429 Too Many Requests`

### 1.4 Current User & Consent Settings
- **Method & URL**: `GET /api/v1/auth/me`
- **Purpose**: Retrieve authenticated user's profile and privacy settings.
- **Auth**: Required
- **Request**: None
- **Response (`200 OK`)**:
  ```json
  {
    "id": "uuid",
    "email": "user@example.com",
    "full_name": "Asha Verma",
    "external_ai_consent": false,
    "created_at": "2026-12-11T10:00:00Z"
  }
  ```
- **Errors**: `401 Unauthorized`

- **Method & URL**: `PATCH /api/v1/auth/me`
- **Purpose**: Update display name or explicit `external_ai_consent` (each change appends an immutable `AIConsentRecord` with scope, policy version, and grant/withdrawal status).
- **Auth**: Required
- **Request**: `{ "full_name": "Asha V.", "external_ai_consent": true, "consent_scope": "external_text_analysis" }`
- **Response (`200 OK`)**: Updated user object with latest consent status.
- **Errors**: `401 Unauthorized`, `422 Unprocessable Entity`

- **Method & URL**: `GET /api/v1/auth/me/ai-consent-history`
- **Purpose**: Retrieve the user's auditable AI consent grant and withdrawal history.
- **Auth**: Required
- **Response (`200 OK`)**: `{ "items": [ { "id": "uuid", "scope": "external_text_analysis", "status": "granted", "policy_version": "1.0", "recorded_at": "..." } ] }`
- **Errors**: `401 Unauthorized`

---

## 2. Incidents

### 2.1 Create Incident
- **Method & URL**: `POST /api/v1/incidents`
- **Purpose**: Create a new incident workspace.
- **Auth**: Required
- **Request**:
  ```json
  {
    "title": "Harassment on Social Platform X",
    "description": "Repeated threatening DMs since Dec 1.",
    "severity_level": "high",
    "incident_started_at": "2026-12-01T09:00:00Z"
  }
  ```
- **Response (`201 Created`)**: Full `Incident` object with `id`, `status: "active"`, timestamps.
- **Errors**: `401 Unauthorized`, `422 Unprocessable Entity`

### 2.2 List Incidents
- **Method & URL**: `GET /api/v1/incidents?status=active&limit=20&offset=0`
- **Purpose**: List incidents owned by the current user.
- **Auth**: Required
- **Request**: Query params `status` (`active` | `archived` | `all`), `limit`, `offset`.
- **Response (`200 OK`)**: `{ "items": [ ... ], "total": 4 }`
- **Errors**: `401 Unauthorized`

### 2.3 View Incident
- **Method & URL**: `GET /api/v1/incidents/{incident_id}`
- **Purpose**: Retrieve single incident details and summary counts.
- **Auth**: Required (Owner)
- **Request**: Path `incident_id`
- **Response (`200 OK`)**: Full `Incident` object + `evidence_count`, `suspicious_account_count`.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 2.4 Update Incident
- **Method & URL**: `PATCH /api/v1/incidents/{incident_id}`
- **Purpose**: Update incident title, description, severity, or start date.
- **Auth**: Required (Owner)
- **Request**: Partial `Incident` fields.
- **Response (`200 OK`)**: Updated `Incident` object.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `422 Unprocessable Entity`

### 2.5 Archive Incident
- **Method & URL**: `POST /api/v1/incidents/{incident_id}/archive`
- **Purpose**: Mark an incident as `archived` without deleting evidence.
- **Auth**: Required (Owner)
- **Request**: Empty body
- **Response (`200 OK`)**: `{ "id": "uuid", "status": "archived" }`
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

---

## 3. Evidence

### 3.1 Upload Evidence
- **Method & URL**: `POST /api/v1/incidents/{incident_id}/evidence`
- **Purpose**: Upload an evidence file, compute SHA-256, check duplicates, and store privately.
- **Auth**: Required (Owner)
- **Request**: `multipart/form-data` with `file` (required) and optional `captured_at_claimed` (ISO-8601).
- **Response (`201 Created`)**:
  ```json
  {
    "id": "uuid",
    "incident_id": "uuid",
    "original_filename": "dm_screenshot.png",
    "mime_type": "image/png",
    "file_size_bytes": 245120,
    "sha256_hash": "a3f5...9c",
    "duplicate_warning": null,
    "uploaded_at": "2026-12-11T10:15:00Z"
  }
  ```
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `413 Payload Too Large`, `415 Unsupported Media Type`

### 3.2 List Evidence for Incident
- **Method & URL**: `GET /api/v1/incidents/{incident_id}/evidence`
- **Purpose**: List all non-deleted evidence items in an incident.
- **Auth**: Required (Owner)
- **Request**: Path `incident_id`
- **Response (`200 OK`)**: `{ "items": [ ... ], "total": 12 }`
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 3.3 View Evidence Details
- **Method & URL**: `GET /api/v1/evidence/{evidence_id}`
- **Purpose**: Get evidence record, metadata, extracted text, and categories.
- **Auth**: Required (Owner)
- **Request**: Path `evidence_id`
- **Response (`200 OK`)**: Detailed `Evidence` object including `metadata`, `extracted_text`, and `categories`.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 3.4 Delete Evidence
- **Method & URL**: `DELETE /api/v1/evidence/{evidence_id}`
- **Purpose**: Soft-delete evidence record (and optionally purge private file) with audit log entry.
- **Auth**: Required (Owner)
- **Request**: Path `evidence_id`
- **Response (`200 OK`)**: `{ "id": "uuid", "is_deleted": true }`
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 3.5 Authorized Evidence Download & Preview
- **Method & URL**: `GET /api/v1/evidence/{evidence_id}/download` (attachment) and `GET /api/v1/evidence/{evidence_id}/preview` (inline validated JPEG/PNG only)
- **Purpose**: Stream the original private file after verifying user ownership.
- **Auth**: Required (Owner)
- **Request**: Path `evidence_id`
- **Response (`200 OK`)**: Binary file stream with `Content-Disposition` (`attachment` or `inline` for image preview), `X-Content-Type-Options: nosniff`, and `Cache-Control: private, no-store`.
- **Errors**: `401 Unauthorized`, `404 Not Found`, `415 Unsupported Media Type` (preview on non-image)

### 3.6 Verify Evidence Integrity
- **Method & URL**: `POST /api/v1/evidence/{evidence_id}/verify-integrity`
- **Purpose**: Re-compute SHA-256 of the stored file and compare against `Evidence.sha256_hash`.
- **Auth**: Required (Owner)
- **Request**: Path `evidence_id`
- **Response (`200 OK`)**:
  ```json
  {
    "evidence_id": "uuid",
    "recorded_sha256": "a3f5...9c",
    "computed_sha256": "a3f5...9c",
    "integrity_match": true,
    "verified_at": "2026-12-11T10:30:00Z",
    "disclaimer": "SHA-256 verifies file integrity since ingestion; it does not independently prove original authorship or capture date."
  }
  ```
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 3.7 Duplicate Checking
- **Method & URL**: `POST /api/v1/incidents/{incident_id}/evidence/check-duplicate`
- **Purpose**: Check whether a SHA-256 hash already exists in the incident or user's account before uploading.
- **Auth**: Required (Owner)
- **Request**: `{ "sha256_hash": "a3f5...9c" }`
- **Response (`200 OK`)**:
  ```json
  {
    "is_duplicate": true,
    "matching_evidence_ids": ["uuid-1"]
  }
  ```
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `422 Unprocessable Entity`

---

## 4. Processing (OCR, Metadata, AI, Categorization)

### 4.1 Run / Retrieve OCR
- **Method & URL**: `POST /api/v1/evidence/{evidence_id}/ocr`
- **Purpose**: Run local Tesseract OCR on image evidence and store raw extracted text.
- **Auth**: Required (Owner)
- **Request**: `{ "language_code": "eng" }`
- **Response (`200 OK`)**: `ExtractedText` object (`raw_ocr_text`, `edited_text`, `ocr_confidence`).
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `422 Unprocessable Entity` (non-image file)

- **Method & URL**: `PATCH /api/v1/evidence/{evidence_id}/ocr`
- **Purpose**: Save user-edited OCR text without altering `raw_ocr_text` or original file hash.
- **Auth**: Required (Owner)
- **Request**: `{ "edited_text": "Corrected message text..." }`
- **Response (`200 OK`)**: Updated `ExtractedText` object.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 4.2 Extract Metadata
- **Method & URL**: `POST /api/v1/evidence/{evidence_id}/metadata`
- **Purpose**: Extract safe image dimensions, format, and sanitized EXIF summary using Pillow.
- **Auth**: Required (Owner)
- **Request**: Empty body
- **Response (`200 OK`)**: `EvidenceMetadata` object.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 4.3 AI / Heuristic Analysis
- **Method & URL**: `POST /api/v1/evidence/{evidence_id}/analyze`
- **Purpose**: Analyze extracted text using local heuristics or (if explicitly consented) external AI provider.
- **Auth**: Required (Owner)
- **Request**: `{ "use_external_ai": false }`
- **Response (`200 OK`)**:
  ```json
  {
    "evidence_id": "uuid",
    "provider_used": "local_heuristic",
    "disclaimer": "Assistive suggestion only. Not a legal finding.",
    "suggestions": [
      {
        "id": "cat-uuid",
        "category_name": "direct_threat",
        "severity_suggestion": "high",
        "source": "local_heuristic",
        "confirmation_status": "pending",
        "rationale": "Detected threatening phrasing in extracted text."
      }
    ]
  }
  ```
- **Errors**: `401 Unauthorized`, `403 Forbidden` (external AI requested without user consent), `404 Not Found`, `422 Unprocessable Entity` (no extracted text available)

### 4.4 Manual Categorization
- **Method & URL**: `POST /api/v1/evidence/{evidence_id}/categories`
- **Purpose**: Allow user to add a manual category tag.
- **Auth**: Required (Owner)
- **Request**: `{ "category_name": "impersonation", "severity_suggestion": "medium" }`
- **Response (`201 Created`)**: `EvidenceCategory` object with `source: "user_manual"`, `confirmation_status: "confirmed"`.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 4.5 User Confirmation of Suggested Categories
- **Method & URL**: `POST /api/v1/evidence/{evidence_id}/categories/{category_id}/confirm`
- **Purpose**: Explicitly confirm or reject an AI/heuristic category suggestion.
- **Auth**: Required (Owner)
- **Request**: `{ "decision": "confirmed", "category_name": "harassment" }`
- **Response (`200 OK`)**: Updated `EvidenceCategory` object.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `422 Unprocessable Entity`

---

## 5. Organization (Timeline, Search, Suspicious Accounts, Audit)

### 5.1 Incident Timeline
- **Method & URL**: `GET /api/v1/incidents/{incident_id}/timeline`
- **Purpose**: Retrieve chronological timeline events for an incident.
- **Auth**: Required (Owner)
- **Request**: Path `incident_id`
- **Response (`200 OK`)**: `{ "items": [ ... ] }` sorted by `event_timestamp ASC`.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

- **Method & URL**: `POST /api/v1/incidents/{incident_id}/timeline`
- **Purpose**: Add a manual timeline event.
- **Auth**: Required (Owner)
- **Request**: `{ "title": "Blocked perpetrator account", "description": "...", "event_timestamp": "2026-12-05T14:00:00Z", "evidence_id": null }`
- **Response (`201 Created`)**: Created `TimelineEvent` object.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `422 Unprocessable Entity`

### 5.2 Search
- **Method & URL**: `GET /api/v1/search?q=threat&incident_id=...`
- **Purpose**: User-scoped search across incidents, OCR text, and suspicious accounts.
- **Auth**: Required
- **Request**: Query `q` (min 2 chars), optional `incident_id`.
- **Response (`200 OK`)**: `{ "incidents": [...], "evidence": [...], "suspicious_accounts": [...] }`
- **Errors**: `401 Unauthorized`, `422 Unprocessable Entity`

### 5.3 Suspicious Account Records
- **Method & URL**: `GET /api/v1/incidents/{incident_id}/suspicious-accounts`
- **Purpose**: List suspicious accounts linked to an incident.
- **Auth**: Required (Owner)
- **Response (`200 OK`)**: `{ "items": [ ... ] }`

- **Method & URL**: `POST /api/v1/incidents/{incident_id}/suspicious-accounts`
- **Purpose**: Record a suspicious social/messaging account.
- **Auth**: Required (Owner)
- **Request**: `{ "platform": "Instagram", "handle_or_username": "@anon_99", "profile_url": "https://...", "notes": "Sent threats" }`
- **Response (`201 Created`)**: `SuspiciousAccount` object.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `422 Unprocessable Entity`

### 5.4 Audit History
- **Method & URL**: `GET /api/v1/incidents/{incident_id}/audit`
- **Purpose**: Retrieve append-only, hash-chained audit events for an incident.
- **Auth**: Required (Owner)
- **Response (`200 OK`)**: `{ "items": [ ... ], "chain_valid": true }`
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

---

## 6. Reporting & Complaint Tracking

### 6.1 Generate PDF Report
- **Method & URL**: `POST /api/v1/incidents/{incident_id}/reports/pdf`
- **Purpose**: Generate a structured PDF evidence report using ReportLab and record its SHA-256.
- **Auth**: Required (Owner)
- **Request**: `{ "include_raw_ocr": true, "include_unconfirmed_ai": false }`
- **Response (`201 Created`)**: `GeneratedReport` metadata (`id`, `report_filename`, `report_sha256`, `generated_at`).
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 6.2 Download Report
- **Method & URL**: `GET /api/v1/reports/{report_id}/download`
- **Purpose**: Stream a generated PDF report after ownership check.
- **Auth**: Required (Owner)
- **Response (`200 OK`)**: `application/pdf` stream.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

### 6.3 Prepare Complaint
- **Method & URL**: `POST /api/v1/incidents/{incident_id}/complaints`
- **Purpose**: Create or save a complaint preparation draft.
- **Auth**: Required (Owner)
- **Request**: `{ "target_portal": "National Cyber Crime Portal", "draft_narrative": "..." }`
- **Response (`201 Created`)**: `ComplaintRecord` object (`status: "draft"`).
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `422 Unprocessable Entity`

### 6.4 Complaint Tracking
- **Method & URL**: `GET /api/v1/incidents/{incident_id}/complaints`
- **Purpose**: List complaint records for an incident.
- **Auth**: Required (Owner)
- **Response (`200 OK`)**: `{ "items": [ ... ] }`

- **Method & URL**: `PATCH /api/v1/complaints/{complaint_id}`
- **Purpose**: Update complaint status, external reference number, or submission date.
- **Auth**: Required (Owner)
- **Request**: `{ "status": "submitted", "reference_number": "CYB-2026-12345", "submitted_at": "2026-12-11T12:00:00Z" }`
- **Response (`200 OK`)**: Updated `ComplaintRecord` object.
- **Errors**: `401 Unauthorized`, `403 Forbidden`, `404 Not Found`

---

## 7. Victim Support

### 7.1 Helplines
- **Method & URL**: `GET /api/v1/support/helplines?region=IN`
- **Purpose**: Return curated, verified cyberbullying, mental health, and emergency helplines.
- **Auth**: Public (accessible even before login for immediate safety)
- **Response (`200 OK`)**: `{ "items": [ { "name": "...", "phone": "...", "hours": "24/7", "category": "cybercrime" } ] }`

### 7.2 Official Reporting Links
- **Method & URL**: `GET /api/v1/support/reporting-channels`
- **Purpose**: Return official government cybercrime portals and major platform abuse-reporting links.
- **Auth**: Public
- **Response (`200 OK`)**: `{ "items": [ { "name": "...", "url": "https://...", "type": "government_portal" } ] }`

### 7.4 Implemented Phase 08 Support Directory & Language Preference
- **Method & URL**: `GET /api/v1/support/resources`
- **Purpose**: Return verified Indian helplines (`112`, `1930`, `1098`, `181`, `14416`) and official reporting portals (`https://cybercrime.gov.in/`, `https://ncwapps.nic.in/`, `https://www.cert-in.org.in/`) with `number_or_url`, `purpose`, `intended_audience`, `official_source_url`, and `last_reviewed` (`2026-12-11`).
- **Auth**: Public (does not access or expose any private user, incident, or evidence data).
- **Language Persistence**: `PATCH /api/v1/auth/me` accepts `preferred_language: "en" | "hi"` and persists it per user on `users.preferred_language`.


---

## Dual Complaint Reporting System (`Option A: Report Anonymously` & `Option B: Report & Track`)

- **Method & URL**: `POST /api/v1/complaints/anonymous`
  - **Purpose**: Preserve an anonymous internal incident report (`ANON-YYYY-...`) with optional encrypted evidence attachments without requiring authentication or storing `user_id`, cookies, JWTs, IP addresses, or complainant identity.
  - **Auth**: Public (rate-limited via `SlidingWindowRateLimiter`, `10` requests / `300s`).
  - **Request**: `multipart/form-data` (`incident_category`, `incident_datetime`, `platform_involved`, `narrative`, optional `suspect_username`, `suspect_website_url`, `suspect_other_details`, optional `files`).
  - **Response (`201 Created`)**: `{ "complaint_reference": "ANON-...", "reporting_mode": "anonymous", "tracking_enabled": false, ... }`.
  - **Errors**: `409 Conflict` (identical duplicate fingerprint), `413` / `415` / `422` (validation), `429` (rate limit).

- **Method & URL**: `POST /api/v1/complaints/identified`
  - **Purpose**: Create an encrypted, trackable identified complaint (`CMP-YYYY-...`) with complainant details, incident details, optional suspect details, conditional financial fraud details, and optional linked evidence.
  - **Auth**: Required.

- **Method & URL**: `GET /api/v1/complaints`
  - **Purpose**: List all identified complaints owned by the authenticated user (anonymous records are never returned).
  - **Auth**: Required.
