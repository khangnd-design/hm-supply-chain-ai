import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  RefreshCw,
  Save,
  XCircle,
} from "lucide-react";
import { api } from "../api/client";
import type { AdminStatusResponse, GuardrailConfig } from "../types";

interface AdminPageProps {
  adminStatus: AdminStatusResponse | null;
  onStatusUpdated: (status: AdminStatusResponse) => void;
}

export function AdminPage({ adminStatus, onStatusUpdated }: AdminPageProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [config, setConfig] = useState<GuardrailConfig>({
    enable_guardrail: true,
    min_safety_multiplier: 1.2,
    event_boost_rate: 0.05,
    discount_boost_rate: 0.15,
  });

  useEffect(() => {
    if (adminStatus?.guardrail) {
      setConfig(adminStatus.guardrail);
    }
  }, [adminStatus]);

  const handleReload = async () => {
    setLoading(true);
    setFeedback(null);
    setError(null);
    try {
      const updated = await api.reloadSystem();
      onStatusUpdated(updated);
      setFeedback("Đã tải lại dữ liệu CSV và 2 model ML thành công.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi reload hệ thống.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const updated = await api.updateGuardrailConfig(config);
      onStatusUpdated(updated);
      setFeedback("Đã lưu cấu hình Business Guardrail.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi lưu cấu hình.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
            Hệ thống &amp; Cấu hình AI
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Kiểm tra trạng thái model Machine Learning, Gemini API và điều chỉnh ngưỡng an toàn tồn kho.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleReload()}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 transition-[background-color,border-color] duration-150 hover:border-neutral-400 hover:bg-neutral-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} strokeWidth={1.75} />
          Tải lại Model &amp; Dữ liệu
        </button>
      </header>

      {feedback && (
        <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-2.5 text-xs font-medium text-[#065F46]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-4 py-2.5 text-xs font-medium text-[#BE123C]">
          {error}
        </div>
      )}

      {/* Unified System Strip */}
      {adminStatus && (
        <section className="grid grid-cols-1 divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                Trạng thái hệ thống
              </span>
              {adminStatus.status === "healthy" ? (
                <CheckCircle2 className="h-4 w-4 text-[#047857]" strokeWidth={1.75} />
              ) : (
                <XCircle className="h-4 w-4 text-[#B45309]" strokeWidth={1.75} />
              )}
            </div>
            <p className="mt-1.5 text-xl font-bold text-neutral-900 uppercase">
              {adminStatus.status === "healthy" ? "Sẵn sàng" : adminStatus.status}
            </p>
            <p className="tabular-nums mt-0.5 text-xs text-neutral-500">
              Dataset: {adminStatus.dataset_rows} sản phẩm
            </p>
          </div>

          <div className="p-4">
            <span className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Gemini AI Chatbot
            </span>
            <p className="mt-1.5 text-xl font-bold text-neutral-900">
              {adminStatus.gemini_configured ? "Đã gắn API Key" : "Chế độ Local"}
            </p>
            <p className="mt-0.5 font-mono text-xs text-neutral-500">
              {adminStatus.gemini_model} · backend/.env
            </p>
          </div>

          <div className="p-4">
            <span className="text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
              Business Guardrail
            </span>
            <p className="mt-1.5 text-xl font-bold text-neutral-900">
              {adminStatus.guardrail.enable_guardrail ? "Đang bật" : "Đang tắt"}
            </p>
            <p className="tabular-nums mt-0.5 text-xs text-neutral-500">
              Hệ số tồn an toàn: {adminStatus.guardrail.min_safety_multiplier}x
            </p>
          </div>
        </section>
      )}

      {/* Asymmetric Layout: Left = Models, Right = Guardrail Form */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        {/* ML Models */}
        <section className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white">
          <div className="px-5 py-3.5">
            <h2 className="text-sm font-semibold text-neutral-900">
              Danh sách Model Machine Learning
            </h2>
          </div>
          {adminStatus?.models.map((m) => (
            <div key={m.name} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Cpu className="h-4 w-4 shrink-0 text-[#0F4C81]" strokeWidth={1.75} />
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-900">{m.name}</h3>
                    <p className="tabular-nums text-xs text-neutral-500">
                      {m.model_class ?? "Chưa tải được"} · Accuracy: {m.accuracy_score}%
                    </p>
                  </div>
                </div>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    m.loaded
                      ? "bg-[#ECFDF5] text-[#047857]"
                      : "bg-[#FFF1F2] text-[#BE123C]"
                  }`}
                >
                  {m.loaded ? "Loaded" : "Error"}
                </span>
              </div>

              {m.error && (
                <p className="mt-3 rounded-lg bg-[#FFF1F2] p-2.5 text-xs text-[#BE123C]">
                  {m.error}
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.feature_names.map((f) => (
                  <span
                    key={f}
                    className="rounded border border-neutral-200 bg-[#F9FAFB] px-2 py-0.5 font-mono text-[11px] text-neutral-700"
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Guardrail Form */}
        <form
          onSubmit={(e) => void handleSaveConfig(e)}
          className="h-fit rounded-xl border border-neutral-200 bg-white p-5"
        >
          <h2 className="border-b border-neutral-200 pb-3 text-sm font-semibold text-neutral-900">
            Cấu hình Business Guardrail
          </h2>

          <div className="mt-4 space-y-4">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-neutral-800">
              <input
                type="checkbox"
                checked={config.enable_guardrail}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    enable_guardrail: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#C8102E]"
              />
              Bật Guardrail chống cháy kho
            </label>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Hệ số an toàn tối thiểu (1.0 – 3.0)
              </label>
              <input
                type="number"
                step="0.05"
                min="1.0"
                max="3.0"
                value={config.min_safety_multiplier}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    min_safety_multiplier: Number(e.target.value),
                  }))
                }
                className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Hệ số tăng mỗi ngày Event
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="0.5"
                value={config.event_boost_rate}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    event_boost_rate: Number(e.target.value),
                  }))
                }
                className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Hệ số tăng khi Giảm giá
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="1.0"
                value={config.discount_boost_rate}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    discount_boost_rate: Number(e.target.value),
                  }))
                }
                className="tabular-nums w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-xs font-semibold text-white transition-[background-color] duration-150 hover:bg-neutral-800 disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
            {saving ? "Đang lưu..." : "Lưu cấu hình"}
          </button>
        </form>
      </div>
    </div>
  );
}
