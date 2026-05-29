from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user
from app.models.database import get_db
from app.models.user import User
from app.models.knowledge import KnowledgeEntry, VehicleModel, VehicleBrand
from app.schemas.knowledge import (
    KnowledgeSearchRequest,
    KnowledgeSearchResult,
    KnowledgeEntryResponse,
)

router = APIRouter(prefix="/api/knowledge", tags=["knowledge"])


@router.get("/brands")
async def list_brands(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(VehicleBrand).order_by(VehicleBrand.name))
    brands = result.scalars().all()
    return [{"id": str(b.id), "name": b.name, "type": b.type} for b in brands]


@router.get("/models")
async def list_models(
    brand_id: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(VehicleModel)
    if brand_id:
        stmt = stmt.where(VehicleModel.brand_id == brand_id)
    stmt = stmt.order_by(VehicleModel.name)
    result = await db.execute(stmt)
    models = result.scalars().all()
    return [
        {
            "id": str(m.id),
            "name": m.name,
            "series": m.series,
            "year": m.year,
            "price_range": m.price_range,
            "vehicle_type": m.vehicle_type,
            "energy_type": m.energy_type,
        }
        for m in models
    ]


@router.post("/search", response_model=list[KnowledgeSearchResult])
async def search_knowledge(
    req: KnowledgeSearchRequest,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Full-text search when no embedding available
    search_sql = """
        SELECT
            ke.id, ke.title, ke.content, ke.category,
            ts_rank(to_tsvector('simple', ke.content), plainto_tsquery('simple', :query)) AS relevance,
            vm.name AS model_name, vb.name AS brand_name
        FROM knowledge_entries ke
        LEFT JOIN vehicle_models vm ON ke.model_id = vm.id
        LEFT JOIN vehicle_brands vb ON vm.brand_id = vb.id
        WHERE to_tsvector('simple', ke.content) @@ plainto_tsquery('simple', :query)
    """
    if req.category:
        search_sql += " AND ke.category = :category"
    search_sql += " ORDER BY relevance DESC LIMIT :limit"

    params = {"query": req.query, "limit": req.top_k}
    if req.category:
        params["category"] = req.category

    result = await db.execute(text(search_sql), params)
    rows = result.fetchall()

    return [
        KnowledgeSearchResult(
            id=row.id,
            title=row.title,
            content=row.content,
            category=row.category,
            relevance_score=round(float(row.relevance), 4),
            model_name=row.model_name,
            brand_name=row.brand_name,
        )
        for row in rows
    ]


@router.get("/entries", response_model=list[KnowledgeEntryResponse])
async def list_entries(
    category: str | None = None,
    model_id: str | None = None,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(KnowledgeEntry)
    if category:
        stmt = stmt.where(KnowledgeEntry.category == category)
    if model_id:
        stmt = stmt.where(KnowledgeEntry.model_id == model_id)
    stmt = stmt.order_by(KnowledgeEntry.created_at.desc()).limit(limit)
    result = await db.execute(stmt)
    return result.scalars().all()
