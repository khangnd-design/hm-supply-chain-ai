from fastapi import APIRouter

from app.schemas import SimulationRequest, SimulationResponse
from app.services.ml_service import ml_service

router = APIRouter(prefix="/api/forecast", tags=["forecast"])


@router.post("/simulate", response_model=SimulationResponse)
def simulate_forecast(req: SimulationRequest) -> SimulationResponse:
    return ml_service.simulate(req)
