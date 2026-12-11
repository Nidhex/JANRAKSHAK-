# JANRAKSHAK — System Architecture Document (SAD)

**Problem Statement #129 — Cyberbullying Evidence Organizer**  
**Repository:** https://github.com/Nidhex/JANRAKSHAK-.git  
**Version:** v1.0.0 | **Date:** 2026-12-12


**Table 1: Document Identification & System Metadata**

| Attribute | Verified Value |
| --- | --- |
| Project Name | JANRAKSHAK (Cyberbullying Evidence Management & Victim Support Platform) |
| Problem Statement | #129 — Cyberbullying Evidence Organizer |
| Repository | https://github.com/Nidhex/JANRAKSHAK-.git |
| Document Version | v1.0.0 (Verified As-Built Architecture) |
| Preparation Date | 2026-12-12 |
| Primary Stack | React 19 + TypeScript + Vite | Python 3.13 + FastAPI + SQLAlchemy 2.x |
| Database & Storage | SQLite (Dev) / PostgreSQL 16 (Prod Target) | Private AES-256-GCM File Storage |


> **Accuracy & Verification Notice:** Every module, API endpoint, database table, security control, and test count in this document was verified directly against the JANRAKSHAK source code. Proposed future cloud targets are explicitly labeled as unimplemented.


## 2. Executive Summary

JANRAKSHAK is a privacy-first, user-controlled Cyberbullying Evidence Management and Victim Support Platform built for Problem Statement #129. It enables individuals experiencing online harassment, impersonation, doxxing, threats, or non-consensual image sharing to securely preserve digital evidence, organize chronological incident records, extract and review text from screenshots, verify file integrity, generate structured PDF evidence reports, and access verified Indian reporting portals and crisis helplines.

Technically, JANRAKSHAK is implemented as a modular monolith: a React 19 + TypeScript single-page application (SPA) communicating over REST with a Python 3.13 + FastAPI backend, backed by SQLAlchemy 2.x (SQLite in local development, PostgreSQL 16 configured for containerized production) and private AES-256-GCM encrypted filesystem storage.

- Evidence Integrity: Plaintext SHA-256 hashing at ingestion, AES-256-GCM encryption at rest, and on-demand verification.
- Tamper-Evident Auditability: Per-user HMAC-SHA256 hash-chained AuditEvent records serialized via AuditChainHead.
- Human-in-the-Loop AI & OCR: Local Tesseract OCR and offline LocalHeuristicProvider by default; optional external AI is consent-gated and PII-redacted.
- Dual Complaint Reporting: Public unauthenticated anonymous reporting (ANON-YYYY-*) alongside authenticated trackable complaints (CMP-YYYY-*).
- Victim Safety First: Verified 24/7 Indian helplines (112, 1930, 1098, 181, 14416), Emergency Safety Mode, bilingual EN/HI UI, and Quick Exit.


## 3. Problem Definition

Victims of cyberbullying frequently lose critical evidence before they are ready to report. Social media posts, direct messages, and accounts are deleted or edited, screenshots are scattered across devices without timestamps, and raw images may expose sensitive EXIF metadata or suffer from unverified tampering claims.

- Evidence Preservation Challenges: Screenshots and chat logs are fragile, easily lost, and often stored unencrypted in public or shared folders.
- Record Organization Difficulty: Victims face dozens of disconnected files across Instagram, WhatsApp, Facebook, Telegram, and email without a unified timeline or suspect registry.
- Integrity & Authenticity Concerns: Without ingestion hashing and an audit trail, it is difficult to demonstrate that preserved files were not altered after collection.
- Trusted Support & Reporting Gap: Users in distress struggle to distinguish emergency helplines from formal reporting portals (e.g., cybercrime.gov.in) and often lack structured complaint drafts.


> **Connection to Problem Statement #129:** JANRAKSHAK directly addresses Problem Statement #129 by combining private encrypted evidence preservation, deterministic chronological organization, structured PDF complaint packages, and verified support/reporting directories in one platform.


## 4. System Overview

JANRAKSHAK scopes its functionality around strict user ownership, honest technical boundaries, and assistive-only automation. The platform never auto-dials helplines and never auto-submits complaints to government portals.


**Table 2: User Roles and Access Boundaries**

