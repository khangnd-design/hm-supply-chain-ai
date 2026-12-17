import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Play,
  SlidersHorizontal,
} from "lucide-react";
import { api } from "../api/client";
import type { AdminStatusResponse, ProductItem, SimulationResponse } from "../types";
import { ChatWidget } from "../components/ChatWidget";
import { WaterfallChart } from "../components/WaterfallChart";

interface DashboardPageProps {
  products: ProductItem[];
  selectedArticleId: number | null;
  onSelectArticleId: (articleId: number) => void;
  adminStatus: AdminStatusResponse | null;
}

const MONTH_EVENTS: Record<number, number> = {
  1: 2,
  2: 1,
  3: 2,
  4: 2,
  5: 2,
  6: 1,
  7: 1,
  8: 1,
  9: 1,
  10: 1,
  11: 3,
  12: 3,
};

export function DashboardPage({
  products,
  selectedArticleId,
  onSelectArticleId,
  adminStatus,
}: DashboardPageProps) {
  const [productSearch, setProductSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeProduct = useMemo(() => {
    if (!products.length) return null;
    return (
      products.find((p) => p.article_id === selectedArticleId) ?? products[0]
    );
  }, [products, selectedArticleId]);

  const filteredOptions = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.prod_name.toLowerCase().includes(q) ||
        String(p.article_id).includes(q)
    );
  }, [products, productSearch]);

  // Simulator parameters
  const [price, setPrice] = useState(25);
  const [month, setMonth] = useState(11);
  const [currentStock, setCurrentStock] = useState(0);
  const [weeklyVelocity, setWeeklyVelocity] = useState(1000);
  const [leadTime, setLeadTime] = useState(14);
  const [complexity, setComplexity] = useState<"B" | "C">("B");
  const [holdingCost, setHoldingCost] = useState(0.25);
  const [eventCount, setEventCount] = useState(3);
  const [isDiscounted, setIsDiscounted] = useState(false);
  const [storeScale, setStoreScale] = useState(1);
  const [dayCategoryNum, setDayCategoryNum] = useState(0);

  const [simResult, setSimResult] = useState<SimulationResponse | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const executeSimulation = useCallback(
    async (params: {
      article_id: number;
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
    }) => {
      setSimLoading(true);
      setSimError(null);
      try {
        const res = await api.simulateForecast(params);
        setSimResult(res);
      } catch (err) {
        setSimError(
          err instanceof Error ? err.message : "Không thể chạy mô phỏng AI."
        );
      } finally {
        setSimLoading(false);
      }
    },
    []
  );

  // Sync inputs and auto-run baseline simulation whenever selected product changes
  useEffect(() => {
    if (!activeProduct) return;
    const initPrice = Number(activeProduct.price.toFixed(2));
    const initStock = activeProduct.Initial_Inventory;
    const initVel = activeProduct.weekly_velocity;
    const initLead = activeProduct.Lead_Time_Days;
    const initComp: "B" | "C" = activeProduct.complexity_status === "C" ? "C" : "B";
    const initHold = Number(activeProduct.Holding_Cost_Monthly.toFixed(4));

    setPrice(initPrice);
    setCurrentStock(initStock);
    setWeeklyVelocity(initVel);
    setLeadTime(initLead);
    setComplexity(initComp);
    setHoldingCost(initHold);

    void executeSimulation({
      article_id: activeProduct.article_id,
      price: initPrice,
      month,
      current_stock: initStock,
      weekly_velocity: initVel,
      lead_time: initLead,
      complexity: initComp,
      holding_cost: initHold,
      event_count: eventCount,
      is_discounted: isDiscounted,
      store_scale: storeScale,
      day_category_num: dayCategoryNum,
    });
    // Only auto-reset & auto-run when switching product
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProduct?.article_id]);

  const handleMonthChange = (newMonth: number) => {
    setMonth(newMonth);
    setEventCount(MONTH_EVENTS[newMonth] ?? 1);
  };

  const handleManualSimulate = () => {
    if (!activeProduct) return;
    void executeSimulation({
      article_id: activeProduct.article_id,
      price,
      month,
      current_stock: currentStock,
      weekly_velocity: weeklyVelocity,
      lead_time: leadTime,
      complexity,
      holding_cost: holdingCost,
      event_count: eventCount,
      is_discounted: isDiscounted,
      store_scale: storeScale,
      day_category_num: dayCategoryNum,
    });
  };

  const demandModel = adminStatus?.models[0];
  const invModel = adminStatus?.models[1];

  const riskLabel =
    activeProduct?.risk_level === "high"
      ? { text: "Rủi ro cao", cls: "bg-[#FFF1F2] text-[#BE123C]" }
      : activeProduct?.risk_level === "medium"
        ? { text: "Rủi ro TB", cls: "bg-[#FFFBEB] text-[#B45309]" }
        : { text: "An toàn", cls: "bg-[#ECFDF5] text-[#047857]" };

  return (
    <div className="space-y-5">
      {/* Header + Product Picker */}
      <header className="flex flex-col gap-4 border-b border-neutral-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Dự báo nhu cầu &amp; Đề xuất nhập hàng
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Chọn mã sản phẩm để xem dự báo sức mua, tồn kho mục tiêu và dòng chảy nhập xuất theo kịch bản.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto lg:min-w-[420px]">
          <input
            type="text"
            value={productSearch}
            onChange={(e) => setProductSearch(e.target.value)}
            placeholder="Lọc tên hoặc mã..."
            aria-label="Lọc tên hoặc mã sản phẩm"
            className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none sm:w-44"
          />
          <select
            value={activeProduct?.article_id ?? ""}
            onChange={(e) => onSelectArticleId(Number(e.target.value))}
            aria-label="Chọn sản phẩm theo dõi"
            className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-900 focus:border-neutral-900 focus:outline-none"
          >
            {filteredOptions.map((p) => (
              <option key={p.article_id} value={p.article_id}>
                {p.prod_name} ({p.article_id})
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Plain-Vietnamese Insight Bar */}
      {activeProduct && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs">
          <div className="flex min-w-0 items-center gap-2.5 text-neutral-700">
            <Info className="h-4 w-4 shrink-0 text-[#0F4C81]" strokeWidth={1.75} />
            <p className="min-w-0 truncate sm:whitespace-normal">
              <span className="font-semibold text-neutral-900">Nhận định nhanh: </span>
              {activeProduct.weekly_velocity > 100
                ? `Mặt hàng bán chạy (${activeProduct.weekly_velocity.toLocaleString("en-US")} cái/tuần). `
                : "Sức bán ổn định. "}
              {activeProduct.complexity_status !== "B"
                ? "Gia công phức tạp, dễ trễ Lead Time — cần ưu tiên giữ tồn kho an toàn."
                : "Gia công cơ bản, rủi ro chuỗi cung ứng thấp."}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[11px] text-neutral-700">
              {activeProduct.product_group_name}
            </span>
            <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${riskLabel.cls}`}>
              {riskLabel.text}
            </span>
          </div>
        </div>
      )}

      {/* Unified 4-Cell Baseline KPI Strip (No floating card soup) */}
      {activeProduct && (
        <section className="grid grid-cols-2 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Giá bán gốc
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
              ${activeProduct.price.toFixed(2)}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Lead Time chuẩn
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
              {activeProduct.Lead_Time_Days} ngày
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Tốc độ bán / tuần
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
              {activeProduct.weekly_velocity.toLocaleString("en-US")}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Tồn kho đầu kỳ
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
              {activeProduct.Initial_Inventory.toLocaleString("en-US")} SP
            </p>
          </div>
        </section>
      )}

      {/* Asymmetric Main Workbench */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(340px,1fr)]">
        {/* Primary Stage: Simulator + Forecast Decision + Waterfall */}
        <section className="min-w-0 rounded-xl border border-neutral-200 bg-white">
          {/* Simulator Controls */}
          <div className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-neutral-700" strokeWidth={1.75} />
                <h2 className="text-sm font-semibold text-neutral-900">
                  Thông số giả lập kịch bản
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-[#F9FAFB] px-2.5 py-1 text-xs font-medium text-neutral-700 transition-[background-color] duration-150 hover:bg-neutral-100"
              >
                {showAdvanced ? "Thu gọn nâng cao" : "Tùy chỉnh nâng cao"}
                {showAdvanced ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            {/* Primary 3 inputs always visible */}
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
              <div>
                <div className="mb-1.5 flex min-h-5 items-center justify-between gap-2">
                  <label className="text-xs font-medium whitespace-nowrap text-neutral-700">
                    Tháng nhập hàng
                  </label>
                  <span className="tabular-nums font-mono text-xs font-semibold text-neutral-900">
                    Tháng {month}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  value={month}
                  onChange={(e) => handleMonthChange(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#C8102E]"
                />
              </div>

              <div>
                <div className="mb-1.5 flex min-h-5 items-center justify-between gap-1.5">
                  <label className="text-xs font-medium whitespace-nowrap text-neutral-700">
                    Tồn kho hiện có
                  </label>
                  {simResult && (
                    <button
                      type="button"
                      onClick={() => setCurrentStock(simResult.end_inventory)}
                      className="tabular-nums inline-flex items-center gap-0.5 text-[11px] font-medium whitespace-nowrap text-[#0F4C81] hover:underline"
                    >
                      Dùng cuối kỳ ({simResult.end_inventory.toLocaleString("en-US")})
                      <ArrowRight className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={currentStock}
                  onChange={(e) => setCurrentStock(Number(e.target.value))}
                  className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex min-h-5 items-center">
                  <label className="text-xs font-medium whitespace-nowrap text-neutral-700">
                    Số điểm bán (Quy mô)
                  </label>
                </div>
                <input
                  type="number"
                  min="1"
                  max="5000"
                  value={storeScale}
                  onChange={(e) => setStoreScale(Math.max(1, Number(e.target.value)))}
                  className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                />
              </div>
            </div>

            {/* Collapsible Advanced Controls */}
            {showAdvanced && (
              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-neutral-200 pt-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Giá bán ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Sức bán / tuần
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={weeklyVelocity}
                    onChange={(e) => setWeeklyVelocity(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Lead Time (ngày)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={leadTime}
                    onChange={(e) => setLeadTime(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Gia công
                  </label>
                  <select
                    value={complexity}
                    onChange={(e) => setComplexity(e.target.value as "B" | "C")}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  >
                    <option value="B">Cơ bản (B)</option>
                    <option value="C">Phức tạp (C)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Phí lưu kho / tháng ($)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="0"
                    value={holdingCost}
                    onChange={(e) => setHoldingCost(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Số ngày Event
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="31"
                    value={eventCount}
                    onChange={(e) => setEventCount(Number(e.target.value))}
                    className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Giảm giá
                  </label>
                  <select
                    value={isDiscounted ? "yes" : "no"}
                    onChange={(e) => setIsDiscounted(e.target.value === "yes")}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  >
                    <option value="no">Không</option>
                    <option value="yes">Có</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-neutral-600">
                    Loại ngày
                  </label>
                  <select
                    value={dayCategoryNum}
                    onChange={(e) => setDayCategoryNum(Number(e.target.value))}
                    className="w-full rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
                  >
                    <option value={0}>Ngày thường</option>
                    <option value={1}>Cuối tuần</option>
                    <option value={2}>Ngày đôi</option>
                    <option value={3}>Ngày lễ</option>
                  </select>
                </div>
              </div>
            )}

            {simError && (
              <div className="mt-4 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs text-[#BE123C]">
                {simError}
              </div>
            )}

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-[11px] text-neutral-500">
                Thay đổi thông số bất kỳ rồi bấm nút để tính lại kịch bản.
              </p>
              <button
                type="button"
                disabled={simLoading || !activeProduct}
                onClick={handleManualSimulate}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#C8102E] px-4 py-2.5 text-xs font-semibold text-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#A60D25] active:scale-[0.99] disabled:opacity-60"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                {simLoading ? "Đang tính toán..." : "Cập nhật dự báo AI"}
              </button>
            </div>
          </div>

          {/* Forecast Decision Strip + Waterfall (Hairline separated, no nested cards) */}
          {simResult && (
            <div className="border-t border-neutral-200">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F9FAFB] px-5 py-2.5 text-xs">
                <span className="font-semibold text-neutral-800">
                  Kết quả dự báo cho {storeScale.toLocaleString("en-US")} cửa hàng (Tháng {month})
                </span>
                <span className="tabular-nums text-neutral-500">
                  Safety Stock khuyến nghị:{" "}
                  <strong className="text-neutral-900">
                    {simResult.safety_stock.toLocaleString("en-US")} SP
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 divide-y divide-neutral-200 border-t border-b border-neutral-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-4">
                  <p className="text-[11px] font-medium text-neutral-500">
                    Nhu cầu dự báo
                  </p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
                    {simResult.forecasted_demand.toLocaleString("en-US")} SP
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] font-medium text-neutral-500">
                    Tồn kho mục tiêu
                  </p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
                    {simResult.target_inventory.toLocaleString("en-US")} SP
                  </p>
                </div>
                <div className="bg-[#F0F7FF] p-4">
                  <p className="text-[11px] font-semibold text-[#0F4C81]">
                    Đề xuất nhập mới
                  </p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[#0F4C81]">
                    {simResult.order_quantity.toLocaleString("en-US")} SP
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] font-medium text-neutral-500">
                    Chi phí nhập ước tính
                  </p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-[#047857]">
                    ${simResult.estimated_cost.toLocaleString("en-US")}
                  </p>
                </div>
              </div>

              <div className="space-y-4 p-5">
                {simResult.guardrail_triggered ? (
                  <div className="flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#92400E]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" strokeWidth={1.75} />
                    <div>
                      <span className="font-semibold">Business Guardrail: </span>
                      {simResult.guardrail_reason}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs text-[#065F46]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#047857]" strokeWidth={1.75} />
                    <span>Dự báo AI nằm trong ngưỡng tồn kho an toàn.</span>
                  </div>
                )}

                <div>
                  <h3 className="mb-2 text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                    Dòng chảy tồn kho (Đầu kỳ → Nhập thêm → Bán ra → Cuối kỳ)
                  </h3>
                  <WaterfallChart steps={simResult.waterfall_steps} />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Inspector Rail: Compact Model Strip + AI Chat */}
        <aside className="min-w-0 space-y-5">
          <section className="rounded-xl border border-neutral-200 bg-white">
            <div className="border-b border-neutral-200 px-4 py-3">
              <h2 className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
                Độ tin cậy Model ML
              </h2>
            </div>
            <div className="grid grid-cols-2 divide-x divide-neutral-200">
              <div className="p-4">
                <p className="text-[11px] font-medium text-neutral-500">
                  Dự báo nhu cầu
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="tabular-nums text-2xl font-bold text-neutral-900">
                    {demandModel?.accuracy_score ?? 76}%
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      demandModel?.loaded ? "text-[#047857]" : "text-[#B45309]"
                    }`}
                  >
                    {demandModel?.loaded ? "Đã tải" : "Dự phòng"}
                  </span>
                </div>
              </div>
              <div className="p-4">
                <p className="text-[11px] font-medium text-neutral-500">
                  Tối ưu tồn kho
                </p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="tabular-nums text-2xl font-bold text-neutral-900">
                    {invModel?.accuracy_score ?? 81}%
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      invModel?.loaded ? "text-[#047857]" : "text-[#B45309]"
                    }`}
                  >
                    {invModel?.loaded ? "Đã tải" : "Dự phòng"}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <ChatWidget activeProduct={activeProduct} />
        </aside>
      </div>
    </div>
  );
}
