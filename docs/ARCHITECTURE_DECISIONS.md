# Architecture Decision Records (ADRs) — JANRAKSHAK

---

## ADR-001: Modular Monolith over Microservices
- **Status**: Accepted
- **Context**: JANRAKSHAK is a sensitive evidence management platform targeting local development first and reliable deployment later, with a small team.
- **Decision**: Build a modular monolith in FastAPI with clear internal boundaries (`api/`, `services/`, `repositories/`, `models/`, `ai/`).
- **Consequences**: Zero network-hop latency between services, simple SQLite/PostgreSQL transactions (crucial for atomic evidence + hash-chained audit writes), and straightforward local testing.

---

## ADR-002: SQLite for Local Dev with PostgreSQL-Compatible Schema
- **Status**: Accepted
- **Context**: Contributors need zero-setup local development, while production requires concurrent writes and robust backup/isolation.
- **Decision**: Use SQLAlchemy 2.x with standard SQL types (UUIDs stored cleanly, JSON columns, explicit indexes, no SQLite-only pragmas in business logic) so the same codebase targets SQLite locally and PostgreSQL in production.
- **Consequences**: Seamless future migration via Alembic without rewriting domain models.

---

## ADR-003: Private Local Storage with Authenticated Streaming
- **Status**: Accepted
- **Context**: Cyberbullying screenshots are highly sensitive. Exposing them via a static `/uploads` directory risks unauthorized access via leaked or guessed URLs.
- **Decision**: Store all evidence, derived artifacts, and PDF reports in a private `storage/` directory outside any static mount, using UUID filenames and streaming downloads only after JWT + `user_id` ownership verification.
- **Consequences**: Slightly higher backend I/O for downloads, but eliminates direct static-file exposure and path traversal risks.

---

## ADR-004: Local-First OCR & Modular Consent-Gated AI
- **Status**: Accepted
- **Context**: Victims may not want—or may not be able—to send private screenshots to external cloud AI APIs. Furthermore, external APIs may be unavailable or unconfigured.
- **Decision**: Run Tesseract OCR locally; implement an abstract `AIProvider` with a built-in offline heuristic provider as default; require explicit user consent (`external_ai_consent = True`) before sending **sanitized extracted text only** to an external AI provider.
- **Consequences**: The core platform works 100% offline/without external AI keys, and original screenshots never leave the server.

---

## ADR-005: Append-Only Hash-Chained Audit Trail
- **Status**: Accepted
- **Context**: Evidence management requires demonstrable integrity of actions taken within the platform.
- **Decision**: Implement `AuditEvent` as an append-only log where each entry hashes its canonical payload together with `previous_hash`.
- **Consequences**: Any out-of-band modification or deletion of audit rows breaks the hash chain and is immediately detectable.

---

## ADR-006: ReportLab for Direct PDF Generation
- **Status**: Accepted
- **Context**: HTML-to-PDF renderers (e.g., headless browsers or WeasyPrint) introduce heavy system dependencies and SSRF/HTML-injection risks when rendering user-supplied OCR text.
- **Decision**: Use **ReportLab** to programmatically construct structured PDFs from sanitized database fields.
- **Consequences**: Lightweight, deterministic, cross-platform PDF generation with zero HTML-injection surface.
