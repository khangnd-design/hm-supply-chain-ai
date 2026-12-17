import { useState } from "react";
import { Bot, Send } from "lucide-react";
import { api } from "../api/client";
import type { ChatMessage, ProductItem } from "../types";

interface ChatWidgetProps {
  activeProduct: ProductItem | null;
}

const QUICK_PROMPTS = [
  "Sản phẩm nào bán chạy nhất?",
  "Mã nào sắp hết hàng?",
  "Chi phí lưu kho cao nhất?",
  "Dự báo sản phẩm đang chọn",
];

function renderFormattedText(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-neutral-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-neutral-200/70 px-1 py-0.5 font-mono text-[11px] text-neutral-900"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

export function ChatWidget({ activeProduct }: ChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Xin chào! Em hỗ trợ tra cứu tồn kho, cảnh báo đứt hàng và tính đề xuất nhập hàng cho Top 100 sản phẩm H&M. Anh/chị cần kiểm tra mã nào?",
      mode: "local_fallback",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = { role: "user", content: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await api.sendChat(trimmed, nextHistory, activeProduct?.article_id);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply,
          mode: res.mode,
          intent: res.intent,
          warning: res.warning,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Không thể kết nối máy chủ AI.";
      setErrorMsg(msg);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Lỗi kết nối: ${msg}`,
          mode: "local_fallback",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="flex h-[500px] flex-col rounded-xl border border-neutral-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Bot className="h-4 w-4 shrink-0 text-[#0F4C81]" strokeWidth={1.75} />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-neutral-900">
              Trợ lý Kho vận AI
            </h3>
            <p className="text-[11px] text-neutral-500">
              Hỏi nhanh theo mã hoặc tên sản phẩm
            </p>
          </div>
        </div>
        {activeProduct && (
          <span className="tabular-nums shrink-0 rounded-md bg-neutral-100 px-2 py-1 font-mono text-[11px] font-medium text-neutral-700">
            #{activeProduct.article_id}
          </span>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                msg.role === "user"
                  ? "bg-neutral-900 text-white"
                  : "border border-neutral-200 bg-[#F9FAFB] text-neutral-800"
              }`}
            >
              {msg.role === "user" ? msg.content : renderFormattedText(msg.content)}
              {msg.role === "assistant" && msg.mode && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/80 pt-1.5 text-[10px] text-neutral-500">
                  <span className="font-mono">
                    {msg.mode === "gemini" ? "Gemini AI" : "Local Engine"}
                  </span>
                  {msg.warning && <span className="text-[#B45309]">{msg.warning}</span>}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <p className="text-xs text-neutral-500">Đang phân tích dữ liệu...</p>
        )}
      </div>

      <div className="border-t border-neutral-200 p-3">
        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(q)}
              className="rounded-md border border-neutral-200 bg-[#F9FAFB] px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition-[border-color,background-color,color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
        {errorMsg && (
          <p className="mb-2 text-[11px] text-[#BE123C]">{errorMsg}</p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Nhập câu hỏi hoặc mã SP (VD: 507909001)..."
            className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs text-neutral-900 placeholder-neutral-400 transition-[border-color] duration-150 focus:border-neutral-900 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Gửi câu hỏi"
            className="flex items-center justify-center rounded-lg bg-[#111827] px-3 py-2 text-white transition-[background-color] duration-150 hover:bg-neutral-800 disabled:opacity-40"
          >
            <Send className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </form>
      </div>
    </section>
  );
}
