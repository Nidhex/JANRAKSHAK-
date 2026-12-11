import base64
import os
import secrets
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QA_DIR = ROOT / "qa_results"
BACKEND_DIR = ROOT / "backend"
sys.path.insert(0, str(BACKEND_DIR))

os.environ["DATABASE_URL"] = f"sqlite:///{(QA_DIR / 'qa.db').as_posix()}"
os.environ["STORAGE_ROOT"] = str(QA_DIR / "storage")
os.environ["EVIDENCE_STORAGE_DIR"] = str(QA_DIR / "storage" / "evidence")
os.environ["DERIVED_STORAGE_DIR"] = str(QA_DIR / "storage" / "derived")
os.environ["REPORTS_STORAGE_DIR"] = str(QA_DIR / "storage" / "reports")
os.environ["CORS_ORIGINS"] = "http://localhost:5174,http://127.0.0.1:5174"
os.environ["FRONTEND_URL"] = "http://localhost:5174"
os.environ["EVIDENCE_ENCRYPTION_KEY"] = base64.b64encode(secrets.token_bytes(32)).decode("ascii")
os.environ["AUDIT_HMAC_KEY"] = secrets.token_hex(32)
os.environ["JWT_SECRET_KEY"] = secrets.token_hex(32)

import uvicorn  # noqa: E402

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="127.0.0.1", port=8001, log_level="info")
