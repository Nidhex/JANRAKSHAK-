# Product Requirements Document (PRD) — JANRAKSHAK

**Project Title**: JANRAKSHAK — Cyberbullying Evidence Management & Victim Support Platform  
**Problem Statement #129**: Help users preserve incident records and find trusted reporting and support channels.  
**Phase**: Phase 00 (Planning, Architecture & Foundation)

---

## 1. Product Vision & Mission

People experiencing online harassment, cyberbullying, impersonation, doxxing, or threats often lose critical evidence when perpetrators delete messages, deactivate accounts, or lock victims out of platforms. Even when victims take screenshots, those files are scattered across devices without timestamps, context, integrity verification, or clear guidance on how to report them.

**JANRAKSHAK** provides a calm, accessible, privacy-first workspace where users can:
1. Securely preserve digital evidence (screenshots, message exports, documents) in isolated incident folders.
2. Automatically compute SHA-256 cryptographic hashes at ingestion and maintain an append-only audit trail.
3. Extract text locally using OCR and review/correct the extracted text.
4. Receive optional, consent-gated AI-assisted categorization and risk indicators—always subject to explicit user review and approval.
5. Build a chronological incident timeline and track suspicious perpetrator accounts.
6. Export structured, tamper-evident PDF evidence reports and prepare complaint summaries.
7. Access verified official reporting portals, helplines, and digital safety resources.

---

## 2. Target Users & Personas

| Persona | Needs & Context | Accessibility & UX Requirements |
| :--- | :--- | :--- |
| **Primary Victim / Survivor** | Experiencing active or recent cyberbullying; may be stressed, overwhelmed, or unfamiliar with legal/technical terms. | Calm, trauma-informed UI; plain language; clear step-by-step guidance; quick exit/privacy controls; mobile-friendly upload. |
| **Trusted Helper / Guardian / Counselor** | Assisting a minor or vulnerable person (with their direct presence/consent) to organize screenshots and prepare a report. | Clear incident summaries, printable/exportable PDF reports, transparent audit logs. |
| **Legal Aid / Cyber Cell Intake Reviewer (Indirect Consumer)** | Receives the generated PDF evidence report and complaint summary prepared by the user. | Structured chronology, SHA-256 hash records, clear distinction between raw evidence, OCR text, and user notes. |

---

## 3. Core Product Principles & Non-Negotiable Boundaries

1. **Human-in-the-Loop Control**: AI suggestions (categories, severity flags, abusive language indicators) are **assistive suggestions only**, never legal findings or automated verdicts. Users must review, edit, and confirm before any category or flag is finalized.
2. **Privacy-First & Offline-Capable Core**:
   - The core application (upload, hashing, local OCR, timeline, PDF report, support directory) **must work without any external AI API**.
   - External AI analysis requires **explicit per-action or explicit setting opt-in consent**.
   - **Original screenshots/files are NEVER sent to external AI providers**—only sanitized extracted text may be transmitted when consented.
3. **Honest Cryptographic Claims**:
   - SHA-256 hashing + hash-chained audit logs verify that a file has **not been altered since it was ingested into JANRAKSHAK**.
   - JANRAKSHAK **must never claim** that SHA-256 alone proves original authorship, platform authenticity, or the original capture date of a screenshot.
4. **Strict Data Isolation**: Every user's incidents, evidence, derived text, reports, and complaints are strictly isolated. No public static URLs may ever expose uploaded evidence.

---

## 4. Functional Scope Summary

### 4.1 Evidence Preservation & Integrity
- Upload screenshots (`PNG`, `JPEG`, `WEBP`), `PDF`, and plain text (`TXT`) evidence into specific incidents.
- Automatic SHA-256 calculation on upload and on-demand integrity re-verification.
- Duplicate detection (exact hash match within an incident or across user's incidents) to prevent clutter while preserving provenance.
- Safe metadata extraction (file size, MIME type, image dimensions, sanitized EXIF summary where present).

### 4.2 Local OCR & Assistive Analysis
- Local Tesseract OCR extraction stored separately from original files.
- User-editable OCR review screen so misread characters can be corrected without altering the original image hash.
- Modular AI/Rule-based analysis:
  - Local baseline keyword/pattern heuristic (works offline with zero external API).
  - Optional external LLM provider (consent-gated, text-only, strict JSON schema validation, prompt-injection hardened).
- User confirmation workflow distinguishing `ai_suggested` vs `user_confirmed` categories.

### 4.3 Organization, Timeline & Reporting
- Chronological incident timeline combining evidence uploads, user-entered event dates, and key milestones.
- Suspicious account tracking (platform, handle/username, profile URL, notes) linked to incidents.
- Full-text search across incidents, OCR text, and notes (scoped strictly to the authenticated user).
- Structured PDF evidence report generation via ReportLab (cover page, incident summary, chronological evidence index, SHA-256 hashes, integrity disclaimer, user-confirmed categories).
- Complaint preparation checklist & tracking (drafting incident narrative, recording reference numbers from external portals).

### 4.4 Victim Support & Reporting Channels
- Curated, verified directory of official cybercrime reporting portals, national/regional helplines, mental health support, and platform-specific reporting guides.
- Actionable digital safety checklist (account lockdown, 2FA, blocking vs preserving evidence).

---

## 5. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Security** | Argon2id/bcrypt password hashing; short-lived JWTs; strict owner-ID checks on all queries and file downloads; magic-byte MIME verification; path-traversal-proof UUID storage. |
| **Privacy** | Zero telemetry to third parties; no public `/uploads` static mount; explicit consent gate before any external AI call. |
| **Reliability & Portability** | SQLite for local development, SQLAlchemy models written for seamless PostgreSQL migration; graceful degradation if Tesseract or external AI is unavailable. |
| **Performance** | Asynchronous or non-blocking OCR/PDF processing so UI remains responsive; max upload size enforced (default 20 MB). |
| **Accessibility** | WCAG 2.1 AA-aligned contrast, keyboard navigation, clear error messages, plain-language labels. |
| **Maintainability** | Modular monolith with clear separation between API routers, services, repositories, models, and AI providers. |
