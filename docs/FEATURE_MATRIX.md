# Master Feature Matrix — JANRAKSHAK

This matrix catalogs all **30 features** of the JANRAKSHAK specification, preserving each feature's classification (`MVP`, `Stretch`, or `Roadmap`) and mapping it to its responsible backend service(s), frontend screen(s), and target development phase.

---

## Classification Legend

- **MVP**: Essential for Problem Statement #129 core workflow (preserve evidence, verify integrity, organize incidents, extract text, generate reports, access support).
- **Stretch**: High-value enhancements planned immediately after core MVP stabilization (still within the modular monolith).
- **Roadmap**: Longer-term capabilities planned for post-MVP expansion (e.g., PostgreSQL deployment, multi-language OCR, advanced exports).

---

## Master 30-Feature Matrix

| ID | Feature Name | Specification Summary | Classification | Backend Service(s) | Frontend Screen(s) | Development Phase |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **F-01** | User Registration & Login | Secure account creation, login, logout, and JWT session handling with strong password hashing. | **MVP** | `AuthService`, `UserService` | Authentication (`/login`, `/register`) | Phase 01 |
| **F-02** | User Profile & Privacy Settings | View current user profile, update display preferences, manage external AI consent toggle. | **MVP** | `UserService`, `PolicyValidationService` | Settings (`/settings`) | Phase 01 |
| **F-03** | Incident Workspace Management | Create, list, view, update, and archive separate cyberbullying incidents. | **MVP** | `IncidentService`, `AuditService` | Dashboard, Incident Management (`/incidents`) | Phase 02 |
| **F-04** | Secure Evidence Upload | Upload screenshots/documents (`PNG`, `JPEG`, `WEBP`, `PDF`, `TXT`) with size & magic-byte validation. | **MVP** | `EvidenceUploadService`, `PrivateStorageService`, `PolicyValidationService` | Evidence Upload (within Incident) | Phase 02 |
| **F-05** | Private Non-Public File Storage | Store original evidence outside any public web root using UUID filenames; serve only via authorized endpoints. | **MVP** | `PrivateStorageService`, `AuthService` | Evidence Viewer | Phase 02 |
| **F-06** | SHA-256 Integrity Hashing | Compute and persist SHA-256 hash for every uploaded evidence file at ingestion. | **MVP** | `HashingService`, `EvidenceUploadService` | Evidence Viewer | Phase 02 |
| **F-07** | On-Demand Integrity Verification | Re-hash stored file and compare against recorded SHA-256 to detect tampering or corruption. | **MVP** | `HashingService`, `AuditService` | Evidence Viewer | Phase 02 |
| **F-08** | Duplicate Evidence Detection | Detect exact SHA-256 duplicates within an incident or across a user's incidents before/during upload. | **MVP** | `DuplicateDetectionService`, `HashingService` | Evidence Upload | Phase 02 |
| **F-09** | Safe Metadata Extraction | Extract file size, MIME type, image dimensions, and sanitized EXIF metadata into separate records. | **MVP** | `MetadataExtractionService` | Evidence Viewer | Phase 03 |
| **F-10** | Local Tesseract OCR Extraction | Extract text locally from uploaded images using Tesseract OCR; store separately from original files. | **MVP** | `OCRService`, `PrivateStorageService` | OCR Results (`/incidents/:id/evidence/:eid`) | Phase 03 |
| **F-11** | User-Editable OCR Review | Allow users to review and correct OCR-extracted text while preserving original raw OCR output and file hash. | **MVP** | `OCRService`, `AuditService` | OCR Results | Phase 03 |
| **F-12** | Local Threat & Abuse Keyword Heuristic | Offline rule/keyword-based detection of potentially abusive, harassing, or threatening phrases in extracted text. | **MVP** | `AIAnalysisService` (local fallback provider) | AI Analysis | Phase 04 |
| **F-13** | Consent-Gated External AI Analysis | Optional external AI categorization/summary sending **only sanitized extracted text** after explicit user consent. | **Stretch** | `AIAnalysisService`, `PolicyValidationService` | AI Analysis, Settings | Phase 04 |
| **F-14** | AI Suggestion Review & User Confirmation | Distinguish `ai_suggested` vs `user_confirmed` categories/severity; require explicit user approval. | **MVP** | `AIAnalysisService`, `AuditService` | AI Analysis | Phase 04 |
| **F-15** | Chronological Incident Timeline | Build and display a chronological timeline of incident events and evidence items. | **MVP** | `TimelineService` | Timeline (`/incidents/:id/timeline`) | Phase 05 |
| **F-16** | Manual Timeline Event Entry | Allow users to add context events (e.g., offline confrontation, account block) with user-entered timestamps. | **MVP** | `TimelineService`, `AuditService` | Timeline | Phase 05 |
| **F-17** | Suspicious Account Registry | Record perpetrator/suspicious social handles, platform names, profile URLs, and notes per incident. | **MVP** | `IncidentService`, `AuditService` | Incident Management | Phase 05 |
| **F-18** | User-Scoped Search & Filtering | Search across user's incidents, OCR text, categories, and suspicious accounts. | **Stretch** | `SearchService` | Dashboard, Incident Management | Phase 05 |
| **F-19** | Hash-Chained Append-Only Audit Trail | Record every sensitive action (upload, view, verify, confirm, export) in an append-only, hash-chained audit log. | **MVP** | `AuditService` | Incident Management / Audit View | Phase 02 & 05 |
| **F-20** | Structured PDF Evidence Report | Generate downloadable PDF reports via ReportLab containing incident summary, timeline, hashes, and integrity disclaimer. | **MVP** | `PDFGenerationService`, `PrivateStorageService`, `AuditService` | Reports (`/incidents/:id/reports`) | Phase 06 |
| **F-21** | Complaint Preparation Assistant | Structured form/checklist helping users draft a clear complaint narrative from confirmed evidence. | **MVP** | `ComplaintPreparationService` | Reports / Complaint Prep | Phase 06 |
| **F-22** | External Complaint Reference Tracking | Track where a user submitted a complaint (portal name, submission date, reference/acknowledgment ID, status). | **Stretch** | `ComplaintPreparationService`, `AuditService` | Reports / Complaint Prep | Phase 06 |
| **F-23** | Official Reporting Channels Directory | Curated, trusted links to national/regional cybercrime portals and platform abuse reporting pages. | **MVP** | `VictimSupportService` | Victim Support (`/support`) | Phase 06 |
| **F-24** | Victim Support & Helpline Directory | Verified mental health, legal aid, and emergency cyberbullying helplines with plain-language guidance. | **MVP** | `VictimSupportService` | Victim Support (`/support`) | Phase 06 |
| **F-25** | Digital Safety & Evidence Preservation Guide | Actionable safety checklist (2FA, privacy lockdown, what to capture before blocking). | **MVP** | `VictimSupportService` | Victim Support (`/support`) | Phase 06 |
| **F-26** | Quick-Exit / Privacy Shield UI | Accessible UI control to quickly mask or navigate away from sensitive screens in unsafe environments. | **Stretch** | Frontend-only (`Auth`/Layout) | Global Header / Settings | Phase 07 |
| **F-27** | Evidence Bundle ZIP Export (with Manifest) | Export original evidence files + JSON/CSV SHA-256 manifest alongside the PDF report for legal submission. | **Stretch** | `PDFGenerationService`, `PrivateStorageService`, `HashingService` | Reports | Phase 07 |
| **F-28** | Multi-Language OCR Support | Support additional Tesseract language packs (e.g., Hindi/regional languages) selectable per evidence item. | **Roadmap** | `OCRService` | OCR Results, Settings | Post-MVP |
| **F-29** | PostgreSQL Production Migration & Encrypted Storage | Production-grade PostgreSQL deployment with at-rest storage encryption and automated backups. | **Roadmap** | `Database Layer`, `PrivateStorageService` | N/A (Infrastructure) | Post-MVP |
| **F-30** | Encrypted Shareable Evidence Link (Time-Limited) | Optional time-limited, password-protected read-only report link for trusted legal counselors. | **Roadmap** | `AuthService`, `PDFGenerationService`, `AuditService` | Reports | Post-MVP |
