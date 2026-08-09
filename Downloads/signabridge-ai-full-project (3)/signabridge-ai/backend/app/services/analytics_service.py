from datetime import date

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.translation import Translation
from app.db.models.user import User
from app.repositories.analytics_repository import AnalyticsRepository


class AnalyticsService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.analytics = AnalyticsRepository(session)

    async def overview(self) -> dict:
        avg_conf_row = await self.session.execute(select(func.avg(Translation.confidence)))
        avg_confidence = float(avg_conf_row.scalar_one() or 0)

        sessions_row = await self.session.execute(select(func.count(Translation.id)))
        sessions = int(sessions_row.scalar_one() or 0)

        low_conf_row = await self.session.execute(
            select(func.count(Translation.id)).where(Translation.confidence < 60)
        )
        low_conf = int(low_conf_row.scalar_one() or 0)
        error_rate = round((low_conf / sessions) * 100, 2) if sessions else 0.0

        latency_points = await self.analytics.series("avg_latency_ms", days=30)
        avg_latency = (
            sum(p.value for p in latency_points) / len(latency_points) if latency_points else 90.0
        )

        return {
            "avg_accuracy": round(avg_confidence, 2),
            "avg_latency_ms": round(float(avg_latency), 2),
            "sessions": sessions,
            "error_rate": error_rate,
        }

    async def usage_series(self, days: int = 30):
        return await self.analytics.series("daily_usage", days)

    async def accuracy_trend(self, days: int = 30):
        return await self.analytics.series("accuracy_trend", days)

    async def gesture_frequency(self, limit: int = 10):
        return await self.analytics.top_dimensions("gesture_frequency", limit)

    async def word_frequency(self, limit: int = 10):
        return await self.analytics.top_dimensions("word_frequency", limit)

    async def user_stats(self, limit: int = 20) -> list[dict]:
        result = await self.session.execute(
            select(
                User.id,
                User.name,
                func.count(Translation.id).label("total"),
                func.avg(Translation.confidence).label("avg_conf"),
                func.max(Translation.created_at).label("last_active"),
            )
            .join(Translation, Translation.user_id == User.id, isouter=True)
            .group_by(User.id)
            .order_by(func.count(Translation.id).desc())
            .limit(limit)
        )
        rows = result.all()
        return [
            {
                "user_id": str(r.id),
                "name": r.name,
                "total_translations": r.total or 0,
                "avg_confidence": round(float(r.avg_conf), 2) if r.avg_conf else 0.0,
                "last_active": r.last_active.date() if r.last_active else None,
            }
            for r in rows
        ]

    async def record_translation_event(self, gesture_labels: list[str], words: list[str], confidence: float, latency_ms: float) -> None:
        """Called by CameraSessionService after each finalized translation to keep
        analytics snapshots warm without a separate scheduled ETL job."""
        today = date.today()
        for label in gesture_labels:
            existing = await self.analytics.top_dimensions("gesture_frequency", limit=1000)
            current = next((p.value for p in existing if p.dimension == label), 0)
            await self.analytics.upsert_point("gesture_frequency", today, current + 1, dimension=label)
        for word in words:
            existing = await self.analytics.top_dimensions("word_frequency", limit=1000)
            current = next((p.value for p in existing if p.dimension == word), 0)
            await self.analytics.upsert_point("word_frequency", today, current + 1, dimension=word)
        await self.analytics.upsert_point("accuracy_trend", today, confidence)
        await self.analytics.upsert_point("avg_latency_ms", today, latency_ms)
