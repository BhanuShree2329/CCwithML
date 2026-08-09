from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.deps import CurrentUser, get_auth_service
from app.core.rate_limit import auth_rate_limiter
from app.schemas.auth import AuthResponse, AuthUser, LoginRequest, RefreshRequest, RegisterRequest, TokenPair
from app.schemas.common import Message
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])

AuthSvc = Annotated[AuthService, Depends(get_auth_service)]


@router.post("/register", response_model=AuthResponse, status_code=201, dependencies=[Depends(auth_rate_limiter)])
async def register(payload: RegisterRequest, service: AuthSvc):
    return await service.register(payload)


@router.post("/login", response_model=AuthResponse, dependencies=[Depends(auth_rate_limiter)])
async def login(payload: LoginRequest, service: AuthSvc):
    return await service.login(payload)


@router.post("/refresh", response_model=AuthResponse, dependencies=[Depends(auth_rate_limiter)])
async def refresh(payload: RefreshRequest, service: AuthSvc):
    return await service.refresh(payload.refresh_token)


@router.post("/logout", response_model=Message)
async def logout(user: CurrentUser, service: AuthSvc):
    await service.logout(user.id)
    return Message(detail="Logged out successfully.")


@router.get("/me", response_model=AuthUser)
async def me(user: CurrentUser):
    return AuthUser(id=user.id, name=user.name, email=user.email, role=user.role.name)
