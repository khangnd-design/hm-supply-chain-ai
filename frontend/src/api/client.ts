import type {
  AdminStatusResponse,
  CatalogSummary,
  ChatMessage,
  ChatResponse,
  GuardrailConfig,
  ProductListResponse,
  SimulationRequest,
  SimulationResponse,
} from "../types";

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // keep status text
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export interface ProductQueryParams {
  search?: string;
  group?: string;
  complexity?: string;
  risk_level?: string;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
}

function buildProductQuery(params?: ProductQueryParams): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  if (params.search) sp.set("search", params.search);
  if (params.group && params.group !== "all") sp.set("group", params.group);
  if (params.complexity && params.complexity !== "all") sp.set("complexity", params.complexity);
  if (params.risk_level && params.risk_level !== "all") sp.set("risk_level", params.risk_level);
  if (params.sort_by) sp.set("sort_by", params.sort_by);
  if (params.sort_dir) sp.set("sort_dir", params.sort_dir);
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  getProducts: (params?: ProductQueryParams) =>
    requestJson<ProductListResponse>(`/api/products${buildProductQuery(params)}`),

  getProductsSummary: () => requestJson<CatalogSummary>("/api/products/summary"),

  getExportCsvUrl: (params?: ProductQueryParams) =>
    `/api/products/export${buildProductQuery(params)}`,

  simulateForecast: (payload: SimulationRequest) =>
    requestJson<SimulationResponse>("/api/forecast/simulate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  sendChat: (message: string, history: ChatMessage[], activeArticleId?: number) =>
    requestJson<ChatResponse>("/api/chat", {
      method: "POST",
      body: JSON.stringify({
        message,
        history: history.map((m) => ({ role: m.role, content: m.content })),
        active_article_id: activeArticleId ?? null,
      }),
    }),

  getAdminStatus: () => requestJson<AdminStatusResponse>("/api/admin/status"),

  reloadSystem: () =>
    requestJson<AdminStatusResponse>("/api/admin/reload", {
      method: "POST",
    }),

  updateGuardrailConfig: (payload: Partial<GuardrailConfig>) =>
    requestJson<AdminStatusResponse>("/api/admin/config", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};
