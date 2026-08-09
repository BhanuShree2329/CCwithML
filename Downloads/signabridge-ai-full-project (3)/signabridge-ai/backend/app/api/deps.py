import uuid
from typing import Annotated

from fastapi import Depends, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_token
from app.db.models.user import User
from app.db.session import get_db
from app.repositories.user_repository import UserRepository
from app.services.analytics_service import AnalyticsService
from app.services.auth_service import AuthService
from app.services.camera_session_service import CameraSessionService
from app.services.dataset_service import DatasetService
from app.services.model_service import ModelService
from app.services.notification_service import NotificationService
from app.services.translation_service import TranslationService
from app.services.user_service import UserService

bearer_scheme = HTTPBearer(auto_error=False)

DbSession = Annotated[AsyncSession, Depends(get_db)]


async def get_current_user(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)] = None,
) -> User:
    if credentials is None:
        raise UnauthorizedError(detail="Missing bearer token.")
    try:
        payload = decode_token(credentials.credentials)
    except ValueError as exc:
        raise UnauthorizedError(detail="Invalid or expired token.") from exc

    if payload.get("type") != "access":
        raise UnauthorizedError(detail="Provided token is not an access token.")

    user = await UserRepository(db).get_with_role(uuid.UUID(payload["sub"]))
    if not user or not user.is_active:
        raise UnauthorizedError(detail="User not found or inactive.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(*allowed_roles: str):
    async def _guard(user: CurrentUser) -> User:
        if user.role.name not in allowed_roles:
            raise ForbiddenError(detail="You do not have permission to perform this action.")
        return user

    return _guard


require_admin = require_role("admin")


async def get_token_from_query(token: str | None = None) -> str | None:
    return token


# --- Service factories -------------------------------------------------------

def get_auth_service(db: DbSession) -> AuthService:
    return AuthService(db)


def get_user_service(db: DbSession) -> UserService:
    return UserService(db)


def get_translation_service(db: DbSession) -> TranslationService:
    return TranslationService(db)


def get_dataset_service(db: DbSession) -> DatasetService:
    return DatasetService(db)


def get_model_service(db: DbSession) -> ModelService:
    return ModelService(db)


def get_analytics_service(db: DbSession) -> AnalyticsService:
    return AnalyticsService(db)


def get_notification_service(db: DbSession) -> NotificationService:
    return NotificationService(db)


def get_camera_session_service(db: DbSession) -> CameraSessionService:
    return CameraSessionService(db)
