# System Architecture — JANRAKSHAK

**Architecture Style**: Modular Monolith  
**Stack**: React + TypeScript + Vite + Tailwind CSS (Frontend) | Python + FastAPI + SQLAlchemy (Backend) | SQLite / PostgreSQL-compatible (Database) | Private Local Filesystem Storage

---

## 1. Architectural Overview

JANRAKSHAK is designed as a **clean, modular monolith**. This avoids distributed-systems complexity, keeps deployment simple for local and victim-support environments, and enforces strict module boundaries through explicit service interfaces and repository layers.

### Key Architectural Principles
- **Strict Frontend/Backend Separation**: The React SPA communicates with FastAPI exclusively over versioned REST JSON endpoints (`/api/v1/...`) and authenticated binary download streams.
- **No Public Evidence URLs**: Original evidence files and generated PDFs are stored outside any static web root and streamed only after per-user ownership verification.
- **Local-First Processing**: SHA-256 hashing (`hashlib`), image inspection (`Pillow`), OCR (`Tesseract`), and PDF generation (`ReportLab`) run locally inside the backend.
- **Pluggable AI Boundary**: `AIAnalysisService` delegates to an abstract `AIProvider` interface. A local rule-based heuristic provider runs offline by default; an external AI provider can only be invoked with explicit user consent and receives **only sanitized extracted text**—never raw images or files.

---

## 2. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["A. Frontend (React + TypeScript + Vite + Tailwind)"]
        FE_Auth["Authentication"]
        FE_Dash["Dashboard"]
        FE_Inc["Incident Management"]
        FE_Up["Evidence Upload"]
        FE_View["Evidence Viewer"]
        FE_OCR["OCR Results"]
        FE_AI["AI Analysis"]
        FE_Time["Timeline"]
        FE_Rep["Reports"]
        FE_Sup["Victim Support"]
        FE_Set["Settings"]
    end

    subgraph API["FastAPI REST API (/api/v1)"]
        Router["Versioned Routers + Auth/Owner Middleware"]
    end

    subgraph Services["B. Backend Services (Modular Monolith)"]
        S_Auth["Authentication Service"]
        S_User["User Service"]
        S_Inc["Incident Service"]
        S_Up["Evidence Upload Service"]
        S_Store["Private Storage Service"]
        S_Hash["Hashing Service (SHA-256)"]
        S_Dup["Duplicate Detection Service"]
        S_OCR["OCR Service (Tesseract)"]
        S_Meta["Metadata Extraction Service (Pillow)"]
        S_AI["AI Analysis Service"]
        S_Pol["Policy Validation Service"]
        S_Time["Timeline Service"]
        S_Search["Search Service"]
        S_Audit["Audit Service (Hash-Chained)"]
        S_PDF["PDF Generation Service (ReportLab)"]
        S_Comp["Complaint Preparation Service"]
        S_Sup["Victim Support Service"]
    end

    subgraph External["Optional Consent-Gated External AI"]
        ExtAI["External LLM Provider\n(Sanitized Text Only)"]
    end

    subgraph Storage["Private Local Storage (Non-Public)"]
        ST_Ev["storage/evidence/\n(Original Files)"]
        ST_Der["storage/derived/\n(OCR Text & Thumbnails)"]
        ST_Rep["storage/reports/\n(Generated PDFs)"]
    end

    subgraph Data["C. Data Layer (SQLAlchemy -> SQLite / PostgreSQL)"]
        DB[("Users | Incidents | Evidence\nEvidenceMetadata | ExtractedText\nEvidenceCategories | TimelineEvents\nSuspiciousAccounts | AuditEvents\nGeneratedReports | ComplaintRecords")]
    end

    Client <-->|"HTTPS / JSON + JWT"| Router
    Router --> Services

    S_Up --> S_Pol
    S_Up --> S_Hash
    S_Up --> S_Dup
    S_Up --> S_Store
    S_Up --> S_Audit

    S_OCR --> S_Store
    S_Meta --> S_Store
    S_AI --> S_Pol
    S_AI -.->|"Only if explicit user consent"| ExtAI
    S_PDF --> S_Store
    S_PDF --> S_Audit

    S_Store --> ST_Ev
    S_Store --> ST_Der
    S_Store --> ST_Rep

    Services <-->|"Repository Pattern"| DB
