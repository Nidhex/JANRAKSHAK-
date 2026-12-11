from datetime import datetime
from urllib.parse import quote
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...models.user import User
from ...schemas.evidence import (
    DuplicateCheckResponse,
    EvidenceDeleteResponse,
    EvidenceListResponse,
    EvidenceResponse,
    EvidenceUploadResponse,
    IntegrityVerifyResponse,
)
from ...services.evidence_service import EvidenceService
from ...services.private_storage_service import PrivateStorageService
from ..deps import get_current_user

router = APIRouter(tags=["Evidence"])


def get_storage_service() -> PrivateStorageService:
    return PrivateStorageService()


@router.post(
    "/incidents/{incident_id}/evidence",
    response_model=EvidenceUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_evidence(
    incident_id: str,
    files: list[UploadFile] = File(...),
    platform: str = Form(...),
    user_claimed_capture_at: datetime | None = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> EvidenceUploadResponse:
    service = EvidenceService(db, storage)
    return await service.upload_evidence(
        incident_id=incident_id,
        user_id=current_user.id,
        files=files,
        platform=platform,
        user_claimed_capture_at=user_claimed_capture_at,
    )


@router.get(
    "/incidents/{incident_id}/evidence",
    response_model=EvidenceListResponse,
)
def list_incident_evidence(
    incident_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> EvidenceListResponse:
    service = EvidenceService(db, storage)
    items = service.list_incident_evidence(
        incident_id=incident_id, user_id=current_user.id
    )
    return EvidenceListResponse(
        items=[EvidenceResponse.model_validate(i) for i in items],
        total=len(items),
    )


@router.post(
    "/incidents/{incident_id}/evidence/check-duplicate",
    response_model=DuplicateCheckResponse,
)
async def check_duplicate_evidence(
    incident_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> DuplicateCheckResponse:
    service = EvidenceService(db, storage)
    return await service.check_duplicate(
        incident_id=incident_id,
        user_id=current_user.id,
        upload_file=file,
    )


@router.get("/evidence/{evidence_id}", response_model=EvidenceResponse)
def get_evidence_details(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> EvidenceResponse:
    service = EvidenceService(db, storage)
    item = service.get_evidence(evidence_id=evidence_id, user_id=current_user.id)
    return EvidenceResponse.model_validate(item)


@router.get("/evidence/{evidence_id}/download")
def download_evidence(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> Response:
    service = EvidenceService(db, storage)
    ev, _ = service.get_file_for_access(
        evidence_id=evidence_id,
        user_id=current_user.id,
        action="EVIDENCE_DOWNLOADED",
    )
    plaintext = storage.read_decrypted_bytes(
        storage_key=ev.storage_key,
        encryption_version=ev.encryption_version,
        encryption_nonce=ev.encryption_nonce,
    )
    encoded_name = quote(ev.original_filename)
    return Response(
        content=plaintext,
        media_type=ev.mime_type,
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{encoded_name}",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.get("/evidence/{evidence_id}/preview")
def preview_evidence_image(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> Response:
    service = EvidenceService(db, storage)
    ev = service.get_evidence(evidence_id=evidence_id, user_id=current_user.id)
    if ev.evidence_type != "image" or ev.mime_type not in {"image/jpeg", "image/png"}:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Inline preview is only supported for validated image evidence.",
        )
    ev, _ = service.get_file_for_access(
        evidence_id=evidence_id,
        user_id=current_user.id,
        action="EVIDENCE_PREVIEWED",
    )
    plaintext = storage.read_decrypted_bytes(
        storage_key=ev.storage_key,
        encryption_version=ev.encryption_version,
        encryption_nonce=ev.encryption_nonce,
    )
    return Response(
        content=plaintext,
        media_type=ev.mime_type,
        headers={
            "Content-Disposition": "inline",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.post(
    "/evidence/{evidence_id}/verify-integrity",
    response_model=IntegrityVerifyResponse,
)
def verify_evidence_integrity(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> IntegrityVerifyResponse:
    service = EvidenceService(db, storage)
    return service.verify_integrity(
        evidence_id=evidence_id, user_id=current_user.id
    )


@router.delete("/evidence/{evidence_id}", response_model=EvidenceDeleteResponse)
def delete_evidence(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> EvidenceDeleteResponse:
    service = EvidenceService(db, storage)
    ev = service.delete_evidence(evidence_id=evidence_id, user_id=current_user.id)
    return EvidenceDeleteResponse(
        id=ev.id,
        deleted=True,
        message="Evidence marked as deleted in your active workspace. An audit record has been preserved.",
    )
