# H&M Supply Chain AI Control Tower

H&M Supply Chain AI Control Tower là ứng dụng web full-stack (FastAPI + React 19/TypeScript) dự báo nhu cầu bán hàng tháng, đề xuất lượng đặt nhập có lớp Business Guardrail và tích hợp trợ lý AI hỏi đáp kho vận trực tiếp trên tập Top 100 sản phẩm H&M.

## Bài toán giải quyết

Mô hình hồi quy thuần túy dễ dự báo thấp hơn nhu cầu thực tế khi có đợt giảm giá hoặc tháng cao điểm sự kiện, dẫn đến thiếu hàng nếu dùng nguyên đầu ra thô để đặt nhập. Hệ thống kết hợp 2 mô hình `HistGradientBoostingRegressor` với các ngưỡng an toàn Business Guardrail chỉnh được lúc runtime, đồng thời tách rõ biến động tồn kho qua biểu đồ Waterfall 5 bước để người vận hành kiểm chứng từng con số trước khi chốt đơn.

## Tính năng chính

- **Mô phỏng 2 tầng ML + Business Guardrail (`ml_service.py`):**
  - **Model 1 (`model_1_monthly_demand_v3.pkl` — `HistGradientBoostingRegressor`):** Dự báo nhu cầu tháng từ 6 đặc trưng (`price_mean`, `complexity_status_num`, `weekly_velocity`, `month`, `event_sales_count`, `is_discounted`).
  - **Model 2 (`model_2_inventory.pkl` — `HistGradientBoostingRegressor`):** Ước tính tồn kho mục tiêu từ 6 đặc trưng (`price`, `Lead_Time_Days`, `Holding_Cost_Monthly`, `complexity_status_num`, `day_category_num`, `weekly_velocity`).
  - **Business Guardrail & Waterfall:** Áp sàn nhu cầu tối thiểu `weekly_velocity * 4 * (1 + event_count * event_boost_rate + is_discounted * discount_boost_rate)` và sàn tồn kho `>= base_demand * min_safety_multiplier` (mặc định `1.2x`), ghi rõ `guardrail_reason` khi kích hoạt, tính Safety Stock (`1.65 * sqrt(weekly_velocity) * sqrt(lead_time / 7) * store_scale`) và hiển thị Waterfall 5 bước (`Tồn đầu kỳ -> + Lệnh nhập -> = Tổng sẵn có -> - Dự báo bán -> = Tồn cuối kỳ`).
- **Danh mục Top 100 & Phân loại rủi ro (`data_service.py`, `CatalogPage.tsx`):** Tự tính `safety_stock`, `weeks_of_supply`, `total_holding_cost`, gắn nhãn rủi ro đứt hàng (`high` < 0.30 tuần, `medium` < 0.45 tuần, `low` >= 0.45 tuần), hỗ trợ tìm kiếm/lọc/sắp xếp, xuất CSV đúng bộ lọc và chuyển thẳng sản phẩm sang màn hình mô phỏng.
- **Trợ lý AI Hybrid (`chat_service.py`, `ChatWidget.tsx`):** Phân tích intent tiếng Việt và lấy số liệu trực tiếp từ Pandas/ML trước; nếu có `GEMINI_API_KEY` sẽ gọi `google-genai` (`gemini-2.5-flash`) kèm dữ liệu đã kiểm chứng, nếu thiếu key hoặc lỗi API sẽ tự động fallback về bộ trả lời Local giữ nguyên số liệu chính xác.
- **Quản trị & Cấu hình Runtime (`AdminPage.tsx`):** Kiểm tra trạng thái tải CSV/2 model ML/Gemini, reload nóng dữ liệu và model (`POST /api/admin/reload`) và cập nhật các tham số Guardrail trực tiếp (`PUT /api/admin/config`).

## Kiến trúc hệ thống

```mermaid
flowchart LR
    UI["React 19 + Vite UI"] --> Proxy["Vite Proxy (/api)"]
    Proxy --> API["FastAPI (app/main.py)"]
    API --> Data["DataService (top_100_products.csv)"]
    API --> ML["MLService (Model 1 + Model 2 + Guardrail)"]
    API --> Chat["ChatService (Grounding -> Gemini / Local Fallback)"]
```

## API Endpoints chính

