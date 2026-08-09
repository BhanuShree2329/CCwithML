import uuid
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse

from app.api.deps import CurrentUser, get_translation_service
from app.schemas.common import Message, Page
from app.schemas.translation import ConversationDetailOut, ConversationOut, TranslationOut, TranslationUpdateRequest
from app.services.translation_service import TranslationService

router = APIRouter(prefix="/translations", tags=["Translation"])

TranslationSvc = Annotated[TranslationService, Depends(get_translation_service)]


@router.get("/", response_model=Page[TranslationOut])
async def list_translations(
    user: CurrentUser,
    service: TranslationSvc,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: str | None = None,
    favorite: bool | None = None,
    language: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
):
    items, total = await service.search(user.id, page, page_size, search, favorite, language, date_from, date_to)
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/export", response_class=PlainTextResponse)
async def export_translations(user: CurrentUser, service: TranslationSvc, format: str = "csv"):
    csv_data = await service.export_csv(user.id)
    return PlainTextResponse(content=csv_data, media_type="text/csv")


@router.get("/conversations", response_model=list[ConversationOut])
async def list_conversations(
    user: CurrentUser, service: TranslationSvc, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100)
):
    return await service.list_conversations(user.id, page, page_size)


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailOut)
async def get_conversation(conversation_id: uuid.UUID, user: CurrentUser, service: TranslationSvc):
    return await service.get_conversation(conversation_id, user.id)


@router.get("/{translation_id}", response_model=TranslationOut)
async def get_translation(translation_id: uuid.UUID, user: CurrentUser, service: TranslationSvc):
    return await service.get(translation_id, user.id)


@router.patch("/{translation_id}", response_model=TranslationOut)
async def update_translation(
    translation_id: uuid.UUID, payload: TranslationUpdateRequest, user: CurrentUser, service: TranslationSvc
):
    return await service.update(translation_id, user.id, payload)


@router.delete("/{translation_id}", response_model=Message)
async def delete_translation(translation_id: uuid.UUID, user: CurrentUser, service: TranslationSvc):
    await service.delete(translation_id, user.id)
    return Message(detail="Translation deleted.")
