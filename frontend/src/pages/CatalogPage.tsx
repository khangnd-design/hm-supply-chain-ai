import { useEffect, useState } from "react";
import { Download, PlayCircle, Search } from "lucide-react";
import { api } from "../api/client";
import type { CatalogSummary, ProductItem } from "../types";

interface CatalogPageProps {
  onSimulateProduct: (articleId: number) => void;
}

export function CatalogPage({ onSimulateProduct }: CatalogPageProps) {
  const [items, setItems] = useState<ProductItem[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const [summary, setSummary] = useState<CatalogSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("all");
  const [complexity, setComplexity] = useState("all");
  const [riskLevel, setRiskLevel] = useState("all");
  const [sortBy, setSortBy] = useState("weekly_velocity");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    void api.getProductsSummary().then(setSummary).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void api
      .getProducts({
        search,
        group,
        complexity,
        risk_level: riskLevel,
        sort_by: sortBy,
        sort_dir: sortDir,
      })
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setGroups(res.groups);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Lỗi tải danh sách sản phẩm.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, group, complexity, riskLevel, sortBy, sortDir]);

  const exportUrl = api.getExportCsvUrl({
    search,
    group,
    complexity,
    risk_level: riskLevel,
    sort_by: sortBy,
    sort_dir: sortDir,
  });

  const riskBadge = (risk: ProductItem["risk_level"]) => {
    if (risk === "high") {
      return (
        <span className="inline-block rounded-md bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#BE123C]">
          Cao
        </span>
      );
    }
    if (risk === "medium") {
      return (
        <span className="inline-block rounded-md bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#B45309]">
          Trung bình
        </span>
      );
    }
    return (
      <span className="inline-block rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#047857]">
        An toàn
      </span>
    );
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Kho Top 100 Sản phẩm
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Tra cứu tồn kho, mức rủi ro đứt hàng và chuyển nhanh sang mô phỏng nhập hàng.
          </p>
        </div>

        <a
          href={exportUrl}
          className="tabular-nums inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 transition-[background-color,border-color] duration-150 hover:border-neutral-400 hover:bg-neutral-50"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
          Xuất CSV ({items.length})
        </a>
      </header>

      {/* Unified Summary Strip */}
      {summary && (
        <section className="grid grid-cols-2 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Tổng tồn kho
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
              {summary.total_inventory_units.toLocaleString("en-US")} SP
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Phí lưu kho / tháng
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-neutral-900">
              ${summary.total_monthly_holding_cost.toLocaleString("en-US")}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Mã rủi ro cao
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-[#BE123C]">
              {summary.high_risk_count} / {summary.total_products}
            </p>
          </div>
          <div className="p-4">
            <p className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Lead Time trung bình
            </p>
            <p className="tabular-nums mt-1 text-xl font-bold text-[#0F4C81]">
              {summary.avg_lead_time_days} ngày
            </p>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 md:grid-cols-2 xl:grid-cols-5">
        <div className="relative xl:col-span-2">
          <Search className="absolute top-2.5 left-3 h-4 w-4 text-neutral-400" strokeWidth={1.75} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, loại SP hoặc article_id..."
            aria-label="Tìm sản phẩm"
            className="w-full rounded-lg border border-neutral-300 bg-white py-2 pr-3 pl-9 text-xs text-neutral-900 placeholder-neutral-400 focus:border-neutral-900 focus:outline-none"
          />
        </div>

        <select
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          aria-label="Lọc theo nhóm hàng"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
        >
          <option value="all">Tất cả nhóm hàng</option>
          {groups.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          value={complexity}
          onChange={(e) => setComplexity(e.target.value)}
          aria-label="Lọc theo độ khó gia công"
          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
        >
          <option value="all">Mọi độ khó</option>
          <option value="B">Cơ bản (B)</option>
          <option value="C">Phức tạp (C)</option>
        </select>

        <div className="flex gap-2">
          <select
            value={riskLevel}
            onChange={(e) => setRiskLevel(e.target.value)}
            aria-label="Lọc theo mức rủi ro"
            className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
          >
            <option value="all">Mọi rủi ro</option>
            <option value="high">Cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">An toàn</option>
          </select>

          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [col, dir] = e.target.value.split(":");
              setSortBy(col);
              setSortDir(dir as "asc" | "desc");
            }}
            aria-label="Sắp xếp"
            className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none"
          >
            <option value="weekly_velocity:desc">Bán chạy nhất</option>
            <option value="weeks_of_supply:asc">Sắp hết hàng</option>
            <option value="total_holding_cost:desc">Lưu kho cao nhất</option>
            <option value="price:desc">Giá cao nhất</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] p-3.5 text-xs text-[#BE123C]">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="max-h-[560px] overflow-y-auto overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed text-left text-xs">
            <thead className="sticky top-0 border-b border-neutral-200 bg-[#F9FAFB] text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              <tr>
                <th className="w-[88px] px-2.5 py-3 whitespace-nowrap">Mã SP</th>
                <th className="px-2.5 py-3">Sản phẩm &amp; Nhóm</th>
                <th className="w-[66px] px-2.5 py-3 text-right whitespace-nowrap">Giá</th>
                <th className="w-[74px] px-2.5 py-3 text-right whitespace-nowrap">Bán/tuần</th>
                <th className="w-[72px] px-2.5 py-3 text-right whitespace-nowrap">Tồn kho</th>
                <th className="w-[68px] px-2.5 py-3 text-right whitespace-nowrap">Safety</th>
                <th className="w-[50px] px-2.5 py-3 text-right whitespace-nowrap">Lead</th>
                <th className="w-[86px] px-2.5 py-3 text-center whitespace-nowrap">Rủi ro</th>
                <th className="w-[98px] px-2.5 py-3 text-right whitespace-nowrap">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-neutral-700">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-neutral-500">
                    Đang tải dữ liệu sản phẩm...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-neutral-500">
                    Không có sản phẩm nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.article_id}
                    className="transition-[background-color] duration-150 hover:bg-neutral-50"
                  >
                    <td className="tabular-nums px-2.5 py-2.5 font-mono font-medium whitespace-nowrap text-[#0F4C81]">
                      {item.article_id}
                    </td>
                    <td className="px-2.5 py-2.5">
                      <div className="truncate font-semibold text-neutral-900" title={item.prod_name}>
                        {item.prod_name}
                      </div>
                      <div
                        className="truncate text-[11px] text-neutral-500"
                        title={`${item.product_group_name} · ${item.product_type_name}`}
                      >
                        {item.product_group_name} ·{" "}
                        {item.complexity_status === "C" ? "Phức tạp (C)" : "Cơ bản (B)"}
                      </div>
                    </td>
                    <td className="tabular-nums px-2.5 py-2.5 text-right font-medium whitespace-nowrap text-neutral-900">
                      ${item.price.toFixed(2)}
                    </td>
                    <td className="tabular-nums px-2.5 py-2.5 text-right font-semibold whitespace-nowrap text-neutral-900">
                      {item.weekly_velocity.toLocaleString("en-US")}
                    </td>
                    <td className="tabular-nums px-2.5 py-2.5 text-right whitespace-nowrap">
                      {item.Initial_Inventory.toLocaleString("en-US")}
                    </td>
                    <td className="tabular-nums px-2.5 py-2.5 text-right whitespace-nowrap text-neutral-500">
                      {item.safety_stock.toLocaleString("en-US")}
                    </td>
                    <td className="tabular-nums px-2.5 py-2.5 text-right whitespace-nowrap">
                      {item.Lead_Time_Days}d
                    </td>
                    <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                      {riskBadge(item.risk_level)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSimulateProduct(item.article_id)}
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-semibold whitespace-nowrap text-neutral-800 transition-[background-color,border-color] duration-150 hover:border-[#C8102E] hover:text-[#C8102E]"
                      >
                        <PlayCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                        Mô phỏng
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
