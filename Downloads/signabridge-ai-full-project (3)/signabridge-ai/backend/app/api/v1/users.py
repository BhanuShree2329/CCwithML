from typing import Annotated
import uuid

from fastapi import APIRouter, Depends, Query

from app.api.deps import CurrentUser, get_user_service, require_admin
from app.schemas.common import Message
from app.schemas.user import (
    ChangePasswordRequest,
    UpdateProfileRequest,
    UpdateUserRoleRequest,
    UpdateUserStatusRequest,
    UserProfile,
)
from app.services.user_service import UserService

router = APIRouter(prefix="/users", tags=["User Management"])

UserSvc = Annotated[UserService, Depends(get_user_service)]


@router.get("/me/profile", response_model=UserProfile)
async def get_my_profile(user: CurrentUser, service: UserSvc):
    return await service.get_profile(user.id)


@router.patch("/me/profile", response_model=UserProfile)
async def update_my_profile(payload: UpdateProfileRequest, user: CurrentUser, service: UserSvc):
    return await service.update_profile(user.id, payload)


@router.post("/me/change-password", response_model=Message)
async def change_password(payload: ChangePasswordRequest, user: CurrentUser, service: UserSvc):
    await service.change_password(user.id, payload)
    return Message(detail="Password changed successfully.")


@router.get("/", response_model=list[UserProfile], dependencies=[Depends(require_admin)])
async def list_users(
    service: UserSvc,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    role: str | None = None,
):
    offset = (page - 1) * page_size
    return await service.list_users(offset, page_size, role)


@router.patch("/{user_id}/role", response_model=UserProfile, dependencies=[Depends(require_admin)])
async def update_user_role(user_id: uuid.UUID, payload: UpdateUserRoleRequest, service: UserSvc):
    return await service.update_role(user_id, payload.role)


@router.patch("/{user_id}/status", response_model=UserProfile, dependencies=[Depends(require_admin)])
async def update_user_status(user_id: uuid.UUID, payload: UpdateUserStatusRequest, service: UserSvc):
    return await service.update_status(user_id, payload.is_active)
