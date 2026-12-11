# JANRAKSHAK — Complete Live Application Test Report

**Date**: 2026-12-11  
**QA Environment**: Isolated QA FastAPI (`http://127.0.0.1:8001`) + Isolated QA Vite (`http://127.0.0.1:5174`) + Isolated SQLite (`qa_results/qa.db`) + Isolated Encrypted Storage (`qa_results/storage/`)  
**Screenshots & Telemetry**: `qa_results/screenshots/` (`01_registration_success.png` through `07_guided_chatbot.png`) and `qa_results/qa_summary.json`

---

## 1. Executive Summary

- **Total Live QA Scenarios Executed**: 15 major end-to-end categories (covering Phases 00–09 + First Login Complaint Preparation Checklist).
- **Passed**: 14 / 15
- **Failed**: 0 / 15
- **Blocked by Environment**: 1 / 15 — Live `tesseract.exe` image OCR execution on Windows host (`503 Service Unavailable` because Windows Application Control blocks executing `tesseract.exe`; Docker is not installed locally).
- **Not Tested Live**: Live PostgreSQL 16 runtime execution (`docker` and `psql` are not installed on this machine; SQLAlchemy 2.x + `psycopg[binary]` + `docker-compose.yml` are configured and Alembic migrations passed on SQLite).

---

## 2. Live Test Cases Matrix

| Test Case | Expected Result | Actual Result | Status | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| Unauthenticated Route Protection & No Modal | Redirect `/dashboard` to `/login`, no checklist modal | Redirected to `http://127.0.0.1:5174/login`, `dialog count=0` | **PASS** | `qa_results/qa_summary.json` |
| Registration Without Email Verification | User registers without SMTP | `Account created` confirmation displayed | **PASS** | `qa_results/screenshots/01_registration_success.png` |
| First Login Complaint Preparation Checklist | Shows on first login, `Review Later` & `Escape` keep unseen, `I Understand – Continue` persists seen, reopenable | All states verified across reloads & Dashboard | **PASS** | `qa_results/screenshots/02_first_login_checklist.png` |
| Bilingual Switch (`en` / `hi`) & Persistence | Language switches live, persists across reload | Hindi persisted across reload and switched back to English | **PASS** | `qa_results/screenshots/03_settings_hindi.png` |
| Auth Validation & AI Consent History | Duplicate (`409`), invalid email (`422`), weak password (`422`), wrong password (`401`), consent grant/withdraw audited | All validation rejections & 2 consent history records verified | **PASS** | `qa_results/qa_summary.json` |
| Incident Creation via Browser | Unique `JR-*` case code generated and persisted | Created incident `d6f55225-f4f8-4eeb-8459-693bd8e0d08e` | **PASS** | `qa_results/screenshots/04_incident_detail.png` |
| Multi-File Evidence Upload, Encryption & SHA-256 | PNG, JPG, TXT, PDF uploaded; `.exe` & >20MB rejected; duplicate detected; disk files encrypted with UUIDs; downloaded SHA-256 matches original | 28 UUID encrypted files verified; downloaded PNG SHA-256 matched original | **PASS** | `qa_results/screenshots/05_evidence_uploaded.png` |
| Metadata Extraction & GPS Exclusion | Dimensions & EXIF extracted, GPS excluded | `480x240` extracted, `gps` absent from metadata JSON | **PASS** | `qa_results/qa_summary.json` |
| TXT Extraction & Edit Preservation | TXT extracted directly; edits preserved on rerun | `Edited QA text @qa_suspect: ...` preserved on rerun | **PASS** | `qa_results/qa_summary.json` |
| Tesseract Image OCR (Windows Host) | Extract text from PNG via local `tesseract.exe` | `503 Service Unavailable` — `tesseract.exe` blocked by Windows Application Control | **BLOCKED** | `qa_results/qa_summary.json` |
| AI Analysis, Timeline, Search, Accounts & Audit Chain | Local heuristic analysis, approved summary, timeline (`5` events), encrypted search, encrypted suspicious account fields in `qa.db`, `16` audit events verified | All verified; phone `+91 9876543210` encrypted in `suspicious_accounts` | **PASS** | `qa_results/qa.db` & `qa_summary.json` |
| PDF Report Generation, Encryption & Complaint Tracking | Encrypted ReportLab PDF starts with `%PDF-`, plaintext SHA-256 matches `report_sha256`, `verify-integrity` = `MATCH`, complaint status tracked manually (`CYB-QA-001`) | Verified end-to-end | **PASS** | `qa_results/qa_summary.json` |
| Victim Support, Guided Chatbot & Emergency Safety | Guided Q&A (`112`/`1930`/`1098`), Awareness Centre, Quick Exit | Verified in live browser | **PASS** | `qa_results/screenshots/06_mobile_emergency.png`, `07_guided_chatbot.png` |
| Responsive Viewports (`1440x900`, `1280x800`, `768x1024`, `390x844`) | Zero horizontal overflow across tested routes | `0` overflow issues across all 4 viewports | **PASS** | `qa_results/screenshots/06_mobile_emergency.png` |
| Multi-User Isolation (User B vs User A) | User B rejected on all 13 User A resource endpoints + `0` search results | All 14 cross-user checks isolated (`403`/`404` and `total=0`) | **PASS** | `qa_results/qa_summary.json` |

