import uvicorn
import os

if __name__ == "__main__":
    port = int(os.getenv("AI_PORT", "8000"))
    host = os.getenv("AI_HOST", "0.0.0.0")
    print(f"🚀 Starting Sales Tracking AI Microservice on http://{host}:{port}")
    uvicorn.run("app.main:app", host=host, port=port, reload=False)
