import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, Field

from app.schemas.common import ORMBase


class UserProfile(ORMBase):
    id: uuid.UUID
    name: str
    email: EmailStr
    role: str
    avatar_url: str | None = None
    is_active: bool
    is_verified: bool
    last_login_at: datetime | None = None
    created_at: datetime


class UpdateProfileRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = None


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UpdateUserRoleRequest(BaseModel):
    role: str = Field(pattern="^(admin|user)$")


class UpdateUserStatusRequest(BaseModel):
    is_active: bool
