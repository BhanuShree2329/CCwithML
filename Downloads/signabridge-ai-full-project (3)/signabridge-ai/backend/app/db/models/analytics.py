from datetime import date, datetime

from sqlalchemy import Date, DateTime, Index, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPkMixin


class AnalyticsSnapshot(Base, UUIDPkMixin):
    __tablename__ = "analytics_snapshots"
    __table_args__ = (Index("ix_analytics_metric_period", "metric_type", "period_date"),)

    metric_type: Mapped[str] = mapped_column(String(40), nullable=False)
    dimension: Mapped[str | None] = mapped_column(String(100), nullable=True)
    value: Mapped[float] = mapped_column(Numeric(12, 4), nullable=False)
    period_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
