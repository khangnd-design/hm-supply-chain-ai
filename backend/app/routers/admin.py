from fastapi import APIRouter

from app.config import guardrail_config, settings
from app.schemas import AdminStatusResponse, GuardrailConfigUpdate
from app.services.data_service import data_service
from app.services.ml_service import ml_service

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _build_admin_status() -> AdminStatusResponse:
    models = ml_service.get_model_statuses()
    dataset_loaded = data_service.df is not None
    all_models_ok = all(m.loaded for m in models)
    status = "healthy" if (dataset_loaded and all_models_ok) else "degraded"
    return AdminStatusResponse(
        status=status,
        dataset_loaded=dataset_loaded,
        dataset_rows=int(len(data_service.df)) if data_service.df is not None else 0,
        dataset_error=data_service.load_error,
        gemini_configured=bool(settings.GEMINI_API_KEY.strip()),
        gemini_model=settings.GEMINI_MODEL,
        models=models,
        guardrail=guardrail_config.model_dump(),
    )


@router.get("/status", response_model=AdminStatusResponse)
def get_admin_status() -> AdminStatusResponse:
    return _build_admin_status()


@router.post("/reload", response_model=AdminStatusResponse)
def reload_system() -> AdminStatusResponse:
    data_service.load()
    ml_service.load()
    return _build_admin_status()


@router.put("/config", response_model=AdminStatusResponse)
def update_guardrail_config(payload: GuardrailConfigUpdate) -> AdminStatusResponse:
    if payload.enable_guardrail is not None:
        guardrail_config.enable_guardrail = payload.enable_guardrail
    if payload.min_safety_multiplier is not None:
        guardrail_config.min_safety_multiplier = payload.min_safety_multiplier
    if payload.event_boost_rate is not None:
        guardrail_config.event_boost_rate = payload.event_boost_rate
    if payload.discount_boost_rate is not None:
        guardrail_config.discount_boost_rate = payload.discount_boost_rate
    return _build_admin_status()