| Method & Path | Chức năng |
| :--- | :--- |
| `GET /api/health` | Kiểm tra trạng thái API, dataset và 2 model ML |
| `GET /api/products` | Lọc, tìm kiếm, sắp xếp danh sách sản phẩm Top 100 |
| `GET /api/products/summary` | Thống kê tổng quan tồn kho, chi phí lưu kho và phân bố rủi ro |
| `GET /api/products/export` | Xuất file CSV theo bộ lọc hiện tại |
| `GET /api/products/{article_id}` | Lấy chi tiết 1 sản phẩm theo `article_id` |
| `POST /api/forecast/simulate` | Chạy mô phỏng 2 model ML + Guardrail và trả về 5 bước Waterfall |
| `POST /api/chat` | Hỏi đáp AI Hybrid theo ngữ cảnh sản phẩm đang chọn |
| `GET /api/admin/status` | Xem trạng thái model, dataset, Gemini và cấu hình Guardrail |
| `POST /api/admin/reload` | Nạp lại CSV và 2 file `.pkl` mà không cần khởi động lại server |
| `PUT /api/admin/config` | Cập nhật hệ số Business Guardrail lúc runtime |

## Cài đặt & Chạy dự án

### Yêu cầu môi trường
- Python >= 3.11 (yêu cầu đúng `scikit-learn==1.7.2` để load 2 file `.pkl`)
- Node.js >= 20 và npm

### Cài đặt lần đầu
**Backend:**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
copy .env.example .env
```

**Frontend:**
```powershell
cd frontend
npm.cmd install
```

### Khởi chạy ứng dụng
```powershell
# Cách 1: Chạy nhanh trên Windows (tự đợi /api/health rồi mở trình duyệt)
.\run_web.bat

# Cách 2: Chạy bằng PowerShell script
.\start.ps1
```

Hoặc chạy thủ công từng tiến trình:
```powershell
# Terminal 1 — Backend (port 8000)
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

# Terminal 2 — Frontend (port 5173)
cd frontend
npm.cmd run dev
```

Truy cập giao diện tại `http://localhost:5173` và API Docs tại `http://127.0.0.1:8000/docs`.

### Kiểm thử & Build
```powershell
# Backend tests
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend type-check & production build
cd frontend
npm.cmd run build
```

## Cấu hình môi trường (`backend/.env`)

| Biến | Mặc định (`backend/.env.example`) | Mục đích |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(trống)* | API key Gemini (bỏ trống để chạy hoàn toàn ở chế độ Local Fallback) |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Tên model Gemini dùng trong `ChatService` |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Danh sách origin được phép gọi API (phân tách bởi dấu phẩy) |

## Cấu trúc thư mục

| Đường dẫn | Vai trò |
| :--- | :--- |
| `backend/app/routers/` | Các nhóm route REST API (`products`, `forecast`, `chat`, `admin`) |
| `backend/app/services/` | Logic nghiệp vụ: `data_service.py`, `ml_service.py`, `chat_service.py` |
| `backend/data/` | Dataset `top_100_products.csv` và 2 model `.pkl` đã huấn luyện |
| `backend/tests/` | Bộ test API bằng `pytest` + `httpx` |
| `frontend/src/pages/` | 3 màn hình chính: `DashboardPage.tsx`, `CatalogPage.tsx`, `AdminPage.tsx` |
| `frontend/src/components/` | `Sidebar.tsx`, `WaterfallChart.tsx`, `ChatWidget.tsx` |
| `run_web.bat`, `start.ps1` | Script khởi chạy đồng thời Backend và Frontend trên Windows |

## Giới hạn hiện tại & Lưu ý triển khai

- **Cấu hình Guardrail lưu in-memory:** Mọi thay đổi gửi qua `PUT /api/admin/config` chỉ giữ trên RAM của process backend hiện tại và sẽ quay về giá trị mặc định trong `app/config.py` khi khởi động lại server.
- **Ràng buộc phiên bản `scikit-learn`:** Hai file `.pkl` được serialize bằng `scikit-learn==1.7.2`; nếu nâng cấp thư viện, cần huấn luyện và lưu lại model tương ứng.
- **Nguồn dữ liệu tĩnh & ngữ cảnh chatbot:** Dữ liệu đọc từ file tĩnh `backend/data/top_100_products.csv` (chưa kết nối ERP/CSDL). Khi người dùng hỏi dự báo nhanh một mã hàng qua chat, `ChatService` dùng bộ nhận diện từ khóa và mặc định các tham số mô phỏng (`month=11`, `event_count=3`, `is_discounted=False`, `store_scale=1`).
