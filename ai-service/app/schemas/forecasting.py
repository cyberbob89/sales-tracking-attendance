from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class SalesForecastRequest(BaseModel):
    store_id: Optional[str] = Field(None, description="Specific Store UUID (optional)")
    target_month: int = Field(12, description="Target month 1-12")
    target_year: int = Field(2026, description="Target year")
    historical_days: int = Field(30, description="Number of historical days to analyze")

class ForecastDataPoint(BaseModel):
    date: str
    predicted_omset: float
    confidence_lower: float
    confidence_upper: float

class SalesForecastResponse(BaseModel):
    success: bool
    store_id: Optional[str]
    forecast_month: int
    forecast_year: int
    predicted_total_omset: float
    predicted_total_omset_formatted: str
    historical_avg_daily_omset: float
    projected_growth_pct: float
    recommended_target: float
    recommended_target_formatted: str
    model_r2_score: float
    confidence_interval_pct: float
    trend_direction: str  # 'GROWTH', 'STABLE', 'DECLINING'
    insights: List[str]
    metadata: Dict[str, Any] = Field(default_factory=dict)
