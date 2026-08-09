from datetime import date

from pydantic import BaseModel


class AnalyticsOverview(BaseModel):
    avg_accuracy: float
    avg_latency_ms: float
    sessions: int
    error_rate: float


class SeriesPoint(BaseModel):
    period_date: date
    value: float


class FrequencyPoint(BaseModel):
    label: str
    value: int


class UserStat(BaseModel):
    user_id: str
    name: str
    total_translations: int
    avg_confidence: float
    last_active: date | None = None
