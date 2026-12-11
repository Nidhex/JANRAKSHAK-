# Development Roadmap — JANRAKSHAK

This roadmap breaks JANRAKSHAK's implementation into incremental, verifiable phases following **Phase 00 (Planning, Architecture & Foundation)**.

---

## Phase 00: Project Planning, Architecture & Foundation *(Current)*
- Monorepo folder structure (`frontend/`, `backend/`, `storage/`, `docs/`).
- Complete documentation: PRD, System Architecture, Database Design, API Contracts, Security & Privacy, 30-Feature Matrix, Roadmap, ADRs.
- `.gitignore` and `.env.example`.

---

## Phase 01: Frontend Foundation, Design System & UX *(Complete)*
- React, TypeScript, Vite, Tailwind CSS, Vitest, React Router, Lucide React.
- Public-service-style design system, responsive shell, and all 12 core UI screens.

## Phase 02: Authentication, Database Integration & Incident Management *(Complete)*
**Features**: F-01, F-02, F-03
- FastAPI backend, SQLAlchemy 2.x models, and Alembic migrations (`users`, `incidents`, `revoked_tokens`, `ai_consent_records`, `email_verification_tokens`).
- Argon2id password hashing, HttpOnly cookie JWT auth, persistent `RevokedToken` logout, email verification + resend rate limiting, auditable `AIConsentRecord` history, and user-isolated `Incident` CRUD + archiving.
- React frontend connected to `/api/v1/auth/*` and `/api/v1/incidents/*` with `ProtectedRoute`, `VerifyEmailPage`, and isolated demo data removal.

---

## Phase 03: Evidence Vault, SHA-256 Hashing, Integrity & Audit Trail *(Complete)*
**Features**: F-04, F-05, F-06, F-07, F-08, F-19
- Added `EMAIL_VERIFICATION_REQUIRED=false` feature flag (keeping verification models/endpoints intact).
- Implemented `Evidence` and append-only hash-chained `AuditEvent` models (`65ad6690def7`).
- Implemented `PrivateStorageService`, `FileValidationService` (Pillow + PDF + UTF-8 + 20 MiB limit), `HashingService` (chunked SHA-256), `AuditService`, and `EvidenceService`.
- Connected `SaveEvidencePage`, `IncidentDetailPage`, `EvidenceViewerPage`, and `DashboardPage` to real Phase 03 APIs.

---

## Phase 04: Metadata Extraction & Local Tesseract OCR *(Complete)*
**Features**: F-09, F-10, F-11
- Hardened Phase 03 storage with AES-256-GCM encryption at rest (`EncryptionService`) and multi-worker DB-level audit locking (`AuditChainHead`).
- Implemented `ExtractedText` (encrypted at rest) and `EvidenceMetadata` models (`ccb50ad494ff`).
- Implemented `OCRService` (Tesseract `image_to_data`, orientation correction, confidence scoring, TXT extraction, edit preservation) and `MetadataExtractionService` (GPS-excluded EXIF sanitization).
- Updated `EvidenceViewerPage` with plain-language metadata, OCR, and text-editing UI.

---

## Phase 05: Modular AI Analysis & Incident Summaries *(Complete)*
**Features**: F-12, F-13, F-14
- Implemented modular `AIProvider` (`LocalHeuristicProvider` offline default + consent-gated `ExternalAIProvider` with PII redaction, `<UNTRUSTED_EVIDENCE_TEXT>` prompt-injection isolation, and strict Pydantic schema validation).
- Added `EvidenceAnalysis`, `EvidenceCategory`, and `IncidentSummary` models (`46155ae9fbdd`) with AES-256-GCM encryption for sensitive explanations/excerpts/summaries.
- Connected `EvidenceViewerPage` (category review, priority override, high-priority safety notice) and `IncidentDetailPage` (summary draft/edit/approve).

---

## Phase 06: Timeline, Search, Suspicious Accounts & Audit History *(Complete)*
**Features**: F-15, F-16, F-17, F-18, F-19
- Implemented `TimelineEvent` and `SuspiciousAccount` models (`2a0ea3977be5`).
- Implemented `TimelineService` (deterministic date extraction, ambiguous date review, manual events, regeneration preserving user decisions).
- Implemented `SearchService` (user-scoped encrypted-text search with bounded candidate decryption and filters).
- Implemented `SuspiciousAccountService` (AES-256-GCM encrypted phone/notes + unconfirmed OCR account candidates) and `AuditService.verify_user_chain`.
- Connected `TimelinePage`, `SearchPage`, `SuspiciousAccountsSection`, and `AuditHistorySection`.

---

## Phase 07: PDF Evidence Reports, Complaint Preparation & Complaint Tracking *(Complete)*
**Features**: F-20, F-21, F-22
- Implemented `GeneratedReport` and `ComplaintRecord` models (`92ee0774eb10`).
- Implemented `PDFReportService` using ReportLab with AES-256-GCM encrypted storage, fresh evidence integrity verification, mismatch/missing exception acknowledgment, and report SHA-256 verification.
- Implemented `ComplaintService` with 5-step guided complaint preparation, encrypted narrative/contact fields, and manual status tracking.
- Added explicit search truncation indicator (`is_truncated`) to `SearchService` and `SearchPage`.
- Connected `ReportsPage` and `ComplaintSection` on `IncidentDetailPage`.

