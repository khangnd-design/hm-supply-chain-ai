from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import admin, chat, forecast, products
from app.services.data_service import data_service
from app.services.ml_service import ml_service


@asynccontextmanager
async def lifespan(_: FastAPI):
    data_service.load()
    ml_service.load()
    yield


app = FastAPI(
    title="H&M Supply Chain AI Control Tower API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(forecast.router)
app.include_router(chat.router)
app.include_router(admin.router)


@app.get("/api/health", tags=["health"])
def health_check():
    models = ml_service.get_model_statuses()
    return {
        "status": "ok",
        "dataset_loaded": data_service.df is not None,
        "models_loaded": all(m.loaded for m in models),
    }
