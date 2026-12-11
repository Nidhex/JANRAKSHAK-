# JANRAKSHAK

**Cyberbullying Evidence Management & Victim Support Platform**  
*Problem Statement #129: Help users preserve incident records and find trusted reporting and support channels.*

---

## Overview

JANRAKSHAK is a privacy-first, user-controlled platform designed to help individuals experiencing cyberbullying safely preserve digital evidence, organize incidents, extract and review text from screenshots, verify file integrity, generate structured evidence reports, and locate trusted reporting and victim support channels.

### Core Principles

1. **User Control Always**: AI suggestions are assistive only—never legal findings. Users must review, edit, and explicitly approve suggested categories, timelines, and complaint details.
2. **Integrity & Auditability**: Uploaded evidence is hashed with SHA-256 at ingestion, stored in private non-public storage, and tracked through an append-only, hash-chained audit trail.
3. **Privacy-by-Design**: Original screenshots are never sent to external AI services. External AI analysis requires explicit user consent and only receives sanitized extracted text. The core platform operates completely without an external AI API.
4. **Honest Technical Boundaries**: SHA-256 proves file integrity from the moment of ingestion onward—it does not independently prove original authorship, authenticity, or original capture timestamp.

---

## Technology Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Vitest
- **Backend**: Python, FastAPI, SQLAlchemy, Pytest
- **Database**: SQLite (local development), PostgreSQL-compatible schema
- **Authentication**: Argon2id/bcrypt password hashing, JWT bearer authentication
- **Evidence Processing**: Python `hashlib` (SHA-256), Tesseract OCR, Pillow, ReportLab (PDF)
- **AI**: Modular AI service interface with optional external provider integration (consent-gated)
- **Storage**: Private local filesystem storage separated into original evidence, derived artifacts, and generated reports

---

## Repository Structure

```text
JANRAKSHAK/
├── frontend/               # React + TypeScript + Vite + Tailwind CSS application
│   ├── src/
│   │   ├── components/     # Shared UI components
│   │   ├── features/       # Feature-based modules (auth, incidents, evidence, etc.)
│   │   ├── lib/            # API client, utilities, validation helpers
│   │   └── types/          # Shared TypeScript interfaces
│   └── tests/              # Vitest unit and component tests
├── backend/                # Python + FastAPI + SQLAlchemy modular monolith
│   ├── app/
│   │   ├── ai/             # Modular AI provider interface & local fallback
│   │   ├── api/v1/         # Versioned REST API routers
│   │   ├── core/           # Config, security, hashing, auth dependencies
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── repositories/   # Data access layer
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   └── services/       # Business logic services
│   └── tests/              # Pytest unit and integration tests
├── storage/                # Private local storage (gitignored, never publicly served)
│   ├── evidence/           # Original uploaded evidence files
│   ├── derived/            # Derived thumbnails, OCR text, sanitized artifacts
│   └── reports/            # Generated PDF evidence reports
├── docs/                   # Phase 00 architecture & planning documentation
├── .env.example            # Environment variable template (no real secrets)
├── .gitignore              # Git ignore rules
└── README.md               # Project overview and documentation index
```

---

## Documentation Index

| Document | Description |
| :--- | :--- |
| [PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md) | Product vision, user personas, functional/non-functional requirements, and boundaries |
| [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) | Modular monolithic architecture, component responsibilities, and Mermaid diagrams |
| [DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | Complete 11-entity schema, relationships, constraints, indexes, and ER diagram |
| [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | REST API contracts, payloads, responses, auth rules, and error cases |
| [SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md) | Security controls, privacy guarantees, AI guardrails, and threat model |
| [FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md) | Master 30-feature matrix mapped to MVP/Stretch/Roadmap, services, and screens |
| [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) | Phased implementation plan from foundation through MVP and beyond |
| [ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md) | Architectural Decision Records (ADRs) documenting key technical choices |

---

## Project Status

**Current Phase**: `PHASE 09 — Final Quality Assurance, Security Audit, Optimization & Production Deployment Preparation` *(Complete)*  
All MVP phases (00–09) are implemented and verified. See [FINAL_QA_AND_DEPLOYMENT_REPORT.md](docs/FINAL_QA_AND_DEPLOYMENT_REPORT.md) and [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) for audit results, Docker/PostgreSQL deployment setup, and remaining environment notes (Tesseract WDAC block on local Windows host).

---

## Local Development Setup

### 1. Environment Configuration
Copy `.env.example` to `.env` and set a strong `JWT_SECRET_KEY`. For local email verification link printing in development:
```env
APP_ENV=development
DEV_EMAIL_PRINT_LINKS=true
```

### 2. Backend Startup & Migrations
```bash
cd backend
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Startup
```bash
cd frontend
npm install
npm run dev
```

### 4. Running Tests
- **Backend (Pytest)**: `cd backend && python -m pytest -v`
- **Frontend (Vitest & TypeScript)**: `cd frontend && npm run typecheck && npm run test && npm run build`


### Dual Complaint Reporting System
- **Selection (`/report`)**: Option A (`Report Anonymously`) & Option B (`Report & Track`), with official NCRP distinction (`https://cybercrime.gov.in/`).
- **Anonymous (`/report/anonymous`)**: Publicly accessible without login or identity fields; preserves `ANON-YYYY-...` records with encrypted attachments and zero `user_id`/IP/cookie association.
- **Detailed & Tracking (`/report/detailed`, `/complaints/track`)**: Encrypted complainant, incident, optional suspect, and conditional financial fraud details with `CMP-YYYY-...` reference and manual status history.
