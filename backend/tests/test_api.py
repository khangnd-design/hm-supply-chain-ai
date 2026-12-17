from fastapi.testclient import TestClient

from app.main import app


def test_health_and_admin_models_loaded():
    with TestClient(app) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        hdata = health.json()
        assert hdata["status"] == "ok"
        assert hdata["dataset_loaded"] is True
        assert hdata["models_loaded"] is True

        admin_res = client.get("/api/admin/status")
        assert admin_res.status_code == 200
        adata = admin_res.json()
        assert adata["status"] == "healthy"
        assert adata["dataset_rows"] == 100
        assert len(adata["models"]) == 2
        assert all(m["loaded"] is True for m in adata["models"])


def test_products_endpoints_and_export():
    with TestClient(app) as client:
        res = client.get("/api/products")
        assert res.status_code == 200
        data = res.json()
        assert data["total"] == 100
        assert len(data["items"]) == 100
        first = data["items"][0]
        assert "safety_stock" in first
        assert "weeks_of_supply" in first
        assert "risk_level" in first

        summary = client.get("/api/products/summary")
        assert summary.status_code == 200
        sdata = summary.json()
        assert sdata["total_products"] == 100
        assert sdata["total_inventory_units"] > 0

        export = client.get("/api/products/export")
        assert export.status_code == 200
        assert "text/csv" in export.headers["content-type"]
        assert "article_id" in export.text


def test_forecast_simulate():
    with TestClient(app) as client:
        payload = {
            "article_id": 507909001,
            "price": 25.41,
            "month": 11,
            "current_stock": 5019,
            "weekly_velocity": 15145,
            "lead_time": 13,
            "complexity": "B",
            "holding_cost": 0.3176,
            "event_count": 3,
            "is_discounted": True,
            "store_scale": 1,
            "day_category_num": 0,
        }
        res = client.post("/api/forecast/simulate", json=payload)
        assert res.status_code == 200
        sdata = res.json()
        assert sdata["used_fallback_demand_model"] is False
        assert sdata["used_fallback_inventory_model"] is False
        assert sdata["forecasted_demand"] > 0
        assert sdata["target_inventory"] >= sdata["forecasted_demand"]
        assert len(sdata["waterfall_steps"]) == 5


def test_chat_endpoints():
    with TestClient(app) as client:
        greet = client.post("/api/chat", json={"message": "Xin chào"})
        assert greet.status_code == 200
        assert greet.json()["intent"] == "chao_hoi"

        best = client.post("/api/chat", json={"message": "Sản phẩm nào bán chạy nhất?"})
        assert best.status_code == 200
        assert best.json()["intent"] == "ban_chay_nhat"

        risk = client.post("/api/chat", json={"message": "Mã nào sắp hết hàng?"})
        assert risk.status_code == 200
        assert risk.json()["intent"] == "sap_het_hang"

        by_id = client.post("/api/chat", json={"message": "Dự báo mã 507909001"})
        assert by_id.status_code == 200
        reply = by_id.json()["reply"]
        assert "Forecasted_Demand" in reply
        assert "Safety_Stock" in reply
        assert "Optimal_Order_Quantity" in reply
        assert "Estimated_Cost" in reply


def test_admin_config_update():
    with TestClient(app) as client:
        res = client.put(
            "/api/admin/config",
            json={"min_safety_multiplier": 1.35, "enable_guardrail": True},
        )
        assert res.status_code == 200
        assert res.json()["guardrail"]["min_safety_multiplier"] == 1.35
        # Restore default
        res2 = client.put("/api/admin/config", json={"min_safety_multiplier": 1.2})
        assert res2.status_code == 200
