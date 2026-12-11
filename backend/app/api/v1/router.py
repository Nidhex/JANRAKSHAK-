from fastapi import APIRouter
from .ai import router as ai_router
from .auth import router as auth_router
from .evidence import router as evidence_router
from .incidents import router as incidents_router
from .organization import router as organization_router
from .processing import router as processing_router
from .reporting import router as reporting_router
from .support import router as support_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(incidents_router)
api_router.include_router(evidence_router)
api_router.include_router(processing_router)
api_router.include_router(ai_router)
api_router.include_router(organization_router)
api_router.include_router(reporting_router)
api_router.include_router(support_router)
