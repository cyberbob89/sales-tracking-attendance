import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from project root or current dir
root_env = Path(__file__).resolve().parent.parent.parent.parent / ".env"
local_env = Path(__file__).resolve().parent.parent.parent / ".env"

if root_env.exists():
    load_dotenv(root_env)
elif local_env.exists():
    load_dotenv(local_env)
else:
    load_dotenv()

class Settings:
    APP_NAME: str = os.getenv("AI_SERVICE_NAME", "Sales Tracking AI Intelligence Service")
    APP_ENV: str = os.getenv("APP_ENV", "development")
    PORT: int = int(os.getenv("AI_PORT", "8000"))
    HOST: str = os.getenv("AI_HOST", "0.0.0.0")
    
    # Database (Supabase Cloud or Local)
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/salestracking?sslmode=disable")
    
    # Thresholds
    FACE_MATCH_THRESHOLD: float = float(os.getenv("FACE_MATCH_THRESHOLD", "75.0"))
    LIVENESS_THRESHOLD: float = float(os.getenv("LIVENESS_THRESHOLD", "70.0"))

    # Gemini AI Model Configuration
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

settings = Settings()