---

## 3. Environment & Cookie Finding During Live QA

- **Cross-Host `localhost` vs `127.0.0.1` Cookie Note**: During initial QA setup, opening the frontend on `http://localhost:5174` while pointing `VITE_API_BASE_URL` to `http://127.0.0.1:8001` caused Chromium to withhold `SameSite=Lax` session cookies across `localhost` ↔ `127.0.0.1` (different hostnames in Chromium's schemeful same-site model). Aligning both origins (`127.0.0.1:5174` with `127.0.0.1:8001`, or `localhost:5173` with `localhost:8000`) resolved session cookies cleanly.
- **Browser Console Telemetry**: `0` uncaught JS/React exceptions. Recorded HTTP status console logs (`401` on initial unauthenticated `/auth/me` check; `404` on `/summary` before summary generation) and `1` aborted `PATCH /auth/me` during immediate page reload after language toggle.

---

## 4. Automated Test, Build & Security Results

- **Backend Pytest (`python -m pytest -v`)**: **43 passed, 0 failed** (3 deprecation warnings).
- **Frontend TypeScript (`npm run typecheck`)**: **Passed (`0` errors)**.
- **Frontend Vitest (`npm run test`)**: **19 passed, 0 failed**.
- **Frontend Production Build (`npm run build`)**: **Succeeded** (`1649` modules transformed, built in `3.93s`).
- **Dependency Audit (`npm audit --omit=dev`)**: **0 vulnerabilities**.
- **Alembic Fresh Migration (`alembic upgrade head`)**: **Succeeded** cleanly on isolated `qa_results/qa.db`.

---

## 5. Remaining Blockers & Demonstration Readiness

1. **Blocked by Environment**: `tesseract.exe` image OCR cannot execute on this Windows host due to Windows Application Control (`An Application Control policy has blocked this file`), and Docker is not installed locally to test the Linux `tesseract-ocr` container.
2. **Not Tested Live**: PostgreSQL 16 runtime execution (`psql`/Docker absent locally).
3. **Demonstration Readiness**: **Ready for hackathon demonstration** using the running local servers (`http://localhost:5173/` and `http://127.0.0.1:8000/`). All core workflows—auth, First Login Complaint Preparation Checklist, incidents, encrypted evidence upload/download/SHA-256 verification, TXT extraction, metadata/EXIF (GPS excluded), local AI analysis/summaries, timeline, encrypted search, suspicious accounts, hash-chained audit trail, encrypted PDF reports, complaint tracking, Emergency Safety Mode, Guided FAQ, Awareness Centre, Quick Exit, and English/Hindi localization—are verified live.
