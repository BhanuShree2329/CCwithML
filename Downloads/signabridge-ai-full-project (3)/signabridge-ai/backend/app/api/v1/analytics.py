from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_analytics_service, require_admin
from app.schemas.analytics import AnalyticsOverview, FrequencyPoint, SeriesPoint, UserStat
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/analytics", tags=["Analytics"], dependencies=[Depends(require_admin)])

AnalyticsSvc = Annotated[AnalyticsService, Depends(get_analytics_service)]


@router.get("/overview", response_model=AnalyticsOverview)
async def overview(service: AnalyticsSvc):
    return await service.overview()


@router.get("/usage", response_model=list[SeriesPoint])
async def usage(service: AnalyticsSvc, days: int = Query(30, ge=1, le=365)):
    points = await service.usage_series(days)
    return [SeriesPoint(period_date=p.period_date, value=float(p.value)) for p in points]


@router.get("/accuracy-trend", response_model=list[SeriesPoint])
async def accuracy_trend(service: AnalyticsSvc, days: int = Query(30, ge=1, le=365)):
    points = await service.accuracy_trend(days)
    return [SeriesPoint(period_date=p.period_date, value=float(p.value)) for p in points]


@router.get("/gesture-frequency", response_model=list[FrequencyPoint])
async def gesture_frequency(service: AnalyticsSvc, limit: int = Query(10, ge=1, le=50)):
    points = await service.gesture_frequency(limit)
    return [FrequencyPoint(label=p.dimension or "unknown", value=int(p.value)) for p in points]


@router.get("/word-frequency", response_model=list[FrequencyPoint])
async def word_frequency(service: AnalyticsSvc, limit: int = Query(10, ge=1, le=50)):
    points = await service.word_frequency(limit)
    return [FrequencyPoint(label=p.dimension or "unknown", value=int(p.value)) for p in points]


@router.get("/users", response_model=list[UserStat])
async def user_stats(service: AnalyticsSvc, limit: int = Query(20, ge=1, le=100)):
    return await service.user_stats(limit)
