from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ProductItem(BaseModel):
    t_dat: str
    article_id: int
    prod_name: str
    product_type_name: str
    product_group_name: str
    complexity_status: str
    price: float
    Lead_Time_Days: int
    Holding_Cost_Monthly: float
    Initial_Inventory: int
    Day_Category: str
    weekly_velocity: int
    price_mean: float
    safety_stock: float
    weeks_of_supply: float
    total_holding_cost: float
    risk_level: Literal["high", "medium", "low"]


class ProductListResponse(BaseModel):
    items: List[ProductItem]
    total: int
    groups: List[str]


class CatalogSummary(BaseModel):
    total_products: int
    total_inventory_units: int
    avg_price: float
    avg_lead_time_days: float
    total_monthly_holding_cost: float
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int
    complex_count: int
    basic_count: int
    group_breakdown: Dict[str, int]


class SimulationRequest(BaseModel):
    article_id: Optional[int] = None
    price: float = Field(..., gt=0)
    month: int = Field(..., ge=1, le=12)
    current_stock: int = Field(..., ge=0)
    weekly_velocity: float = Field(..., ge=0)
    lead_time: int = Field(..., ge=1, le=365)
    complexity: Literal["B", "C"] = "B"
    holding_cost: float = Field(..., ge=0)
    event_count: int = Field(1, ge=0, le=31)
    is_discounted: bool = False
    store_scale: int = Field(1, ge=1, le=5000)
    day_category_num: int = Field(0, ge=0, le=3)


class WaterfallStep(BaseModel):
    label: str
    value: float
    step_type: Literal["absolute", "relative", "total"]
    display_text: str


class SimulationResponse(BaseModel):
    raw_ai_demand: float
    forecasted_demand: int
    safety_stock: float
    target_inventory: int
    order_quantity: int
    end_inventory: int
    estimated_cost: float
    guardrail_triggered: bool
    guardrail_reason: Optional[str] = None
    used_fallback_demand_model: bool
    used_fallback_inventory_model: bool
    waterfall_steps: List[WaterfallStep]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: List[ChatMessage] = Field(default_factory=list)
    active_article_id: Optional[int] = None


class ChatResponse(BaseModel):
    reply: str
    mode: Literal["gemini", "local_fallback"]
    intent: str
    matched_product: Optional[ProductItem] = None
    warning: Optional[str] = None


class ModelStatus(BaseModel):
    name: str
    path: str
    loaded: bool
    model_class: Optional[str] = None
    feature_names: List[str] = Field(default_factory=list)
    accuracy_score: int
    error: Optional[str] = None


class GuardrailConfigUpdate(BaseModel):
    enable_guardrail: Optional[bool] = None
    min_safety_multiplier: Optional[float] = Field(default=None, ge=1.0, le=3.0)
    event_boost_rate: Optional[float] = Field(default=None, ge=0.0, le=0.5)
    discount_boost_rate: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class AdminStatusResponse(BaseModel):
    status: str
    dataset_loaded: bool
    dataset_rows: int
    dataset_error: Optional[str] = None
    gemini_configured: bool
    gemini_model: str
    models: List[ModelStatus]
    guardrail: Dict[str, object]
