import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.evidence import get_storage_service
from app.api.v1.reporting import get_report_storage_service
from app.core.config import get_settings
from app.core.database import Base, get_db
from app.core.rate_limit import auth_rate_limiter, resend_rate_limiter
from app.main import app
from app.services import email_service
from app.services.private_storage_service import PrivateStorageService


class RecordingEmailService(email_service.EmailService):
    def __init__(self) -> None:
        self.sent: list[tuple[str, str]] = []

    def send_verification_email(self, recipient_email: str, raw_token: str) -> None:
        self.sent.append((recipient_email, raw_token))


@pytest.fixture()
def test_db():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _set_fk(dbapi_connection, _):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def fake_email_service():
    return RecordingEmailService()


@pytest.fixture()
def client(test_db, fake_email_service, monkeypatch, tmp_path):
    monkeypatch.setenv("EMAIL_VERIFICATION_REQUIRED", "true")
    get_settings.cache_clear()
    auth_rate_limiter.reset()
    resend_rate_limiter.reset()

    storage = PrivateStorageService(evidence_dir=str(tmp_path / "evidence"))
    report_storage = PrivateStorageService(evidence_dir=str(tmp_path / "reports"))

    def override_get_db():
        yield test_db

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_storage_service] = lambda: storage
    app.dependency_overrides[get_report_storage_service] = lambda: report_storage
    monkeypatch.setattr(
        "app.api.v1.auth.get_email_service", lambda: fake_email_service
    )

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()
    get_settings.cache_clear()
