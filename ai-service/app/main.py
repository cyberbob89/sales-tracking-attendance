from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import init_db
from app.routers import health, face, forecasting, assistant

app = FastAPI(
    title=settings.APP_NAME,
    description="Microservice AI untuk Verifikasi Wajah, Liveness Absensi, Prediksi Omset & Natural Language Analytics",
    version="1.0.0"
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def on_startup():
    init_db()
    try:
        from app.services.forecast_service import get_cached_transactions
        from app.services.assistant_service import refresh_db_cache_if_needed
        get_cached_transactions()
        refresh_db_cache_if_needed()
    except Exception:
        pass

# Include Routers
app.include_router(health.router)
app.include_router(face.router)
app.include_router(forecasting.router)
app.include_router(assistant.router)
