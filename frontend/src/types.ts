export type NavTab = "dashboard" | "catalog" | "admin";

export interface ProductItem {
  t_dat: string;
  article_id: number;
  prod_name: string;
  product_type_name: string;
  product_group_name: string;
  complexity_status: "B" | "C" | string;
  price: number;
  Lead_Time_Days: number;
  Holding_Cost_Monthly: number;
  Initial_Inventory: number;
  Day_Category: string;
  weekly_velocity: number;
  price_mean: number;
  safety_stock: number;
  weeks_of_supply: number;
  total_holding_cost: number;
  risk_level: "high" | "medium" | "low";
}

export interface ProductListResponse {
  items: ProductItem[];
  total: number;
  groups: string[];
}

export interface CatalogSummary {
  total_products: number;
  total_inventory_units: number;
  avg_price: number;
  avg_lead_time_days: number;
  total_monthly_holding_cost: number;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  complex_count: number;
  basic_count: number;
  group_breakdown: Record<string, number>;
}

export interface SimulationRequest {
  article_id?: number;
  price: number;
  month: number;
  current_stock: number;
  weekly_velocity: number;
  lead_time: number;
  complexity: "B" | "C";
  holding_cost: number;
  event_count: number;
  is_discounted: boolean;
  store_scale: number;
  day_category_num: number;
}

export interface WaterfallStep {
  label: string;
  value: number;
  step_type: "absolute" | "relative" | "total";
  display_text: string;
}

export interface SimulationResponse {
  raw_ai_demand: number;
  forecasted_demand: number;
  safety_stock: number;
  target_inventory: number;
  order_quantity: number;
  end_inventory: number;
  estimated_cost: number;
  guardrail_triggered: boolean;
  guardrail_reason?: string | null;
  used_fallback_demand_model: boolean;
  used_fallback_inventory_model: boolean;
  waterfall_steps: WaterfallStep[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  mode?: "gemini" | "local_fallback";
  intent?: string;
  warning?: string | null;
}

export interface ChatResponse {
  reply: string;
  mode: "gemini" | "local_fallback";
  intent: string;
  matched_product?: ProductItem | null;
  warning?: string | null;
}

export interface ModelStatus {
  name: string;
  path: string;
  loaded: boolean;
  model_class?: string | null;
  feature_names: string[];
  accuracy_score: number;
  error?: string | null;
}

export interface GuardrailConfig {
  enable_guardrail: boolean;
  min_safety_multiplier: number;
  event_boost_rate: number;
  discount_boost_rate: number;
}

export interface AdminStatusResponse {
  status: string;
  dataset_loaded: boolean;
  dataset_rows: number;
  dataset_error?: string | null;
  gemini_configured: boolean;
  gemini_model: string;
  models: ModelStatus[];
  guardrail: GuardrailConfig;
}
