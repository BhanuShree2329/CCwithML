import asyncio

from app.core.config import settings
from app.core.security import hash_password
from app.db.models.user import User
from app.db.session import AsyncSessionLocal
from app.repositories.user_repository import RoleRepository, UserRepository


async def seed_admin() -> None:
    async with AsyncSessionLocal() as session:
        users = UserRepository(session)
        roles = RoleRepository(session)

        existing = await users.get_by_email(settings.DEFAULT_ADMIN_EMAIL)
        if existing:
            print(f"Admin already exists: {settings.DEFAULT_ADMIN_EMAIL}")
            return

        admin_role = await roles.get_by_name("admin")
        if not admin_role:
            print("Role 'admin' not found. Run migrations first (they seed default roles).")
            return

        admin = User(
            name=settings.DEFAULT_ADMIN_NAME,
            email=settings.DEFAULT_ADMIN_EMAIL.lower(),
            password_hash=hash_password(settings.DEFAULT_ADMIN_PASSWORD),
            role_id=admin_role.id,
            is_active=True,
            is_verified=True,
        )
        session.add(admin)
        await session.commit()
        print(f"Created default admin: {settings.DEFAULT_ADMIN_EMAIL}")


if __name__ == "__main__":
    asyncio.run(seed_admin())