| Role / Mode | Authentication | Accessible Capabilities | Data Isolation Boundary |
| --- | --- | --- | --- |
| Public / Unauthenticated Visitor | None | Landing page, Support & Helplines (/support/*), Awareness Centre, Guided FAQ, Reporting Selection (/report), Anonymous Complaint (/report/anonymous) | Zero user_id, cookie, or IP persisted on anonymous complaints |
| Authenticated User | HttpOnly JWT Cookie (janrakshak_session) | Dashboard, Incidents, Evidence Upload/Preview/OCR/AI, Timeline, Search, Suspicious Accounts, PDF Reports, Detailed & Trackable Complaints, Settings | All queries filtered by authenticated user_id; cross-user access returns 404/403 |

Major implemented modules include: (1) Auth & Consent Management, (2) Incident Workspaces, (3) Private Evidence Vault & Integrity Verification, (4) Safe Metadata & Tesseract OCR, (5) Modular Threat Analysis & Incident Summaries, (6) Timeline, Search & Suspicious Account Registry, (7) HMAC Audit Trail, (8) ReportLab PDF & Dual Complaint System, and (9) Bilingual Victim Support & Safety UI.


## 5. High-Level Architecture

The implemented system follows a client-server modular monolith pattern. The React SPA communicates with FastAPI over REST using HttpOnly session cookies (credentials: 'include'). FastAPI delegates business logic to dedicated service classes, persists relational metadata via SQLAlchemy 2.x, and stores encrypted binary files under storage/.


![Figure 1: JANRAKSHAK High-Level System Architecture (Verified As-Built).](diagrams/01_high_level_architecture.png)
*Figure 1: JANRAKSHAK High-Level System Architecture (Verified As-Built).*


## 6. Frontend Architecture

The frontend is built with React 19, TypeScript, Vite, React Router v7, and Tailwind CSS v4 (frontend/src/). Global state is managed in AppProvider (frontend/src/lib/AppContext.tsx), which hydrates the authenticated user via GET /api/v1/auth/me without storing JWTs in localStorage or sessionStorage. HTTP requests use fetch with credentials: 'include' in apiClient.ts, while evidence uploads use XMLHttpRequest with withCredentials = true for real-time upload progress.


![Figure 2: Frontend Component Hierarchy and Route Protection.](diagrams/02_frontend_architecture.png)
*Figure 2: Frontend Component Hierarchy and Route Protection.*


**Table 3: Frontend Route Map (frontend/src/App.tsx)**

| Route Path | Page Component | Access | Layout & Key Features |
| --- | --- | --- | --- |
| /, /login, /register, /verify-email | LandingPage, LoginPage, RegistrationPage, VerifyEmailPage | Public | Standalone auth & onboarding; QuickExitButton on LandingPage |
| /support, /support/emergency, /support/awareness, /support/chatbot | SupportPage, EmergencySafetyPage, AwarenessCentrePage, GuidedChatbotPage | Public | AppLayout; 24/7 helplines (112, 1930, 1098, 181, 14416), 8 EN/HI articles, rule-based FAQ |
| /report, /report/anonymous | ReportingMethodSelectionPage, AnonymousComplaintPage | Public | AppLayout; unauthenticated ANON-YYYY-* submission without credentials |
| /dashboard, /incidents, /incidents/new, /incidents/:id | DashboardPage, IncidentsPage, CreateIncidentPage, IncidentDetailPage | ProtectedRoute | AppLayout; checklist modal gate, summary/accounts/complaint/audit sections |
| /evidence/upload, /evidence/:id, /search, /timeline | SaveEvidencePage, EvidenceViewerPage, SearchPage, TimelinePage | ProtectedRoute | AppLayout; XHR upload, blob preview, OCR edit, AI review, date review |
| /reports, /report/detailed, /complaints/track, /settings | ReportsPage, DetailedComplaintPage, ComplaintTrackingPage, SettingsPage | ProtectedRoute | AppLayout; PDF export, 4-step complaint, EN/HI toggle, AI consent |

Safety & Accessibility: QuickExitButton supports an Escape-key shortcut (intercepted by ComplaintPreparationChecklistModal when open) and redirects via window.location.replace() to an allowlisted URL (default https://www.google.com/). Bilingual EN/HI localization (i18n/en.json, i18n/hi.json) is wired across navigation, landing, support, reporting, and settings; several authenticated workspace pages still use English labels.


## 7. Backend Architecture

The FastAPI application (backend/app/main.py) initializes logging, CORSMiddleware (allow_credentials=True), security response headers (X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Referrer-Policy: no-referrer), and mounts /api/v1 routers alongside /health and /ready probes. In production (APP_ENV=production), Swagger/ReDoc endpoints are disabled.


![Figure 3: Backend Modular Monolith Layered Architecture.](diagrams/03_backend_architecture.png)
*Figure 3: Backend Modular Monolith Layered Architecture.*

Request processing is synchronous/threaded within Uvicorn workers without an external message broker (no Celery/Redis). Validation uses Pydantic v2 schemas, rate limiting uses in-memory SlidingWindowRateLimiter, and every domain service enforces user_id ownership via repository queries.


## 8. Database Architecture

Persistence is managed via SQLAlchemy 2.x and 9 linear Alembic migrations (backend/alembic/versions/). Local development uses SQLite (janrakshak.db with PRAGMA foreign_keys=ON), while production configuration targets PostgreSQL 16 via psycopg[binary]. All 16 ORM models use String(36) UUID primary keys (except AuditChainHead, which uses user_id as both PK and FK).


![Figure 4: Database Entity-Relationship Diagram (16 Verified ORM Models).](diagrams/04_database_er_diagram.png)
*Figure 4: Database Entity-Relationship Diagram (16 Verified ORM Models).*


**Table 4: Verified SQLAlchemy ORM Entities (backend/app/models/)**

| Model (Table) | PK & Key FKs | Key Columns & Indexes | Purpose |
| --- | --- | --- | --- |
| User (users) | PK id | UK email, password_hash, preferred_language, complaint_checklist_seen | Account identity & preferences |
| RevokedToken, EmailVerificationToken, AIConsentRecord | PK id, FK user_id | UK jti, UK token_hash, action (granted/withdrawn) | Session revocation, email verification, consent audit |
| Incident (incidents) | PK id, FK user_id | UK case_code (JR-*), idx_incidents_user_status | User incident workspace |
| Evidence (evidence) | PK id, FK user_id, incident_id | UK storage_key, sha256_hash, encryption_nonce, is_deleted | Original file metadata & integrity state |
| ExtractedText, EvidenceMetadata | PK id, UK FK evidence_id | raw_ocr_text_encrypted, edited_text_encrypted, sanitized_metadata_json | 1:1 OCR text & GPS-free metadata |
| EvidenceAnalysis, EvidenceCategory, IncidentSummary | PK id, FK evidence_id / incident_id | threat_priority, review_status, draft/edited_summary_encrypted | AI triage, human-confirmed categories & summaries |
| TimelineEvent, SuspiciousAccount | PK id, FK incident_id | idx_timeline_dedupe, phone_number_encrypted, notes_encrypted | Chronological events & suspect registry |
| GeneratedReport, ComplaintRecord | PK id, FK incident_id (nullable on anon) | UK report_reference, UK complaint_reference, reporting_mode | Encrypted PDFs & dual complaint records |
| AuditEvent, AuditChainHead | PK id / PK user_id | UK event_hash, previous_hash, latest_event_hash | Append-only HMAC-SHA256 audit chain |


## 9. Authentication and Security Architecture

Authentication combines Argon2id password hashing (argon2.PasswordHasher), HS256 JWTs stored in HttpOnly cookies (janrakshak_session), Origin/Referer CSRF validation on state-changing requests, persistent jti revocation in revoked_tokens, and sliding-window rate limiting.


![Figure 5: Authentication, HttpOnly Cookie, CSRF & Revocation Flow.](diagrams/05_authentication_flow.png)
*Figure 5: Authentication, HttpOnly Cookie, CSRF & Revocation Flow.*


**Table 5: Implemented Security Controls and Known Boundaries**

| Control | Implementation | Verified Scope / Limitation |
| --- | --- | --- |
| Password Hashing | Argon2id (argon2-cffi); min 10 chars on registration | No bcrypt fallback in core/security.py |
| Session Tokens | HS256 JWT (30-min default) in HttpOnly cookie | SameSite=lax; COOKIE_SECURE=True enforced in APP_ENV=production |
| CSRF Protection | verify_csrf_origin() checks Origin/Referer vs CORS_ORIGINS | Runs on login and all cookie-authenticated non-GET/HEAD/OPTIONS |
| Session Revocation | jti inserted into revoked_tokens on logout | Checked on every get_current_session() call |
| Rate Limiting | SlidingWindowRateLimiter (15/60s auth, 5/300s resend, 10/300s anon) | In-memory per process; not shared across multiple workers |
| Prod Guardrails | Settings.validate_production_settings() in config.py | Enforces DEBUG=False, >=32 char JWT secret, encryption & HMAC keys |


## 10. Evidence Preservation Architecture

Evidence preservation is the core architectural pillar of JANRAKSHAK. Uploaded files are streamed in 64 KiB chunks to temporary storage, validated by extension, magic bytes, Pillow Image.verify() (with a 25M pixel decompression-bomb limit), and UTF-8 checks, hashed with SHA-256 in plaintext, checked for per-user duplicates, and encrypted with AES-256-GCM before final persistence.


![Figure 6: Evidence Upload, Validation, AES-256-GCM Encryption & Verification Flow.](diagrams/06_evidence_preservation_flow.png)
*Figure 6: Evidence Upload, Validation, AES-256-GCM Encryption & Verification Flow.*

- Allowed Formats: .jpg, .jpeg, .png, .pdf, and .txt up to MAX_UPLOAD_SIZE_MB (20 MiB). Empty files (400) and oversized files (413) are rejected.
- Per-User Duplicate Detection: SHA-256 hashes are compared against the authenticated user's existing non-deleted evidence and intra-batch uploads, preventing cross-user existence leakage.
- AES-256-GCM Encryption: PrivateStorageService encrypts files with a fresh 96-bit nonce and AAD bound to the UUID storage_key under storage/evidence/.
- Authorized Retrieval & Verification: /preview (PNG/JPG only) and /download decrypt on the fly with Cache-Control: private, no-store. /verify-integrity recomputes SHA-256 and compares via hmac.compare_digest (MATCH / MISMATCH / MISSING).


## 11. AI and Threat Analysis Architecture

JANRAKSHAK separates automated text extraction and triage from verified legal or factual conclusions. By default, evidence analysis runs completely offline using LocalHeuristicProvider across 7 categories (threat, insult, impersonation, exclusion, private_image_sharing, doxxing, other) and 3 priority levels (low, medium, high).


![Figure 7: Metadata, Tesseract OCR, Local Heuristic & Consent-Gated External AI Flow.](diagrams/07_ocr_ai_flow.png)
*Figure 7: Metadata, Tesseract OCR, Local Heuristic & Consent-Gated External AI Flow.*

- Safe Metadata: MetadataExtractionService extracts image dimensions and a strict EXIF allowlist (Make, Model, Software, DateTime*, Orientation, ColorSpace); GPS tags are excluded.
- OCR & Edit Preservation: OCRService runs Tesseract (eng, hin, eng+hin) on images or reads UTF-8 .txt (rejecting PDFs with 422). Raw and user-edited texts are encrypted separately; edited text is preserved on OCR re-runs.
- Consent-Gated External AI: ExternalAIProvider is blocked unless user.external_ai_consent is True and the latest AIConsentRecord is 'granted'. Before any external call, redact_sensitive_pii() masks emails, URLs, IPs, 12-16 digit IDs, and phones, and wraps text in <UNTRUSTED_EVIDENCE_TEXT> tags.
- Human Review Gate: Suggested categories start as 'pending' and require explicit user confirmation/rejection. Incident summaries require explicit user approval before inclusion in PDF reports.


## 12. Audit Trail and Traceability

Every critical lifecycle action (upload, preview, download, integrity check, OCR, AI analysis, category confirmation, report generation, complaint creation) is recorded in an append-only, hash-chained audit log (audit_events).


![Figure 8: Per-User AuditChainHead Serialization & HMAC-SHA256 Hash Chain.](diagrams/08_audit_hash_chain.png)
*Figure 8: Per-User AuditChainHead Serialization & HMAC-SHA256 Hash Chain.*

AuditService.record_event serializes concurrent writes per user using an in-process lock plus database row locking on AuditChainHead (SELECT ... FOR UPDATE on PostgreSQL; BEGIN IMMEDIATE on SQLite). Each event computes an HMAC-SHA256 digest over canonical pipe-delimited fields and previous_hash (starting from 64 zeros). GET /api/v1/incidents/{id}/audit runs verify_user_chain() to detect orphaned heads, forks, broken links, or tampered records.


## 13. Complaint Management Architecture

JANRAKSHAK implements a dual complaint reporting architecture on ComplaintRecord, strictly distinguishing anonymous unauthenticated preservation from authenticated, trackable complaint preparation.


![Figure 9: Anonymous Complaint Workflow (Option A — Public).](diagrams/09_anonymous_complaint_flow.png)
*Figure 9: Anonymous Complaint Workflow (Option A — Public).*


![Figure 10: Identified & Trackable Complaint Workflow (Option B — Protected).](diagrams/10_identified_complaint_flow.png)
*Figure 10: Identified & Trackable Complaint Workflow (Option B — Protected).*

Neither workflow automatically submits complaints to government portals. Users export their structured draft or PDF report, submit manually on official portals (such as cybercrime.gov.in), and—for identified complaints—record the external acknowledgement reference and status history inside JANRAKSHAK.


## 14. PDF Reporting and Timeline

TimelineService deterministically extracts dates from upload timestamps, user-claimed capture dates, EXIF headers, and OCR regex matches (marking ambiguous DD/MM vs MM/DD dates for manual confirmation), deduplicating via dedupe_key while preserving user confirm/reject decisions. SearchService provides bounded search (MAX_SEARCH_CANDIDATES=500) across metadata and per-item decrypted text, surfacing an explicit truncation notice when exceeded.

PDFReportService.generate_pdf_report verifies the SHA-256 integrity of all selected evidence before rendering. If any item returns MISMATCH or MISSING, generation halts with HTTP 409 unless acknowledge_integrity_exceptions=True is passed. Approved summaries, timeline events, proportional JPEG/PNG images (when MATCH), and audit history are rendered via ReportLab SimpleDocTemplate, hashed (report_sha256), and AES-256-GCM encrypted to storage/reports/.


## 15. External Services and Dependencies


**Table 6: Verified Technology Stack and Dependencies**

| Layer | Technology / Library | Version / Spec | Role in System |
| --- | --- | --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS | React 19, TS 5.7, Vite 6, TW v4 | SPA UI, routing (react-router-dom v7), EN/HI i18n |
| Backend | Python, FastAPI, Uvicorn, Pydantic | Python 3.13, FastAPI >=0.115 | Modular REST API, validation, settings |
| Database | SQLAlchemy, Alembic, psycopg | SQLAlchemy 2.x, Alembic >=1.14 | ORM, migrations, SQLite (dev) / PostgreSQL 16 (prod) |
| Security | argon2-cffi, pyjwt, cryptography | Argon2id, HS256, AES-256-GCM | Password hashing, session cookies, at-rest encryption |
| OCR & PDF | pytesseract, tesseract-ocr, Pillow, ReportLab | Pillow >=10.4, ReportLab >=4.2 | Image validation, EXIF, OCR, A4 PDF generation |
| External AI | httpx (OpenAI-compatible JSON API) | Optional & consent-gated | Redacted text analysis when explicitly enabled |
| Testing | Pytest, httpx, Vitest, Testing Library, Playwright | Pytest >=8.3, Vitest 3.0.7 | Backend/frontend unit, integration & E2E verification |


## 16. API Architecture

All versioned endpoints are mounted under /api/v1 in backend/app/api/v1/router.py, with unauthenticated /health and /ready probes at the root.


![Figure 11: API Request Lifecycle Across Middleware, Auth, Services & Storage.](diagrams/11_api_request_lifecycle.png)
*Figure 11: API Request Lifecycle Across Middleware, Auth, Services & Storage.*


**Table 7: Verified API Endpoint Groups (backend/app/api/v1/)**

| Group / Prefix | Endpoints (Method & Path) | Auth | Purpose |
| --- | --- | --- | --- |
| Health (root) | GET /health, GET /ready | None | Service liveness & DB SELECT 1 readiness check |
| Auth (/auth) | POST /register, /verify-email, /resend-verification, /login, /logout; GET|PATCH /me; GET /me/ai-consent-history | Public (reg/login) / Session | Registration, email verify, HttpOnly login/logout, profile & consent history |
| Incidents (/incidents) | POST|GET /incidents; GET|PATCH /incidents/{id}; POST /incidents/{id}/archive | get_current_user | Incident CRUD, JR-* case codes, archiving |
| Evidence | POST|GET /incidents/{id}/evidence; POST .../check-duplicate; GET|DELETE /evidence/{id}; GET .../download, .../preview; POST .../verify-integrity | get_current_user | Encrypted upload, duplicate check, streaming download/preview, SHA-256 verify |
| Processing | POST|GET|PATCH /evidence/{id}/ocr; POST|GET /evidence/{id}/metadata | get_current_user | Tesseract/UTF-8 OCR, edited text, GPS-free EXIF metadata |
| AI & Summary | POST /evidence/{id}/analyze; GET .../analysis, .../analysis/history; PATCH .../priority; GET|POST .../categories; POST .../categories/{cid}/confirm; POST|GET|PATCH /incidents/{id}/summary*; POST .../approve | get_current_user | Heuristic/external AI triage, category review, incident summary approval |
| Organization | POST|GET|POST-manual /incidents/{id}/timeline; PATCH|DELETE /timeline/{eid}; POST /timeline/{eid}/review; GET /search; CRUD .../suspicious-accounts & /candidates; GET /incidents/{id}/audit | get_current_user | Timeline, bounded encrypted search, suspect registry, audit chain verify |
| Reporting | POST|GET /incidents/{id}/reports/pdf|reports; GET /reports/{rid}[/download]; POST .../verify-integrity; POST|GET /incidents/{id}/complaints; POST /complaints/anonymous; POST|GET /complaints/identified|complaints; GET|PATCH /complaints/{cid} | Public (anonymous) / User | Encrypted ReportLab PDFs, anonymous ANON-* & trackable CMP-* complaints |
| Support (/support) | GET /support/resources | None | Verified Indian helplines & reporting portals |


## 17. Deployment Architecture

The repository currently runs and is verified in local development (Vite on :5173 + FastAPI/Uvicorn on :8000 with SQLite). A production-oriented Docker Compose stack (docker-compose.yml) is also configured with Nginx 1.27, Python 3.13 + tesseract-ocr-eng, and PostgreSQL 16.


![Figure 12: Deployment Architecture — Verified Local, Configured Docker & Proposed Cloud.](diagrams/12_deployment_architecture.png)
*Figure 12: Deployment Architecture — Verified Local, Configured Docker & Proposed Cloud.*


> **Deployment Verification Status:** Local SQLite + Vite/Uvicorn is live-verified. Docker Compose + PostgreSQL 16 is configured in code but awaits a live staging smoke test. A Cloudflare edge architecture (Workers + Containers + D1 + R2 + Durable Objects) has been evaluated as a future target only and is NOT implemented or deployed in this repository.


## 18. Testing and Quality Assurance

Automated test suites were executed directly against the repository during preparation of this document, confirming all unit, integration, and type checks pass.


**Table 8: Verified Test & Quality Assurance Evidence**

| Suite / Check | Command / Artifact | Verified Result | Notes / Scope |
| --- | --- | --- | --- |
| Backend Pytest | cd backend && python -m pytest -q | 45 passed, 0 failed (9.77s) | Covers auth, encryption, integrity, OCR/metadata, AI/consent, audit, PDFs, dual complaints |
| Frontend Typecheck | cd frontend && npm run typecheck | Passed (0 errors) | tsc --noEmit |
| Frontend Vitest | cd frontend && npm run test | 22 passed, 0 failed (19.33s) | frontend/tests/App.test.tsx (auth, incidents, evidence, timeline, dual complaints) |
| Playwright E2E (Phase 09) | backend/tests/e2e_playwright_verify.py | PLAYWRIGHT_E2E_PASSED (prior run) | Logged in docs/FINAL_QA_AND_DEPLOYMENT_REPORT.md |
| Frontend Prod Build (Phase 09) | npm run build | Succeeded (1648 modules, 3.66s) | Logged in docs/FINAL_QA_AND_DEPLOYMENT_REPORT.md |


## 19. Limitations and Future Scope

- Host Tesseract OCR (Windows): Windows Application Control blocks unsigned tesseract.exe on the local host (returning honest 503); Linux/Docker containers include tesseract-ocr-eng.
- PostgreSQL Staging Verification: Schema and psycopg driver are ready, but live PostgreSQL 16 execution has not yet been smoke-tested.
- Audit Chain Trust Boundary: HMAC-SHA256 detects out-of-band DB edits, but is not backed by an external timestamping authority or HSM.
- In-Memory Rate Limiter: SlidingWindowRateLimiter is process-local; multi-worker deployments would benefit from Redis or edge rate limiting.
- Future Scope (Not Implemented): Multi-language OCR packs (e.g., Hindi Tesseract), Evidence Bundle ZIP export (F-27), encrypted shareable links (F-30), and optional Cloudflare edge migration (Workers + Containers + D1 + R2 + Durable Objects).


## 20. Conclusion

JANRAKSHAK delivers an end-to-end, privacy-preserving cyberbullying evidence management and victim support platform aligned with Problem Statement #129. By combining streaming SHA-256 ingestion hashing, AES-256-GCM encryption at rest, per-user HMAC-SHA256 audit chains, human-reviewed OCR/AI triage, ReportLab PDF reporting, dual anonymous/trackable complaint workflows, and verified Indian support resources, the system empowers victims to preserve reliable records safely without sacrificing user control or technical honesty.
