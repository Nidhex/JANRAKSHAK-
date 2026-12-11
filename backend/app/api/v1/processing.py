from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ...core.database import get_db
from ...models.user import User
from ...schemas.processing import (
    EvidenceMetadataResponse,
    ExtractedTextResponse,
    OCREditRequest,
    OCRRunRequest,
)
from ...services.metadata_service import MetadataExtractionService
from ...services.ocr_service import OCRService
from ...services.private_storage_service import PrivateStorageService
from ..deps import get_current_user
from .evidence import get_storage_service

router = APIRouter(tags=["OCR & Metadata"])


@router.post("/evidence/{evidence_id}/ocr", response_model=ExtractedTextResponse)
def run_ocr(
    evidence_id: str,
    payload: OCRRunRequest = OCRRunRequest(),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> ExtractedTextResponse:
    service = OCRService(db, storage)
    result = service.extract_text(
        evidence_id=evidence_id,
        user_id=current_user.id,
        language=payload.language,
    )
    return ExtractedTextResponse(**result)


@router.get("/evidence/{evidence_id}/ocr", response_model=ExtractedTextResponse)
def get_ocr(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> ExtractedTextResponse:
    service = OCRService(db, storage)
    result = service.get_extracted_text(
        evidence_id=evidence_id,
        user_id=current_user.id,
    )
    return ExtractedTextResponse(**result)


@router.patch("/evidence/{evidence_id}/ocr", response_model=ExtractedTextResponse)
def edit_ocr_text(
    evidence_id: str,
    payload: OCREditRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> ExtractedTextResponse:
    service = OCRService(db, storage)
    result = service.update_edited_text(
        evidence_id=evidence_id,
        user_id=current_user.id,
        edited_text=payload.edited_text,
    )
    return ExtractedTextResponse(**result)


@router.post(
    "/evidence/{evidence_id}/metadata",
    response_model=EvidenceMetadataResponse,
)
def extract_metadata(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> EvidenceMetadataResponse:
    service = MetadataExtractionService(db, storage)
    record = service.extract_metadata(
        evidence_id=evidence_id,
        user_id=current_user.id,
    )
    return EvidenceMetadataResponse.model_validate(record)


@router.get(
    "/evidence/{evidence_id}/metadata",
    response_model=EvidenceMetadataResponse,
)
def get_metadata(
    evidence_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    storage: PrivateStorageService = Depends(get_storage_service),
) -> EvidenceMetadataResponse:
    service = MetadataExtractionService(db, storage)
    record = service.get_metadata(
        evidence_id=evidence_id,
        user_id=current_user.id,
    )
    return EvidenceMetadataResponse.model_validate(record)