```

---

## 3. Component Breakdown

### A. Frontend Modules (`frontend/src/features/`)
1. **Authentication (`auth`)**: Login, registration, logout, and JWT token lifecycle management.
2. **Dashboard (`dashboard`)**: Overview of active incidents, recent evidence, quick actions, and safety entry points.
3. **Incident Management (`incidents`)**: Create, edit, archive incidents; manage suspicious account records.
4. **Evidence Upload (`evidence`)**: Drag-and-drop/file picker with client-side size/type hints, duplicate warnings, and upload progress.
5. **Evidence Viewer (`evidence`)**: Authorized preview/download of evidence, SHA-256 hash display, integrity verification trigger, and metadata view.
6. **OCR Results (`ocr`)**: Side-by-side or tabbed view of raw extracted text and user-editable corrected text.
7. **AI Analysis (`ai-analysis`)**: Displays assistive category/threat suggestions clearly labeled as non-legal; provides explicit approve/reject/edit controls and external AI consent prompt.
8. **Timeline (`timeline`)**: Chronological visualization of evidence items and user-added manual events.
9. **Reports (`reports`)**: PDF report generation, download, complaint preparation checklist, and external complaint reference tracking.
10. **Victim Support (`support`)**: Curated official reporting portals, helplines, and digital safety checklists.
11. **Settings (`settings`)**: User profile, external AI opt-in/opt-out consent management, and privacy preferences.

### B. Backend Services (`backend/app/services/` & `backend/app/ai/`)
1. **Authentication Service**: Password verification, JWT issuance/validation, session invalidation.
2. **User Service**: Registration, profile retrieval/updates, consent preference storage.
3. **Incident Service**: Incident CRUD, archiving, ownership enforcement, suspicious account management.
4. **Evidence Upload Service**: Orchestrates validation, hashing, duplicate check, private storage write, DB record creation, and audit logging.
5. **Private Storage Service**: Safe UUID-based path resolution, atomic file writes, authorized streaming reads, separation of `evidence/`, `derived/`, and `reports/`.
6. **Hashing Service**: Streaming SHA-256 computation (`hashlib.sha256`) and on-demand file-vs-DB integrity verification.
7. **Duplicate Detection Service**: Queries existing SHA-256 hashes scoped to the user/incident before finalizing upload.
8. **OCR Service**: Runs local Tesseract OCR on stored images, saves raw text, and manages user-edited text versions.
9. **Metadata Extraction Service**: Uses Pillow to safely extract image dimensions, format, and sanitized EXIF attributes.
10. **AI Analysis Service**: Executes local heuristic analysis or consent-gated external AI provider with prompt-injection wrapping and strict Pydantic schema validation.
11. **Policy Validation Service**: Enforces file size/MIME magic-byte rules, external AI consent checks, and ownership invariants.
12. **Timeline Service**: Aggregates evidence timestamps and manual timeline events into a sorted chronology.
13. **Search Service**: User-scoped query across incident titles, descriptions, OCR text, and suspicious accounts.
14. **Audit Service**: Appends immutable, hash-chained `AuditEvent` records (`prev_hash` + `event_hash`) for all sensitive actions.
15. **PDF Generation Service**: Builds structured, tamper-evident PDF evidence reports using ReportLab.
16. **Complaint Preparation Service**: Compiles confirmed incident data into complaint drafts and tracks external submission references.
17. **Victim Support Service**: Serves verified, structured helpline, reporting portal, and safety checklist data.

### C. Data Layer (`backend/app/models/` & `backend/app/repositories/`)
11 core relational entities managed via SQLAlchemy ORM:
`Users`, `Incidents`, `Evidence`, `ExtractedText`, `EvidenceMetadata`, `EvidenceCategories`, `TimelineEvents`, `SuspiciousAccounts`, `AuditEvents`, `GeneratedReports`, `ComplaintRecords`.

---

## 4. Key Data & Control Flows

### 4.1 Evidence Upload & Integrity Flow
1. User selects a file in **Evidence Upload** and submits via `POST /api/v1/incidents/{id}/evidence`.
2. **Policy Validation Service** verifies JWT, incident ownership, file size (<= 20 MB), and magic bytes (PNG/JPEG/WEBP/PDF/TXT).
3. **Hashing Service** streams the upload to compute `sha256_hash`.
4. **Duplicate Detection Service** checks if `sha256_hash` already exists for this user/incident and returns duplicate metadata if matched.
5. **Private Storage Service** writes the file to `storage/evidence/{user_id}/{incident_id}/{uuid}.{ext}` (never using the original filename on disk).
6. **Evidence Upload Service** persists the `Evidence` record and calls **Audit Service** to append an `EVIDENCE_UPLOADED` hash-chained event.

### 4.2 Consent-Gated AI Analysis Flow
1. User requests analysis on extracted text (`POST /api/v1/evidence/{id}/analyze`).
2. **Policy Validation Service** checks if `external_ai_consent` is enabled; if false, only the **local heuristic provider** runs.
3. If consented, **AI Analysis Service** wraps the sanitized `ExtractedText` in strict data delimiters (prompt-injection defense) and sends **only text** (never the image) to the configured provider.
4. Response is validated against a strict JSON/Pydantic schema.
5. Suggested categories are saved in `EvidenceCategory` with `source = "ai_suggested"` and `is_confirmed = False`.
6. User reviews and explicitly confirms/edits via `POST /api/v1/evidence/{id}/categories/confirm`, updating `is_confirmed = True` and logging an `AuditEvent`.
