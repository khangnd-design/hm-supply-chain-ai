import math
from pathlib import Path
from typing import List, Optional, Tuple
import pandas as pd

from app.config import settings
from app.schemas import CatalogSummary, ProductItem


class DataService:
    """Loads and queries the H&M Top 100 product inventory dataset."""

    def __init__(self, csv_path: Path = settings.PRODUCTS_CSV_PATH) -> None:
        self.csv_path = csv_path
        self.df: Optional[pd.DataFrame] = None
        self.load_error: Optional[str] = None

    def load(self) -> None:
        try:
            if not self.csv_path.exists():
                raise FileNotFoundError(f"Không tìm thấy file dữ liệu: {self.csv_path}")

            df = pd.read_csv(self.csv_path, encoding="utf-8-sig")
            required_cols = {
                "t_dat",
                "article_id",
                "prod_name",
                "product_type_name",
                "product_group_name",
                "complexity_status",
                "price",
                "Lead_Time_Days",
                "Holding_Cost_Monthly",
                "Initial_Inventory",
                "Day_Category",
                "weekly_velocity",
                "price_mean",
            }
            missing = required_cols - set(df.columns)
            if missing:
                raise ValueError(f"Thiếu các cột bắt buộc trong CSV: {sorted(missing)}")

            # Compute derived columns missing from CSV (including SS)
            df["safety_stock"] = df.apply(
                lambda r: round(
                    1.65
                    * math.sqrt(max(float(r["weekly_velocity"]), 0.0))
                    * math.sqrt(max(float(r["Lead_Time_Days"]), 1.0) / 7.0),
                    2,
                ),
                axis=1,
            )
            df["weeks_of_supply"] = df.apply(
                lambda r: round(
                    float(r["Initial_Inventory"]) / max(float(r["weekly_velocity"]), 0.001),
                    2,
                ),
                axis=1,
            )
            df["total_holding_cost"] = (
                df["Initial_Inventory"].astype(float) * df["Holding_Cost_Monthly"].astype(float)
            ).round(2)

            def _classify_risk(wos: float) -> str:
                if wos < 0.30:
                    return "high"
                if wos < 0.45:
                    return "medium"
                return "low"

            df["risk_level"] = df["weeks_of_supply"].apply(_classify_risk)
            self.df = df
            self.load_error = None
        except Exception as exc:
            self.df = None
            self.load_error = str(exc)

    def _ensure_loaded(self) -> pd.DataFrame:
        if self.df is None:
            raise RuntimeError(self.load_error or "Dữ liệu sản phẩm chưa được tải.")
        return self.df

    def _filter_df(
        self,
        search: Optional[str] = None,
        group: Optional[str] = None,
        complexity: Optional[str] = None,
        risk_level: Optional[str] = None,
        sort_by: str = "weekly_velocity",
        sort_dir: str = "desc",
    ) -> pd.DataFrame:
        df = self._ensure_loaded().copy()

        if search:
            q = search.strip().lower()
            mask = (
                df["prod_name"].astype(str).str.lower().str.contains(q, regex=False, na=False)
                | df["article_id"].astype(str).str.contains(q, regex=False, na=False)
                | df["product_type_name"].astype(str).str.lower().str.contains(q, regex=False, na=False)
            )
            df = df[mask]

        if group and group != "all":
            df = df[df["product_group_name"] == group]

        if complexity and complexity != "all":
            df = df[df["complexity_status"] == complexity]

        if risk_level and risk_level != "all":
            df = df[df["risk_level"] == risk_level]

        allowed_sort = {
            "article_id",
            "prod_name",
            "price",
            "Lead_Time_Days",
            "Initial_Inventory",
            "weekly_velocity",
            "safety_stock",
            "weeks_of_supply",
            "total_holding_cost",
        }
        col = sort_by if sort_by in allowed_sort else "weekly_velocity"
        ascending = sort_dir.lower() == "asc"
        df = df.sort_values(by=col, ascending=ascending)
        return df

    @staticmethod
    def _row_to_item(row: pd.Series) -> ProductItem:
        return ProductItem(
            t_dat=str(row["t_dat"]),
            article_id=int(row["article_id"]),
            prod_name=str(row["prod_name"]),
            product_type_name=str(row["product_type_name"]),
            product_group_name=str(row["product_group_name"]),
            complexity_status=str(row["complexity_status"]),
            price=float(row["price"]),
            Lead_Time_Days=int(row["Lead_Time_Days"]),
            Holding_Cost_Monthly=float(row["Holding_Cost_Monthly"]),
            Initial_Inventory=int(row["Initial_Inventory"]),
            Day_Category=str(row["Day_Category"]),
            weekly_velocity=int(row["weekly_velocity"]),
            price_mean=float(row["price_mean"]),
            safety_stock=float(row["safety_stock"]),
            weeks_of_supply=float(row["weeks_of_supply"]),
            total_holding_cost=float(row["total_holding_cost"]),
            risk_level=str(row["risk_level"]),  # type: ignore[arg-type]
        )

    def list_products(
        self,
        search: Optional[str] = None,
        group: Optional[str] = None,
        complexity: Optional[str] = None,
        risk_level: Optional[str] = None,
        sort_by: str = "weekly_velocity",
        sort_dir: str = "desc",
    ) -> Tuple[List[ProductItem], List[str]]:
        base_df = self._ensure_loaded()
        groups = sorted(base_df["product_group_name"].astype(str).unique().tolist())
        filtered = self._filter_df(search, group, complexity, risk_level, sort_by, sort_dir)
        items = [self._row_to_item(row) for _, row in filtered.iterrows()]
        return items, groups

    def get_product(self, article_id: int) -> Optional[ProductItem]:
        df = self._ensure_loaded()
        matched = df[df["article_id"] == article_id]
        if matched.empty:
            return None
        return self._row_to_item(matched.iloc[0])

    def find_by_name_or_id(self, query: str) -> Optional[ProductItem]:
        df = self._ensure_loaded()
        q = query.strip()
        if not q:
            return None
        if q.isdigit():
            matched = df[df["article_id"].astype(str) == q]
            if not matched.empty:
                return self._row_to_item(matched.iloc[0])
        matched = df[df["prod_name"].astype(str).str.lower().str.contains(q.lower(), regex=False, na=False)]
        if not matched.empty:
            return self._row_to_item(matched.iloc[0])
        return None

    def get_summary(self) -> CatalogSummary:
        df = self._ensure_loaded()
        risk_counts = df["risk_level"].value_counts().to_dict()
        comp_counts = df["complexity_status"].value_counts().to_dict()
        group_counts = {str(k): int(v) for k, v in df["product_group_name"].value_counts().to_dict().items()}
        return CatalogSummary(
            total_products=int(len(df)),
            total_inventory_units=int(df["Initial_Inventory"].sum()),
            avg_price=round(float(df["price"].mean()), 2),
            avg_lead_time_days=round(float(df["Lead_Time_Days"].mean()), 1),
            total_monthly_holding_cost=round(float(df["total_holding_cost"].sum()), 2),
            high_risk_count=int(risk_counts.get("high", 0)),
            medium_risk_count=int(risk_counts.get("medium", 0)),
            low_risk_count=int(risk_counts.get("low", 0)),
            complex_count=int(comp_counts.get("C", 0)),
            basic_count=int(comp_counts.get("B", 0)),
            group_breakdown=group_counts,
        )

    def export_csv(
        self,
        search: Optional[str] = None,
        group: Optional[str] = None,
        complexity: Optional[str] = None,
        risk_level: Optional[str] = None,
        sort_by: str = "weekly_velocity",
        sort_dir: str = "desc",
    ) -> str:
        filtered = self._filter_df(search, group, complexity, risk_level, sort_by, sort_dir)
        return filtered.to_csv(index=False)


data_service = DataService()
