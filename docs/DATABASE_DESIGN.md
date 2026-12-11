# Database Design — JANRAKSHAK

**ORM**: SQLAlchemy 2.x  
**Development DB**: SQLite  
**Production Target**: PostgreSQL (all types, constraints, and indexes are designed for cross-compatibility)

---

## 1. Design Principles & Invariants

1. **Strict Per-User Isolation**: Every domain table either has a direct `user_id` foreign key or is owned via `incident_id -> Incident.user_id`. All queries must filter by the authenticated `user_id`.
2. **Original vs. Derived Separation**: Original file metadata and `sha256_hash` live in `Evidence`, while extracted dimensions/EXIF live in `EvidenceMetadata` and OCR text lives in `ExtractedText`.
3. **AI Suggestion vs. User Confirmation**: `EvidenceCategory` explicitly separates `source` (`ai_suggested` | `local_heuristic` | `user_manual`) from `confirmation_status` (`pending` | `confirmed` | `rejected`).
4. **Append-Only Hash-Chained Audit Trail**: `AuditEvent` records are insert-only at the application layer. Each row stores `previous_hash` and `event_hash` (SHA-256 of canonical event fields + `previous_hash`).
5. **UUID Primary Keys**: All entities use string-compatible UUIDs (`CHAR(36)` / PostgreSQL `UUID`) to prevent enumeration attacks.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Incident : owns
    User ||--o{ Evidence : owns
    User ||--o{ AuditEvent : triggers
    Incident ||--o{ Evidence : contains
    Incident ||--o{ TimelineEvent : has
    Incident ||--o{ SuspiciousAccount : tracks
    Incident ||--o{ GeneratedReport : produces
    Incident ||--o{ ComplaintRecord : has
    Evidence ||--o| EvidenceMetadata : has
    Evidence ||--o| ExtractedText : has
    Evidence ||--o{ EvidenceCategory : tagged_with
    Evidence ||--o{ TimelineEvent : referenced_by

    User {
        uuid id PK
        string email UK
        string password_hash
        string full_name
        boolean external_ai_consent
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    Incident {
        uuid id PK
        uuid user_id FK
        string title
        text description
        string status
        string severity_level
        datetime incident_started_at
        datetime created_at
        datetime updated_at
    }

    Evidence {
        uuid id PK
        uuid incident_id FK
        uuid user_id FK
        string original_filename
        string stored_filename
        string storage_path
        string mime_type
        bigint file_size_bytes
        string sha256_hash
        datetime captured_at_claimed
        datetime uploaded_at
        boolean is_deleted
    }

    EvidenceMetadata {
        uuid id PK
        uuid evidence_id FK
        int image_width
        int image_height
        string file_format
        json exif_summary_json
        datetime extracted_at
    }

    ExtractedText {
        uuid id PK
        uuid evidence_id FK
        text raw_ocr_text
        text edited_text
        float ocr_confidence
        string ocr_engine
        string language_code
        datetime extracted_at
        datetime updated_at
    }

    EvidenceCategory {
        uuid id PK
        uuid evidence_id FK
        string category_name
        string severity_suggestion
        string source
        string confirmation_status
        float confidence_score
        text rationale
        datetime confirmed_at
        datetime created_at
    }

    TimelineEvent {
        uuid id PK
        uuid incident_id FK
        uuid evidence_id FK
        string event_type
        string title
        text description
        datetime event_timestamp
        datetime created_at
    }

    SuspiciousAccount {
        uuid id PK
        uuid incident_id FK
        string platform
        string handle_or_username
        string profile_url
        text notes
        datetime first_seen_at
        datetime created_at
    }

    AuditEvent {
        uuid id PK
        uuid user_id FK
        uuid incident_id FK
        string entity_type
        uuid entity_id
        string action
        json details_json
        string previous_hash
        string event_hash
        datetime created_at
    }

    GeneratedReport {
        uuid id PK
        uuid incident_id FK
        uuid user_id FK
        string report_filename
        string storage_path
        string report_sha256
        string report_format
        datetime generated_at
    }

    ComplaintRecord {
        uuid id PK
        uuid incident_id FK
        uuid user_id FK
        string target_portal
        string reference_number
        string status
        text draft_narrative
        datetime submitted_at
        datetime created_at
        datetime updated_at
    }
```

---

## 3. Detailed Schema Specification

### 3.1 `User`
| Field | Type (SQLite / PostgreSQL) | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` / `CHAR(36)` | `PRIMARY KEY` | Unique user identifier |
| `email` | `VARCHAR(255)` | `NOT NULL, UNIQUE` | Normalized lowercase email |
| `email_verified` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Whether email ownership has been verified |
| `email_verified_at` | `TIMESTAMP` | `NULL` | UTC timestamp of email verification |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Argon2id/bcrypt hash |
| `full_name` | `VARCHAR(150)` | `NOT NULL` | Display name |
| `external_ai_consent` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Explicit opt-in for external text-only AI |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | Account active flag |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC creation timestamp |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | UTC last update timestamp |

**Indexes**: `idx_users_email` (unique on `email`).

---

### 3.2 `Incident`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Unique incident ID |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Owner user |
| `title` | `VARCHAR(200)` | `NOT NULL` | Short incident title |
| `description` | `TEXT` | `NULL` | User narrative / context |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'active'` | `active`, `archived` |
| `severity_level` | `VARCHAR(30)` | `NULL` | User-assigned (`low`, `medium`, `high`, `critical`) |
| `incident_started_at` | `TIMESTAMP` | `NULL` | User-reported start date |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC creation time |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | UTC update time |

**Relationships**: Belongs to `User`; has many `Evidence`, `TimelineEvent`, `SuspiciousAccount`, `GeneratedReport`, `ComplaintRecord`.  
**Indexes**: `idx_incidents_user_status` (`user_id`, `status`).

---

### 3.3 `Evidence`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Unique evidence ID |
| `incident_id` | `UUID` | `NOT NULL, FK -> Incident.id ON DELETE CASCADE` | Parent incident |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Owner user (denormalized for fast auth checks) |
| `original_filename` | `VARCHAR(255)` | `NOT NULL` | Sanitized display name |
| `stored_filename` | `VARCHAR(255)` | `NOT NULL` | UUID-based filename on disk |
| `storage_path` | `VARCHAR(500)` | `NOT NULL` | Relative path inside `storage/evidence/` |
| `mime_type` | `VARCHAR(100)` | `NOT NULL` | Verified MIME type |
| `file_size_bytes` | `BIGINT` | `NOT NULL` | File size in bytes |
| `sha256_hash` | `CHAR(64)` | `NOT NULL` | Hex-encoded SHA-256 digest |
| `captured_at_claimed` | `TIMESTAMP` | `NULL` | User-entered capture date (explicitly labeled as user-claimed) |
| `uploaded_at` | `TIMESTAMP` | `NOT NULL` | UTC ingestion timestamp |
| `is_deleted` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Soft-delete flag |

**Indexes**: `idx_evidence_incident` (`incident_id`), `idx_evidence_user_hash` (`user_id`, `sha256_hash`).

---

### 3.4 `EvidenceMetadata`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Metadata record ID |
| `evidence_id` | `UUID` | `NOT NULL, UNIQUE, FK -> Evidence.id ON DELETE CASCADE` | 1:1 with `Evidence` |
| `image_width` | `INTEGER` | `NULL` | Width in pixels (if image) |
| `image_height` | `INTEGER` | `NULL` | Height in pixels (if image) |
| `file_format` | `VARCHAR(50)` | `NULL` | Detected format (e.g., `PNG`, `JPEG`) |
| `exif_summary_json` | `JSON` | `NULL` | Sanitized subset of safe EXIF tags |
| `extracted_at` | `TIMESTAMP` | `NOT NULL` | UTC extraction timestamp |

**Indexes**: `idx_metadata_evidence` (unique on `evidence_id`).

---

### 3.5 `ExtractedText`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Extracted text ID |
| `evidence_id` | `UUID` | `NOT NULL, UNIQUE, FK -> Evidence.id ON DELETE CASCADE` | 1:1 with `Evidence` |
| `raw_ocr_text` | `TEXT` | `NOT NULL, DEFAULT ''` | Unmodified Tesseract output |
| `edited_text` | `TEXT` | `NULL` | User-corrected text |
| `ocr_confidence` | `FLOAT` | `NULL` | Average OCR confidence (0–100) |
| `ocr_engine` | `VARCHAR(50)` | `NOT NULL, DEFAULT 'tesseract'` | Engine identifier |
| `language_code` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'eng'` | OCR language code |
| `extracted_at` | `TIMESTAMP` | `NOT NULL` | UTC extraction timestamp |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | UTC last user edit timestamp |

**Indexes**: `idx_extracted_text_evidence` (unique on `evidence_id`).

---

### 3.6 `EvidenceCategory`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Category tag ID |
| `evidence_id` | `UUID` | `NOT NULL, FK -> Evidence.id ON DELETE CASCADE` | Parent evidence |
| `category_name` | `VARCHAR(100)` | `NOT NULL` | e.g., `harassment`, `threat`, `doxxing`, `impersonation` |
| `severity_suggestion` | `VARCHAR(30)` | `NULL` | `low`, `medium`, `high` |
| `source` | `VARCHAR(30)` | `NOT NULL` | `local_heuristic`, `ai_suggested`, `user_manual` |
| `confirmation_status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'pending'` | `pending`, `confirmed`, `rejected` |
| `confidence_score` | `FLOAT` | `NULL` | Model/heuristic confidence (0.0–1.0) |
| `rationale` | `TEXT` | `NULL` | Short non-legal explanation |
| `confirmed_at` | `TIMESTAMP` | `NULL` | Timestamp of user confirmation |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC creation timestamp |

**Indexes**: `idx_category_evidence_status` (`evidence_id`, `confirmation_status`).

---

### 3.7 `TimelineEvent`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Event ID |
| `incident_id` | `UUID` | `NOT NULL, FK -> Incident.id ON DELETE CASCADE` | Parent incident |
| `evidence_id` | `UUID` | `NULL, FK -> Evidence.id ON DELETE SET NULL` | Optional linked evidence |
| `event_type` | `VARCHAR(40)` | `NOT NULL` | `evidence_added`, `manual_note`, `report_filed` |
| `title` | `VARCHAR(200)` | `NOT NULL` | Short event summary |
| `description` | `TEXT` | `NULL` | Detailed description |
| `event_timestamp` | `TIMESTAMP` | `NOT NULL` | Chronological ordering timestamp |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC record creation time |

**Indexes**: `idx_timeline_incident_time` (`incident_id`, `event_timestamp`).

---

### 3.8 `SuspiciousAccount`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Record ID |
| `incident_id` | `UUID` | `NOT NULL, FK -> Incident.id ON DELETE CASCADE` | Parent incident |
| `platform` | `VARCHAR(80)` | `NOT NULL` | e.g., `Instagram`, `X`, `WhatsApp`, `Telegram` |
| `handle_or_username` | `VARCHAR(150)` | `NOT NULL` | Username, handle, or phone/ID |
| `profile_url` | `VARCHAR(500)` | `NULL` | Optional URL |
| `notes` | `TEXT` | `NULL` | User observations |
| `first_seen_at` | `TIMESTAMP` | `NULL` | Optional first-seen date |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC creation timestamp |

**Indexes**: `idx_suspicious_incident` (`incident_id`), `idx_suspicious_handle` (`platform`, `handle_or_username`).

---

### 3.9 `AuditEvent` (Append-Only, Hash-Chained)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Audit event ID |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Acting user |
| `incident_id` | `UUID` | `NULL, FK -> Incident.id ON DELETE SET NULL` | Related incident (if applicable) |
| `entity_type` | `VARCHAR(50)` | `NOT NULL` | e.g., `evidence`, `incident`, `report` |
| `entity_id` | `UUID` | `NOT NULL` | Target record ID |
| `action` | `VARCHAR(60)` | `NOT NULL` | e.g., `EVIDENCE_UPLOADED`, `INTEGRITY_VERIFIED` |
| `details_json` | `JSON` | `NULL` | Structured non-sensitive metadata |
| `previous_hash` | `CHAR(64)` | `NOT NULL` | `event_hash` of previous audit row (`0`x64 for genesis) |
| `event_hash` | `CHAR(64)` | `NOT NULL, UNIQUE` | SHA-256 of canonical event payload + `previous_hash` |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC timestamp |

**Constraints**: Application repository exposes `append()` and `list()` only—no `update()` or `delete()` methods.  
**Indexes**: `idx_audit_user_created` (`user_id`, `created_at`), `idx_audit_incident` (`incident_id`, `created_at`).

---

### 3.10 `GeneratedReport`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Report ID |
| `incident_id` | `UUID` | `NOT NULL, FK -> Incident.id ON DELETE CASCADE` | Parent incident |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Owner user |
| `report_filename` | `VARCHAR(255)` | `NOT NULL` | Display filename |
| `storage_path` | `VARCHAR(500)` | `NOT NULL` | Path inside `storage/reports/` |
| `report_sha256` | `CHAR(64)` | `NOT NULL` | SHA-256 of generated PDF |
| `report_format` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'pdf'` | `pdf` (future: `zip`) |
| `generated_at` | `TIMESTAMP` | `NOT NULL` | UTC generation timestamp |

**Indexes**: `idx_report_incident` (`incident_id`, `generated_at`).

---

### 3.11 `ComplaintRecord`
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Complaint record ID |
| `incident_id` | `UUID` | `NOT NULL, FK -> Incident.id ON DELETE CASCADE` | Parent incident |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Owner user |
| `target_portal` | `VARCHAR(150)` | `NOT NULL` | e.g., `National Cyber Crime Reporting Portal` |
| `reference_number` | `VARCHAR(120)` | `NULL` | User-entered external acknowledgment ID |
| `status` | `VARCHAR(40)` | `NOT NULL, DEFAULT 'draft'` | `draft`, `submitted`, `under_review`, `closed` |
| `draft_narrative` | `TEXT` | `NULL` | Prepared complaint summary |
| `submitted_at` | `TIMESTAMP` | `NULL` | User-recorded submission timestamp |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC creation timestamp |
| `updated_at` | `TIMESTAMP` | `NOT NULL` | UTC update timestamp |

**Indexes**: `idx_complaint_incident` (`incident_id`), `idx_complaint_user` (`user_id`).

---

## 4. Phase 00 Review Security & Auditability Extensions

The following supporting tables/extensions are documented for implementation in Phase 02+ to strengthen session revocation, consent auditability, and audit-chain integrity:

### 4.1 `RevokedToken` (Persistent JWT Revocation Storage)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Revocation record ID |
| `jti` | `VARCHAR(64)` | `NOT NULL, UNIQUE` | JWT unique token identifier |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Token owner |
| `revoked_at` | `TIMESTAMP` | `NOT NULL` | UTC revocation timestamp |
| `expires_at` | `TIMESTAMP` | `NOT NULL` | Original JWT expiry (used for scheduled cleanup) |

**Indexes**: `idx_revoked_jti` (unique on `jti`), `idx_revoked_expires` (`expires_at`).

### 4.2 `AIConsentRecord` (Auditable AI Consent & Withdrawal History)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Consent record ID |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Consenting user |
| `scope` | `VARCHAR(80)` | `NOT NULL` | e.g., `external_text_analysis` |
| `status` | `VARCHAR(30)` | `NOT NULL` | `granted` \| `withdrawn` |
| `policy_version` | `VARCHAR(30)` | `NOT NULL` | Privacy/AI policy version presented to user |
| `recorded_at` | `TIMESTAMP` | `NOT NULL` | UTC timestamp of grant or withdrawal |

### 4.3 `EmailVerificationToken` (Hashed Single-Use Email Verification)
| Field | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | Token record ID |
| `user_id` | `UUID` | `NOT NULL, FK -> User.id ON DELETE CASCADE` | Target user |
| `token_hash` | `VARCHAR(64)` | `NOT NULL, UNIQUE` | SHA-256 hex hash of verification token |
| `expires_at` | `TIMESTAMP` | `NOT NULL` | Expiry timestamp |
| `consumed_at` | `TIMESTAMP` | `NULL` | Timestamp when verified |
| `invalidated_at` | `TIMESTAMP` | `NULL` | Timestamp if superseded by resend |
| `created_at` | `TIMESTAMP` | `NOT NULL` | UTC creation timestamp |

**Indexes**: `idx_email_verif_token_hash` (unique on `token_hash`), `idx_email_verif_user` (`user_id`).
