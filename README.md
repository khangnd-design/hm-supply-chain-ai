# H&M Supply Chain AI Control Tower

Ứng dụng web Full-stack (FastAPI + React/Vite/Tailwind) hỗ trợ dự báo nhu cầu bán ra, tối ưu tồn kho an toàn, mô phỏng chuỗi cung ứng và trợ lý AI Chatbot tra cứu kho vận cho Top 100 sản phẩm H&M.

## Cấu trúc thư mục
- `backend/` — FastAPI + scikit-learn (`model_1_monthly_demand_v3.pkl`, `model_2_inventory.pkl`) + Hybrid AI Chatbot (`google-genai` + Local fallback)
- `frontend/` — React 19 + TypeScript + Vite + Tailwind CSS v4 + Recharts

## Cấu hình Gemini API (tùy chọn)
1. Sao chép file `backend/.env.example` thành `backend/.env`.
2. Điền key vào `GEMINI_API_KEY=...` (nếu bỏ trống, chatbot vẫn hoạt động đầy đủ ở chế độ **Local Engine** dựa trên dữ liệu và model ML thực tế).

## Cách chạy dự án

### Cách 1: Chạy nhanh bằng script
```powershell
.\start.ps1
```

### Cách 2: Chạy thủ công từng phần
**Backend (port 8000):**
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

**Frontend (port 5173):**
```powershell
cd frontend
npm.cmd run dev
```

Truy cập web tại: `http://localhost:5173`
API Docs tại: `http://127.0.0.1:8000/docs`
