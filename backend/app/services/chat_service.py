import logging
import re
from typing import Optional, Tuple
from google import genai

from app.config import settings
from app.schemas import ChatRequest, ChatResponse, ProductItem, SimulationRequest
from app.services.data_service import data_service
from app.services.ml_service import ml_service

logger = logging.getLogger(__name__)


class ChatService:
    """Hybrid AI Assistant combining deterministic dataset/ML grounding with optional Gemini LLM."""

    @staticmethod
    def _is_greeting(text: str) -> bool:
        cleaned = text.strip().lower()
        greetings = ("chào", "chao", "hello", "hi", "xin chào", "hey")
        return len(cleaned) <= 25 and any(g in cleaned for g in greetings)

    def _detect_intent_and_entity(
        self, message: str, active_article_id: Optional[int]
    ) -> Tuple[str, Optional[ProductItem]]:
        text = message.lower()

        if self._is_greeting(text):
            return "chao_hoi", None

        # 1. Try matching explicit article_id in message
        matched_product: Optional[ProductItem] = None
        for num in re.findall(r"\b\d{6,12}\b", text):
            found = data_service.find_by_name_or_id(num)
            if found is not None:
                matched_product = found
                break

        # 2. Try matching product name from catalog
        if matched_product is None and data_service.df is not None:
            for prod_name in data_service.df["prod_name"].astype(str).unique():
                clean_name = re.sub(r"[\.\(\)\d]", "", prod_name.lower()).strip()
                if len(clean_name) >= 3 and clean_name in text:
                    matched_product = data_service.find_by_name_or_id(prod_name)
                    if matched_product is not None:
                        break

        # 3. Classify intent
        if any(k in text for k in ("tồn lâu", "lâu nhất", "cũ nhất")):
            return "ton_lau_nhat", matched_product
        if any(k in text for k in ("bán chạy", "chạy nhất", "top seller")):
            return "ban_chay_nhat", matched_product
        if any(k in text for k in ("chi phí", "tốn kém", "lưu kho")):
            return "chi_phi_luu_kho_cao", matched_product
        if any(k in text for k in ("sắp hết", "hết hàng", "đứt hàng", "rủi ro", "cháy kho")):
            return "sap_het_hang", matched_product
        if any(k in text for k in ("giá cao", "đắt nhất", "giá trị nhất")):
            return "gia_cao_nhat", matched_product
        if any(k in text for k in ("tổng quan", "thống kê", "toàn kho", "summary")):
            return "tong_quan_kho", matched_product

        # Fallback to active product if user asks about "sản phẩm này / mã này / dự báo"
        if matched_product is None and active_article_id is not None:
            if any(
                k in text
                for k in (
                    "này",
                    "đang chọn",
                    "dự báo",
                    "nhập",
                    "tồn kho",
                    "chi phí",
                    "an toàn",
                    "forecast",
                )
            ):
                matched_product = data_service.get_product(active_article_id)

        if matched_product is not None:
            return "du_bao_san_pham", matched_product

        return "kiem_tra_ton_kho", None

    def _build_product_forecast_report(self, product: ProductItem) -> Tuple[str, str]:
        sim_req = SimulationRequest(
            article_id=product.article_id,
            price=product.price,
            month=11,
            current_stock=product.Initial_Inventory,
            weekly_velocity=float(product.weekly_velocity),
            lead_time=product.Lead_Time_Days,
            complexity="C" if product.complexity_status == "C" else "B",
            holding_cost=product.Holding_Cost_Monthly,
            event_count=3,
            is_discounted=False,
            store_scale=1,
            day_category_num=0,
        )
        sim = ml_service.simulate(sim_req)
        reply = (
            f"Báo cáo dự báo cho **{product.prod_name}** (Mã: `{product.article_id}`):\n"
            f"- **Forecasted_Demand (Nhu cầu dự báo):** {sim.forecasted_demand:,} sản phẩm\n"
            f"- **Safety_Stock (Tồn kho an toàn):** {sim.safety_stock:,.2f} sản phẩm\n"
            f"- **Optimal_Order_Quantity (Đề xuất nhập thêm):** {sim.order_quantity:,} sản phẩm (tồn hiện có: {product.Initial_Inventory:,})\n"
            f"- **Estimated_Cost (Chi phí nhập ước tính):** ${sim.estimated_cost:,.2f}\n\n"
            f"Nhận định: Lead time chuẩn {product.Lead_Time_Days} ngày, gia công {'Khó (C)' if product.complexity_status == 'C' else 'Cơ bản (B)'}, "
            f"tồn kho hiện tại đủ đáp ứng khoảng {product.weeks_of_supply:.2f} tuần bán."
        )
        context = (
            f"Product={product.prod_name} ({product.article_id}), Group={product.product_group_name}, "
            f"Price=${product.price:.2f}, CurrentStock={product.Initial_Inventory}, LeadTime={product.Lead_Time_Days}d, "
            f"WeeklyVelocity={product.weekly_velocity}, Complexity={product.complexity_status}, "
            f"Forecasted_Demand={sim.forecasted_demand}, Safety_Stock={sim.safety_stock}, "
            f"Optimal_Order_Quantity={sim.order_quantity}, Estimated_Cost=${sim.estimated_cost:.2f}"
        )
        return reply, context

    def _build_local_response(
        self, intent: str, product: Optional[ProductItem]
    ) -> Tuple[str, Optional[ProductItem], str]:
        df = data_service.df
        if df is None or df.empty:
            return "Hiện dữ liệu sản phẩm chưa sẵn sàng để tra cứu.", None, ""

        if intent == "chao_hoi":
            msg = (
                "Dạ em chào anh/chị! Em là trợ lý AI Control Tower hỗ trợ tra cứu tồn kho, "
                "cảnh báo đứt hàng và dự báo nhập hàng cho Top 100 sản phẩm H&M. "
                "Anh/chị muốn kiểm tra mã hàng nào hôm nay ạ?"
            )
            return msg, None, "Greeting"

        if intent == "du_bao_san_pham" and product is not None:
            reply, ctx = self._build_product_forecast_report(product)
            return reply, product, ctx

        if intent == "ton_lau_nhat":
            row = df.sort_values(by="t_dat", ascending=True).iloc[0]
            prod = data_service.get_product(int(row["article_id"]))
            msg = (
                f"Sản phẩm tồn lâu nhất là **{row['prod_name']}** (Mã: `{row['article_id']}`), "
                f"ghi nhận từ ngày `{row['t_dat']}`, tồn hiện tại {int(row['Initial_Inventory']):,} sản phẩm."
            )
            return msg, prod, msg

        if intent == "ban_chay_nhat":
            row = df.sort_values(by="weekly_velocity", ascending=False).iloc[0]
            prod = data_service.get_product(int(row["article_id"]))
            msg = (
                f"Sản phẩm bán chạy nhất là **{row['prod_name']}** (Mã: `{row['article_id']}`) "
                f"với tốc độ tiêu thụ **{int(row['weekly_velocity']):,} sản phẩm/tuần**."
            )
            return msg, prod, msg

        if intent == "chi_phi_luu_kho_cao":
            row = df.sort_values(by="total_holding_cost", ascending=False).iloc[0]
            prod = data_service.get_product(int(row["article_id"]))
            msg = (
                f"Sản phẩm tốn chi phí lưu kho cao nhất là **{row['prod_name']}** (Mã: `{row['article_id']}`). "
                f"Tổng chi phí ước tính: **${float(row['total_holding_cost']):,.2f}/tháng** "
                f"({int(row['Initial_Inventory']):,} SP × ${float(row['Holding_Cost_Monthly']):.4f})."
            )
            return msg, prod, msg

        if intent == "sap_het_hang":
            top_risks = df.sort_values(by="weeks_of_supply", ascending=True).head(3)
            first = top_risks.iloc[0]
            prod = data_service.get_product(int(first["article_id"]))
            lines = [
                f"- **{r['prod_name']}** (`{r['article_id']}`): còn {int(r['Initial_Inventory']):,} SP (~{float(r['weeks_of_supply']):.2f} tuần bán)"
                for _, r in top_risks.iterrows()
            ]
            msg = "Top 3 sản phẩm có nguy cơ đứt hàng cao nhất:\n" + "\n".join(lines)
            return msg, prod, msg

        if intent == "gia_cao_nhat":
            row = df.sort_values(by="price", ascending=False).iloc[0]
            prod = data_service.get_product(int(row["article_id"]))
            msg = (
                f"Sản phẩm có giá bán cao nhất là **{row['prod_name']}** (Mã: `{row['article_id']}`) "
                f"với mức giá **${float(row['price']):.2f}**."
            )
            return msg, prod, msg

        if intent == "tong_quan_kho":
            s = data_service.get_summary()
            msg = (
                f"Tổng quan hệ thống ({s.total_products} mã hàng Top H&M):\n"
                f"- Tổng tồn kho hiện tại: **{s.total_inventory_units:,} SP**\n"
                f"- Chi phí lưu kho/tháng: **${s.total_monthly_holding_cost:,.2f}**\n"
                f"- Cảnh báo rủi ro đứt hàng: **{s.high_risk_count} mã mức Cao**, {s.medium_risk_count} mã Trung bình, {s.low_risk_count} mã An toàn."
            )
            return msg, None, msg

        return (
            "Dạ anh/chị vui lòng cung cấp **mã sản phẩm (`article_id`)** hoặc **tên sản phẩm**, "
            "hoặc hỏi về: *sản phẩm bán chạy nhất, sắp hết hàng, chi phí lưu kho cao nhất, tổng quan kho*.",
            None,
            "No product entity matched",
        )

    def reply(self, req: ChatRequest) -> ChatResponse:
        intent, matched_product = self._detect_intent_and_entity(
            req.message, req.active_article_id
        )
        local_reply, resolved_product, data_context = self._build_local_response(
            intent, matched_product
        )

        # For simple greetings or if Gemini key is not configured, use local engine immediately
        if intent == "chao_hoi" or not settings.GEMINI_API_KEY.strip():
            return ChatResponse(
                reply=local_reply,
                mode="local_fallback",
                intent=intent,
                matched_product=resolved_product,
            )

        # Call Gemini with grounded data context so numbers are always accurate
        try:
            client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
            history_text = "\n".join(
                f"{m.role}: {m.content}" for m in req.history[-4:]
            )
            system_prompt = (
                "Bạn là Trợ lý Quản trị Chuỗi Cung Ứng (Supply Chain AI) của H&M. "
                "Xưng hô lịch sự 'em' - 'anh/chị', trả lời ngắn gọn, chính xác bằng tiếng Việt dựa trên DỮ LIỆU ĐÃ KIỂM CHỨNG dưới đây. "
                "Nếu dữ liệu có 4 chỉ số Forecasted_Demand, Safety_Stock, Optimal_Order_Quantity, Estimated_Cost thì phải giữ nguyên chính xác các con số đó."
            )
            user_prompt = (
                f"{system_prompt}\n\n"
                f"Lịch sử hội thoại gần đây:\n{history_text}\n\n"
                f"Dữ liệu thực tế từ hệ thống:\n{data_context}\n\n"
                f"Câu hỏi người dùng: {req.message}"
            )
            response = client.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=user_prompt,
            )
            text = (response.text or "").strip()
            if not text:
                raise ValueError("Gemini trả về nội dung rỗng.")
            return ChatResponse(
                reply=text,
                mode="gemini",
                intent=intent,
                matched_product=resolved_product,
            )
        except Exception as exc:
            logger.warning("Gemini API fallback triggered: %s", exc)
            return ChatResponse(
                reply=local_reply,
                mode="local_fallback",
                intent=intent,
                matched_product=resolved_product,
                warning=f"Gemini API không khả dụng ({type(exc).__name__}), đã tự động chuyển sang bộ trả lời Local.",
            )


chat_service = ChatService()
