from datetime import date, timedelta

from sqlalchemy import select

from app.db.models.analytics import AnalyticsSnapshot
from app.repositories.base import BaseRepository


class AnalyticsRepository(BaseRepository[AnalyticsSnapshot]):
    model = AnalyticsSnapshot

    async def series(self, metric_type: str, days: int = 30) -> list[AnalyticsSnapshot]:
        since = date.today() - timedelta(days=days)
        result = await self.session.execute(
            select(AnalyticsSnapshot)
            .where(AnalyticsSnapshot.metric_type == metric_type, AnalyticsSnapshot.period_date >= since)
            .order_by(AnalyticsSnapshot.period_date.asc())
        )
        return list(result.scalars().all())

    async def top_dimensions(self, metric_type: str, limit: int = 10) -> list[AnalyticsSnapshot]:
        result = await self.session.execute(
            select(AnalyticsSnapshot)
            .where(AnalyticsSnapshot.metric_type == metric_type)
            .order_by(AnalyticsSnapshot.value.desc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def upsert_point(self, metric_type: str, period_date: date, value: float, dimension: str | None = None) -> None:
        existing = await self.session.execute(
            select(AnalyticsSnapshot).where(
                AnalyticsSnapshot.metric_type == metric_type,
                AnalyticsSnapshot.period_date == period_date,
                AnalyticsSnapshot.dimension == dimension,
            )
        )
        row = existing.scalar_one_or_none()
        if row:
            row.value = value
        else:
            self.session.add(
                AnalyticsSnapshot(
                    metric_type=metric_type, period_date=period_date, value=value, dimension=dimension
                )
            )
        await self.session.flush()
