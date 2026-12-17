import math
from pathlib import Path
from typing import Any, List, Optional
import joblib
import pandas as pd

from app.config import guardrail_config, settings
from app.schemas import ModelStatus, SimulationRequest, SimulationResponse, WaterfallStep


DEMAND_ACCURACY = 76
INVENTORY_ACCURACY = 81


class MLService:
    """Loads the trained scikit-learn models and runs demand & inventory simulations."""

    def __init__(
        self,
        demand_path: Path = settings.DEMAND_MODEL_PATH,
        inventory_path: Path = settings.INVENTORY_MODEL_PATH,
    ) -> None:
        self.demand_path = demand_path
        self.inventory_path = inventory_path
        self.demand_model: Any = None
        self.inventory_model: Any = None
        self.demand_error: Optional[str] = None
        self.inventory_error: Optional[str] = None

    def load(self) -> None:
        try:
            if not self.demand_path.exists():
                raise FileNotFoundError(f"Không tìm thấy model Demand: {self.demand_path}")
            self.demand_model = joblib.load(self.demand_path)
            self.demand_error = None
        except Exception as exc:
            self.demand_model = None
            self.demand_error = str(exc)

        try:
            if not self.inventory_path.exists():
                raise FileNotFoundError(f"Không tìm thấy model Inventory: {self.inventory_path}")
            self.inventory_model = joblib.load(self.inventory_path)
            self.inventory_error = None
        except Exception as exc:
            self.inventory_model = None
            self.inventory_error = str(exc)

    @staticmethod
    def _extract_features(model: Any) -> List[str]:
        if model is None:
            return []
        features = getattr(model, "feature_names_in_", None)
        if features is None:
            return []
        return [str(f) for f in list(features)]

    def get_model_statuses(self) -> List[ModelStatus]:
        return [
            ModelStatus(
                name="Model 1 - Monthly Demand",
                path=str(self.demand_path),
                loaded=self.demand_model is not None,
                model_class=type(self.demand_model).__name__ if self.demand_model is not None else None,
                feature_names=self._extract_features(self.demand_model),
                accuracy_score=DEMAND_ACCURACY,
                error=self.demand_error,
            ),
            ModelStatus(
                name="Model 2 - Inventory Optimization",
                path=str(self.inventory_path),
                loaded=self.inventory_model is not None,
                model_class=type(self.inventory_model).__name__ if self.inventory_model is not None else None,
                feature_names=self._extract_features(self.inventory_model),
                accuracy_score=INVENTORY_ACCURACY,
                error=self.inventory_error,
            ),
        ]

    def simulate(self, req: SimulationRequest) -> SimulationResponse:
        complexity_val = 0 if req.complexity == "B" else 1
        is_discount_val = 1 if req.is_discounted else 0

        used_fallback_demand = self.demand_model is None
        if not used_fallback_demand:
            in1 = pd.DataFrame(
                [
                    [
                        req.price,
                        complexity_val,
                        req.weekly_velocity,
                        req.month,
                        req.event_count,
                        is_discount_val,
                    ]
                ],
                columns=[
                    "price_mean",
                    "complexity_status_num",
                    "weekly_velocity",
                    "month",
                    "event_sales_count",
                    "is_discounted",
                ],
            )
            raw_ai_demand = max(0.0, float(self.demand_model.predict(in1)[0]))
        else:
            raw_ai_demand = float(req.weekly_velocity * 4)

        guardrail_triggered = False
        guardrail_reasons: List[str] = []

        if guardrail_config.enable_guardrail:
            boost_factor = (
                1.0
                + (req.event_count * guardrail_config.event_boost_rate)
                + (is_discount_val * guardrail_config.discount_boost_rate)
            )
            logical_min_demand = (req.weekly_velocity * 4.0) * boost_factor
            if logical_min_demand > raw_ai_demand:
                guardrail_triggered = True
                guardrail_reasons.append(
                    f"Demand AI ({int(round(raw_ai_demand)):,}) thấp hơn mức tối thiểu theo tốc độ bán & khuyến mãi ({int(round(logical_min_demand)):,})."
                )
            base_demand = max(raw_ai_demand, logical_min_demand)
        else:
            base_demand = raw_ai_demand

        used_fallback_inv = self.inventory_model is None
        if not used_fallback_inv:
            in2 = pd.DataFrame(
                [
                    [
                        req.price,
                        req.lead_time,
                        req.holding_cost,
                        complexity_val,
                        req.day_category_num,
                        base_demand / 4.0,
                    ]
                ],
                columns=[
                    "price",
                    "Lead_Time_Days",
                    "Holding_Cost_Monthly",
                    "complexity_status_num",
                    "day_category_num",
                    "weekly_velocity",
                ],
            )
            raw_ai_inv = max(0.0, float(self.inventory_model.predict(in2)[0]))
        else:
            raw_ai_inv = base_demand * 1.5

        if guardrail_config.enable_guardrail:
            min_safe_inv = base_demand * guardrail_config.min_safety_multiplier
            if min_safe_inv > raw_ai_inv:
                guardrail_triggered = True
                guardrail_reasons.append(
                    f"Tồn kho mục tiêu được nâng lên {int(round(min_safe_inv)):,} để đảm bảo hệ số an toàn {guardrail_config.min_safety_multiplier:.2f}x."
                )
            base_inv = max(raw_ai_inv, min_safe_inv)
        else:
            base_inv = raw_ai_inv

        forecasted_demand = int(round(base_demand * req.store_scale))
        target_inventory = int(round(base_inv * req.store_scale))
        order_quantity = max(0, target_inventory - req.current_stock)
        total_available = req.current_stock + order_quantity
        end_inventory = max(0, total_available - forecasted_demand)

        safety_stock = round(
            1.65 * math.sqrt(max(req.weekly_velocity, 0.0)) * math.sqrt(req.lead_time / 7.0) * req.store_scale,
            2,
        )
        estimated_cost = round(order_quantity * req.price, 2)

        waterfall_steps = [
            WaterfallStep(
                label="Tồn đầu kỳ",
                value=float(req.current_stock),
                step_type="absolute",
                display_text=f"{req.current_stock:,}",
            ),
            WaterfallStep(
                label="+ Lệnh nhập",
                value=float(order_quantity),
                step_type="relative",
                display_text=f"+{order_quantity:,}",
            ),
            WaterfallStep(
                label="= Tổng sẵn có",
                value=float(total_available),
                step_type="total",
                display_text=f"{total_available:,}",
            ),
            WaterfallStep(
                label="- Dự báo bán",
                value=float(-forecasted_demand),
                step_type="relative",
                display_text=f"-{forecasted_demand:,}",
            ),
            WaterfallStep(
                label="= Tồn cuối kỳ",
                value=float(end_inventory),
                step_type="total",
                display_text=f"{end_inventory:,}",
            ),
        ]

        return SimulationResponse(
            raw_ai_demand=round(raw_ai_demand * req.store_scale, 2),
            forecasted_demand=forecasted_demand,
            safety_stock=safety_stock,
            target_inventory=target_inventory,
            order_quantity=order_quantity,
            end_inventory=end_inventory,
            estimated_cost=estimated_cost,
            guardrail_triggered=guardrail_triggered,
            guardrail_reason=" ".join(guardrail_reasons) if guardrail_reasons else None,
            used_fallback_demand_model=used_fallback_demand,
            used_fallback_inventory_model=used_fallback_inv,
            waterfall_steps=waterfall_steps,
        )


ml_service = MLService()
