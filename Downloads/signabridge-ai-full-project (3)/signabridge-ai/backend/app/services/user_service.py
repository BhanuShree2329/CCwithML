import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import InvalidCredentialsError, NotFoundError
from app.core.security import hash_password, verify_password
from app.repositories.user_repository import RoleRepository, UserRepository
from app.schemas.user import ChangePasswordRequest, UpdateProfileRequest


class UserService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.users = UserRepository(session)
        self.roles = RoleRepository(session)

    async def get_profile(self, user_id: uuid.UUID):
        user = await self.users.get_with_role(user_id)
        if not user:
            raise NotFoundError(detail="User not found.")
        return user

    async def update_profile(self, user_id: uuid.UUID, payload: UpdateProfileRequest):
        user = await self.get_profile(user_id)
        if payload.name is not None:
            user.name = payload.name.strip()
        if payload.avatar_url is not None:
            user.avatar_url = payload.avatar_url
        await self.session.commit()
        return user

    async def change_password(self, user_id: uuid.UUID, payload: ChangePasswordRequest) -> None:
        user = await self.get_profile(user_id)
        if not verify_password(payload.old_password, user.password_hash):
            raise InvalidCredentialsError(detail="Old password is incorrect.")
        user.password_hash = hash_password(payload.new_password)
        await self.session.commit()

    async def list_users(self, offset: int, limit: int, role_name: str | None = None):
        return await self.users.list_paginated(offset, limit, role_name)

    async def update_role(self, user_id: uuid.UUID, role_name: str):
        user = await self.get_profile(user_id)
        role = await self.roles.get_by_name(role_name)
        if not role:
            raise NotFoundError(detail=f"Role '{role_name}' does not exist.")
        user.role_id = role.id
        user.role = role
        await self.session.commit()
        return user

    async def update_status(self, user_id: uuid.UUID, is_active: bool):
        user = await self.get_profile(user_id)
        user.is_active = is_active
        await self.session.commit()
        return user
