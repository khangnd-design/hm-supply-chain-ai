import { useEffect, useState } from "react";
import { api } from "./api/client";
import { Sidebar } from "./components/Sidebar";
import { AdminPage } from "./pages/AdminPage";
import { CatalogPage } from "./pages/CatalogPage";
import { DashboardPage } from "./pages/DashboardPage";
import type { AdminStatusResponse, NavTab, ProductItem } from "./types";

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [selectedArticleId, setSelectedArticleId] = useState<number | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatusResponse | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getProducts(), api.getAdminStatus()])
      .then(([prodRes, statusRes]) => {
        if (cancelled) return;
        setProducts(prodRes.items);
        if (prodRes.items.length > 0) {
          setSelectedArticleId(prodRes.items[0].article_id);
        }
        setAdminStatus(statusRes);
      })
      .catch((err) => {
        if (cancelled) return;
        setBootError(
          err instanceof Error
            ? err.message
            : "Không thể kết nối Backend API (http://127.0.0.1:8000)."
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSimulateProduct = (articleId: number) => {
    setSelectedArticleId(articleId);
    setActiveTab("dashboard");
  };

  const modelsHealthy =
    adminStatus?.models.every((m) => m.loaded) ?? false;

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#111827] lg:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        modelsHealthy={modelsHealthy}
        geminiConfigured={adminStatus?.gemini_configured ?? false}
      />

      <main className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-7">
        <div className="mx-auto max-w-[1440px]">
          {bootError && (
            <div className="mb-5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4 text-xs text-[#BE123C]">
              <strong>Lỗi kết nối hệ thống:</strong> {bootError}. Hãy chắc chắn Backend FastAPI đang chạy tại cổng 8000.
            </div>
          )}

          {activeTab === "dashboard" && (
            <DashboardPage
              products={products}
              selectedArticleId={selectedArticleId}
              onSelectArticleId={setSelectedArticleId}
              adminStatus={adminStatus}
            />
          )}

          {activeTab === "catalog" && (
            <CatalogPage onSimulateProduct={handleSimulateProduct} />
          )}

          {activeTab === "admin" && (
            <AdminPage
              adminStatus={adminStatus}
              onStatusUpdated={setAdminStatus}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