---

## Post-MVP Roadmap *(Future)*
**Features**: F-09, F-10, F-11
- Implement `EvidenceMetadata` and `ExtractedText` models.
- Build `MetadataExtractionService` (Pillow) and `OCRService` (Tesseract).
- Build Evidence Viewer metadata panel and user-editable OCR Results UI.
- **Exit Criteria**: OCR extracts text locally without altering original image hashes; user edits saved separately.

---

## Phase 04: Modular AI Analysis & Human-in-the-Loop Confirmation
**Features**: F-12, F-13, F-14
- Implement `EvidenceCategory` model and `AIProvider` interface.
- Build offline local heuristic analyzer (`LocalHeuristicProvider`) + optional consent-gated external provider with prompt-injection delimiters and Pydantic output validation.
- Build AI Analysis UI with clear non-legal disclaimer and approve/reject/edit workflow.
- **Exit Criteria**: Core analysis runs offline without API keys; external AI blocked unless `external_ai_consent == True`.

---

## Phase 05: Timeline, Suspicious Accounts & Search
**Features**: F-15, F-16, F-17, F-18
- Implement `TimelineEvent` and `SuspiciousAccount` models.
- Build `TimelineService` and user-scoped `SearchService`.
- Build Chronological Timeline UI, Suspicious Account Registry, and Dashboard search.
- **Exit Criteria**: Chronological timeline combines evidence and manual events; search strictly isolated per user.

---

## Phase 06: PDF Evidence Reports, Complaint Prep & Victim Support
**Features**: F-20, F-21, F-22, F-23, F-24, F-25
- Implement `GeneratedReport` and `ComplaintRecord` models.
- Build `PDFGenerationService` (ReportLab), `ComplaintPreparationService`, and `VictimSupportService`.
- Build Reports, Complaint Tracking, and Victim Support (`/support`) screens.
- **Exit Criteria**: Generated PDFs include SHA-256 hashes, chronology, and integrity disclaimers; support directory accessible without login.

---

## Phase 07: Stretch Polish & Export Enhancements
**Features**: F-26, F-27
- Add Quick-Exit / Privacy Shield UI control.
- Add Evidence Bundle ZIP export with SHA-256 manifest.
- End-to-end accessibility, security, and regression testing.

---

## Post-MVP Roadmap
**Features**: F-28, F-29, F-30
- Multi-language Tesseract OCR packs.
- PostgreSQL production migration & encrypted at-rest storage.
- Optional time-limited, password-protected shareable report links.


---

## Phase 08: Victim Support, Emergency Safety, Cyber Awareness & Multilingual Accessibility *(Completed)*
- **Guided Help Assistant (`/support/chatbot`)**: 10 predefined English/Hindi Q&A items with follow-ups and direct navigation (no external AI, no private evidence access).
- **Emergency Safety Mode (`/support/emergency`)**: Prominent `112`, `1930`, and `1098` (ERSS-112 integrated) `tel:` links, official source metadata, and Save Evidence route.
- **Quick Exit**: Visible control + `Escape` key shortcut using a fixed allowlisted destination, with explicit limitation notice.
- **Cyber Awareness Centre (`/support/awareness`)**: 8 bilingual step-by-step articles with verified official platform/government help links and review dates.
- **Bilingual Support (`en` / `hi`)**: Centralized `en.json` and `hi.json` dictionaries with English fallback and `users.preferred_language` persistence.


---

## Phase 09: Final QA, Security Audit, Optimization & Deployment Preparation *(Completed)*
- Audited all 30 features in `FEATURE_MATRIX.md` against actual implementation (`docs/FINAL_QA_AND_DEPLOYMENT_REPORT.md`).
- Hardened production config (`backend/app/core/config.py`, `main.py`: `/ready`, security headers, prod docs gating, secret enforcement).
- Added Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`), `docker-compose.yml`, `nginx.conf`, and `docs/DEPLOYMENT_GUIDE.md`.
- Added isolated synthetic demo seeder (`backend/scripts/seed_demo_data.py`) and Phase 09 Pytest + Playwright E2E verification.


---

## Post-Phase 09 UX Enhancement: Dual Complaint Reporting System *(Completed)*
- **Reporting Selection (`/report`)**: Option A (`Report Anonymously`) & Option B (`Report & Track`), with official NCRP distinction and direct `cybercrime.gov.in` link.
- **Anonymous Reporting (`/report/anonymous`)**: Publicly accessible, zero identity fields, AES-256-GCM encrypted attachments/narrative, `ANON-YYYY-...` preservation reference.
- **Detailed Reporting & Tracking (`/report/detailed`, `/complaints/track`, `/complaints/:id`)**: Full complainant/incident/suspect/conditional financial fraud workflow with AES-256-GCM field encryption, `CMP-YYYY-...` reference, and manual status history tracking.
