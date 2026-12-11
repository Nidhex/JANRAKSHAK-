# JANRAKSHAK Production Deployment Guide

This guide describes how to deploy JANRAKSHAK safely in a production environment using Docker Compose (or any equivalent container/VM platform).

---

## 1. Environment Secrets & Configuration

Never commit `.env` files or secrets to Git. Generate strong random keys outside the repository:

- **`JWT_SECRET_KEY`**: Minimum 32+ random characters (e.g., `openssl rand -hex 32`).
- **`EVIDENCE_ENCRYPTION_KEY`**: 32-byte base64-encoded AES-256-GCM key (`python -c "import os,base64; print(base64.b64encode(os.urandom(32)).decode())"`).
- **`AUDIT_HMAC_KEY`**: 32+ byte random key for HMAC-SHA256 audit log chaining.
- **`POSTGRES_PASSWORD`**: Strong database password.

Production settings enforced by `backend/app/core/config.py` (`APP_ENV=production`):
- `DEBUG=false`
- `COOKIE_SECURE=true` (requires HTTPS termination)
- `COOKIE_SAMESITE=lax`
- `CORS_ORIGINS` set strictly to your production frontend origin(s), never `*`
- OpenAPI/Swagger endpoints (`/docs`, `/redoc`, `/openapi.json`) automatically disabled when `APP_ENV=production`.

---

## 2. Database (PostgreSQL)

- Production uses PostgreSQL 16 (`DATABASE_URL=postgresql+psycopg://janrakshak:<password>@db:5432/janrakshak`).
- Migrations are managed by Alembic (`python -m alembic upgrade head`), which runs automatically on backend container startup.
- **Note**: Local QA verified fresh Alembic migrations on SQLite; PostgreSQL runtime compatibility is configured via SQLAlchemy 2.x + `psycopg[binary]` and `docker-compose.yml`, and should be smoke-tested against a live PostgreSQL instance in staging before go-live.

---

## 3. Private Evidence & Report Storage

- Original evidence (`storage/evidence/`), derived artifacts (`storage/derived/`), and generated PDF reports (`storage/reports/`) are stored outside any web root using UUID physical filenames.
- Files and sensitive database text fields are encrypted at rest with AES-256-GCM (`EncryptionService`).
- Mount durable, private persistent storage (`janrakshak_storage` volume in `docker-compose.yml`). Never use ephemeral container storage.

---

## 4. Encryption Key Backup & Recovery

- **CRITICAL**: Do not rotate `EVIDENCE_ENCRYPTION_KEY` blindly—existing encrypted files and extracted text require the key used to encrypt them.
- Back up `EVIDENCE_ENCRYPTION_KEY` and `AUDIT_HMAC_KEY` in a secure, offline secrets vault (separate from database and storage backups).
- Test restore procedures in staging by restoring both `janrakshak_pgdata` + `janrakshak_storage` alongside the backed-up `EVIDENCE_ENCRYPTION_KEY` and verifying `POST /api/v1/evidence/{id}/verify-integrity` returns `MATCH`.

---

## 5. HTTPS, Reverse Proxy & Health Checks

- Terminate TLS/HTTPS at your load balancer or reverse proxy (e.g., Caddy, Nginx, or cloud ingress) and forward `X-Forwarded-Proto: https`.
- Health check: `GET /health` (returns `200 OK`).
- Readiness check: `GET /ready` (verifies database `SELECT 1` connectivity).

---

## 6. Docker Compose Staging / Production Launch

```bash
# 1. Create .env with POSTGRES_PASSWORD, JWT_SECRET_KEY, EVIDENCE_ENCRYPTION_KEY, AUDIT_HMAC_KEY
# 2. Build and start services
docker compose up -d --build

# 3. Verify health
curl -fsS http://localhost:8080/api/v1/support/resources
```

---

## 7. Rollback Procedure

1. Stop application containers (`docker compose stop backend frontend`).
2. Restore the pre-upgrade PostgreSQL dump (`pg_restore`) and `janrakshak_storage` snapshot if a migration or schema change is being rolled back.
3. Redeploy the previous container image tag and verify `/health` and `/ready`.
