# JANRAKSHAK — Dual Complaint Reporting System Test Report

**Date**: 2026-12-12  
**Scope**: `Option A: Report Anonymously` (`/report/anonymous`) & `Option B: Report & Track` (`/report/detailed`, `/complaints/track`, `/complaints/:complaintId`)

---

## 1. Implementation Summary

- **Database Model & Migration**:
  - Extended `ComplaintRecord` (`backend/app/models/reporting.py`) with nullable `user_id` and `incident_id`, `reporting_mode` (`"anonymous"` | `"identified"`), `tracking_enabled`, `incident_category`, `incident_datetime`, `platform_involved`, AES-256-GCM encrypted `complainant_info_encrypted`, `suspect_info_encrypted`, `financial_info_encrypted`, `evidence_attachment_ids`, and `duplicate_fingerprint`.
  - Applied Alembic migration `9b87894623ed_dual_complaint_reporting_system.py` cleanly while preserving all existing complaint records.
- **Backend Services & APIs**:
  - `ComplaintService` (`backend/app/services/complaint_service.py`): Added `create_anonymous_complaint`, `create_identified_complaint`, and `list_all_user_complaints`, plus AES-256-GCM encryption for all sensitive JSON blocks and anonymous attachment validation/encryption via `PrivateStorageService`.
  - `backend/app/api/v1/reporting.py`: Added `POST /api/v1/complaints/anonymous` (public, rate-limited), `POST /api/v1/complaints/identified` (authenticated), and `GET /api/v1/complaints` (authenticated), plus expanded statuses (`draft`, `prepared`, `submitted_externally`, `acknowledged`, `under_review`, `action_taken`, `resolved`, `closed`).
- **Frontend Pages & Localization**:
  - Created `ReportingMethodSelectionPage.tsx` (`/report`), `AnonymousComplaintPage.tsx` (`/report/anonymous`), `DetailedComplaintPage.tsx` (`/report/detailed`), and `ComplaintTrackingPage.tsx` (`/complaints/track`, `/complaints/:complaintId`).
  - Added full English (`en.json`) and everyday Hindi (`hi.json`) translations for both workflows, statuses, and privacy/official-portal distinctions.

---

## 2. Security & Privacy Verification

- **Anonymous Isolation**: Verified that `POST /api/v1/complaints/anonymous` stores `user_id=NULL`, `incident_id=NULL`, `complainant_info_encrypted=NULL`, and never stores cookies, JWTs, or IP addresses in `complaint_records`. Even when submitted by a logged-in user, anonymous records are never linked to `user_id` and are excluded from `GET /api/v1/complaints`.
- **Encryption at Rest**: Verified in DB inspection tests that `complainant_info_encrypted`, `suspect_info_encrypted`, and `financial_info_encrypted` never contain plaintext names or UTR numbers.
- **Cross-User Isolation**: Verified User B receives `404` when attempting to view or update User A's identified complaints.
- **Official Portal Distinction**: UI explicitly explains that on `cybercrime.gov.in`, anonymous reporting is specifically for online crimes against women and children, and that JANRAKSHAK's anonymous reporting preserves internal records without automatic government submission.

---

## 3. Automated & Live Test Results

- **Backend Pytest (`python -m pytest -v`)**: **45 passed, 0 failed** (including `test_dual_complaint_reporting.py`).
- **Frontend TypeScript (`npm run typecheck`)**: **Passed (`0` errors)**.
- **Frontend Vitest (`npm run test`)**: **22 passed, 0 failed** (including 3 new Dual Reporting unit/integration tests in `App.test.tsx`).
- **Frontend Production Build (`npm run build`)**: **Succeeded** (`1653` modules transformed, built in `2.88s`).
- **Dependency Audit (`npm audit --omit=dev`)**: **`0` vulnerabilities**.
- **Live Playwright E2E (`qa_results/test_dual_reporting_e2e.py`)**: **`DUAL_REPORTING_PLAYWRIGHT_PASSED`** — verified live `/report` selection, unauthenticated anonymous submission (`ANON-*`), authenticated detailed Financial Fraud submission (`CMP-*` with conditional UTR field), and manual tracking status update (`Submitted Externally`).

---

## 4. Limitations

- JANRAKSHAK does not integrate with or automatically submit complaints to `cybercrime.gov.in` APIs; users submit externally and update tracking statuses manually.
- Everyday Hindi translations for the dual reporting workflows have not yet undergone formal native-speaker review.
