import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import CORS_ORIGINS, DATABASE_URL, ENVIRONMENT
from backend.database import init_db
from backend.routes import analytics, assistant, auth, datasets, predictions, reports, users
from backend.services.model_service import model_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("retainly.api")

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing Retainly database tables...")
    init_db()
    logger.info("Database ready (%s).", "PostgreSQL" if "postgresql" in DATABASE_URL else "SQLite local dev")
    yield
    logger.info("Shutting down Retainly API.")

app = FastAPI(
    title="Retainly — Customer Data Intelligence Platform",
    description="Turn Customer Data Into Intelligence. Dynamic dataset profiling, analytics, and ML churn prediction.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register modular API routers
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(datasets.router)
app.include_router(analytics.router)
app.include_router(predictions.router)
app.include_router(reports.router)
app.include_router(assistant.router)

@app.get("/")
def home():
    return {
        "message": "Retainly API is operational",
        "platform": "Retainly — Customer Data Intelligence Platform",
        "tagline": "Turn Customer Data Into Intelligence.",
        "version": "2.0.0",
        "environment": ENVIRONMENT,
        "status": "Running",
        "model": "Loaded",
        "total_features": len(model_service.feature_columns),
    }

@app.get("/health")
def health_check():
    return {
        "status": "Healthy",
        "platform": "Retainly",
        "model_loaded": model_service.model is not None,
        "database_backend": "postgresql" if "postgresql" in DATABASE_URL else "sqlite",
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app:app", host="127.0.0.1", port=8000, reload=False)
