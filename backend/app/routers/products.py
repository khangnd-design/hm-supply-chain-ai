from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import PlainTextResponse

from app.schemas import CatalogSummary, ProductItem, ProductListResponse
from app.services.data_service import data_service

router = APIRouter(prefix="/api/products", tags=["products"])


@router.get("", response_model=ProductListResponse)
def list_products(
    search: Optional[str] = Query(default=None),
    group: Optional[str] = Query(default=None),
    complexity: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    sort_by: str = Query(default="weekly_velocity"),
    sort_dir: str = Query(default="desc"),
) -> ProductListResponse:
    try:
        items, groups = data_service.list_products(
            search=search,
            group=group,
            complexity=complexity,
            risk_level=risk_level,
            sort_by=sort_by,
            sort_dir=sort_dir,
        )
        return ProductListResponse(items=items, total=len(items), groups=groups)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/summary", response_model=CatalogSummary)
def get_products_summary() -> CatalogSummary:
    try:
        return data_service.get_summary()
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/export")
def export_products_csv(
    search: Optional[str] = Query(default=None),
    group: Optional[str] = Query(default=None),
    complexity: Optional[str] = Query(default=None),
    risk_level: Optional[str] = Query(default=None),
    sort_by: str = Query(default="weekly_velocity"),
    sort_dir: str = Query(default="desc"),
) -> PlainTextResponse:
    try:
        csv_content = data_service.export_csv(
            search=search,
            group=group,
            complexity=complexity,
            risk_level=risk_level,
            sort_by=sort_by,
            sort_dir=sort_dir,
        )
        return PlainTextResponse(
            content=csv_content,
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="hm_top_100_products.csv"'},
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.get("/{article_id}", response_model=ProductItem)
def get_product(article_id: int) -> ProductItem:
    product = data_service.get_product(article_id)
    if product is None:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy sản phẩm mã {article_id}")
    return product
