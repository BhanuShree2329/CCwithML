import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.exceptions import AlreadyExistsError, InvalidCredentialsError, NotFoundError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.db.models.user import RefreshToken, User
from app.repositories.user_repository import RefreshTokenRepository, RoleRepository, UserRepository
from app.schemas.auth import AuthResponse, AuthUser, LoginRequest, RegisterRequest


class AuthService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.users = UserRepository(session)
        self.roles = RoleRepository(session)
        self.refresh_tokens = RefreshTokenRepository(session)

    async def _issue_tokens(self, user: User) -> tuple[str, str]:
        access = create_access_token(str(user.id), user.role.name)
        refresh = create_refresh_token(str(user.id))
        token_row = RefreshToken(
            user_id=user.id,
            token_hash=hash_token(refresh),
            expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
            created_at=datetime.now(timezone.utc),
        )
        self.session.add(token_row)
        await self.session.flush()
        return access, refresh

    async def register(self, payload: RegisterRequest) -> AuthResponse:
        existing = await self.users.get_by_email(payload.email)
        if existing:
            raise AlreadyExistsError(detail="An account with this email already exists.")

        role = await self.roles.get_by_name("user")
        if role is None:
            raise NotFoundError(detail="Default 'user' role is not seeded.")

        user = User(
            name=payload.name.strip(),
            email=payload.email.lower(),
            password_hash=hash_password(payload.password),
            role_id=role.id,
        )
        user = await self.users.create(user)
        user.role = role

        access, refresh = await self._issue_tokens(user)
        await self.session.commit()
        return AuthResponse(
            access_token=access,
            refresh_token=refresh,
            user=AuthUser(id=user.id, name=user.name, email=user.email, role=role.name),
        )

    async def login(self, payload: LoginRequest) -> AuthResponse:
        user = await self.users.get_by_email(payload.email)
        if not user or not verify_password(payload.password, user.password_hash):
            raise InvalidCredentialsError(detail="Invalid email or password.")
        if not user.is_active:
            raise InvalidCredentialsError(detail="This account has been deactivated.")

        user.last_login_at = datetime.now(timezone.utc)
        access, refresh = await self._issue_tokens(user)
        await self.session.commit()
        return AuthResponse(
            access_token=access,
            refresh_token=refresh,
            user=AuthUser(id=user.id, name=user.name, email=user.email, role=user.role.name),
        )

    async def refresh(self, refresh_token: str) -> AuthResponse:
        try:
            payload = decode_token(refresh_token)
        except ValueError as exc:
            raise InvalidCredentialsError(detail="Invalid or expired refresh token.") from exc

        if payload.get("type") != "refresh":
            raise InvalidCredentialsError(detail="Provided token is not a refresh token.")

        token_row = await self.refresh_tokens.get_by_hash(hash_token(refresh_token))
        if not token_row or token_row.revoked_at is not None:
            raise InvalidCredentialsError(detail="Refresh token has been revoked.")
        if token_row.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
            raise InvalidCredentialsError(detail="Refresh token has expired.")

        user = await self.users.get_with_role(uuid.UUID(payload["sub"]))
        if not user or not user.is_active:
            raise InvalidCredentialsError(detail="User not found or inactive.")

        # rotate: revoke old, issue new pair
        token_row.revoked_at = datetime.now(timezone.utc)
        access, new_refresh = await self._issue_tokens(user)
        await self.session.commit()
        return AuthResponse(
            access_token=access,
            refresh_token=new_refresh,
            user=AuthUser(id=user.id, name=user.name, email=user.email, role=user.role.name),
        )

    async def logout(self, user_id: uuid.UUID) -> None:
        await self.refresh_tokens.revoke_all_for_user(user_id)
        await self.session.commit()
