from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=10, max_length=128)


class RegisterResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    email_verified: bool
    email_verification_required: bool
    message: str


class VerifyEmailRequest(BaseModel):
    token: str = Field(..., min_length=10, max_length=256)


class VerifyEmailResponse(BaseModel):
    message: str
    email_verified: bool


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: EmailStr
    email_verified: bool
    email_verified_at: datetime | None = None
    external_ai_consent: bool
    preferred_language: str = "en"
    complaint_checklist_seen: bool = False
    created_at: datetime
    updated_at: datetime


class LoginResponse(BaseModel):
    message: str
    user: UserProfileResponse


class UpdateProfileRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=150)
    external_ai_consent: bool | None = None
    preferred_language: Literal["en", "hi"] | None = None
    complaint_checklist_seen: bool | None = None
    consent_scope: str = Field(default="external_text_analysis", min_length=1, max_length=80)


class AIConsentRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    action: str
    scope: str
    policy_version: str
    created_at: datetime


class AIConsentHistoryResponse(BaseModel):
    items: list[AIConsentRecordResponse]


class MessageResponse(BaseModel):
    message: str
