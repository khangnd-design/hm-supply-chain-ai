import { Database, LayoutDashboard, Settings } from "lucide-react";
import type { NavTab } from "../types";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  modelsHealthy: boolean;
  geminiConfigured: boolean;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dự báo & Mô phỏng", icon: LayoutDashboard },
  { id: "catalog", label: "Kho Top 100", icon: Database },
  { id: "admin", label: "Hệ thống & AI", icon: Settings },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  modelsHealthy,
  geminiConfigured,
}: SidebarProps) {
  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-neutral-200 bg-white px-4 py-4 lg:min-h-screen lg:w-[228px] lg:border-r lg:border-b-0 lg:px-3.5 lg:py-5">
      <div>
        <div className="mb-5 flex items-center gap-3 border-b border-neutral-200 pb-4 lg:flex-col lg:items-start lg:gap-2">
          <img
            src="/logo.jpg"
            alt="H&M Supply Chain"
            className="h-10 w-auto rounded object-contain"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-[#C8102E] uppercase">
              Supply Chain AI
            </p>
            <p className="truncate text-xs text-neutral-500">
              Control Tower
            </p>
          </div>
        </div>

        <nav className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition-[background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isActive
                    ? "bg-[#FEF2F2] font-semibold text-[#C8102E]"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-1.5 left-0 hidden w-[3px] rounded-r bg-[#C8102E] lg:block"
                  />
                )}
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="mt-6 hidden space-y-2 border-t border-neutral-200 pt-4 text-xs lg:block">
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-500">ML Pipeline</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
            <span
              className={`h-2 w-2 rounded-full ${
                modelsHealthy ? "bg-[#047857]" : "bg-[#B45309]"
              }`}
            />
            {modelsHealthy ? "Sẵn sàng" : "Đang tải"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-neutral-500">Chatbot</span>
          <span className="font-mono text-[11px] font-medium text-neutral-700">
            {geminiConfigured ? "Gemini | Local" : "Local Engine"}
          </span>
        </div>
      </div>
    </aside>
  );
}
