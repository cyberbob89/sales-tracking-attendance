from fastapi import APIRouter, HTTPException
from app.schemas.forecasting import SalesForecastRequest, SalesForecastResponse
from app.services.forecast_service import SalesForecastingService

router = APIRouter(prefix="/api/v1/ai/forecast", tags=["Sales Forecasting"])

@router.post("/sales", response_model=SalesForecastResponse)
def forecast_sales(req: SalesForecastRequest):
    try:
        return SalesForecastingService.generate_forecast(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Sales forecasting error: {str(e)}")
