from fastapi import APIRouter

from app.api.v1 import analytics, auth, camera, datasets, models, notifications, translations, users

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(camera.router)
api_router.include_router(translations.router)
api_router.include_router(datasets.router)
api_router.include_router(models.router)
api_router.include_router(analytics.router)
api_router.include_router(notifications.router)
