from fastapi import APIRouter
from datetime import datetime
from app.core.config import settings

router = APIRouter(tags=["Health & Status"])

@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "timestamp": datetime.now().isoformat(),
        "capabilities": [
            "biometric_face_verification",
            "anti_spoofing_liveness",
            "sales_demand_forecasting",
            "business_intelligence_nlp"
        ]
    }

@router.get("/")
def root():
    return {
        "message": "Sales Tracking AI Intelligence Service API is operational",
        "docs_url": "/docs"
    }
