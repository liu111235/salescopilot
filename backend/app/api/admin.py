from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user
from app.models.database import get_db
from app.models.user import User
from app.models.customer import Customer
from app.models.session import SalesSession, ScriptQualityScore

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/dashboard")
async def admin_dashboard(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="仅管理员和经理可访问")

    # 团队概览
    total_sales = await db.scalar(select(func.count(User.id)).where(User.role == "sales"))
    total_customers = await db.scalar(select(func.count(Customer.id)))
    total_sessions = await db.scalar(select(func.count(SalesSession.id)))

    # 今日活跃会话
    from datetime import date
    today = date.today()
    active_today = await db.scalar(
        select(func.count(SalesSession.id)).where(
            func.date(SalesSession.created_at) == today,
            SalesSession.status == "active",
        )
    )

    # 平均转化率（会话完成率）
    completed = await db.scalar(select(func.count(SalesSession.id)).where(SalesSession.status == "completed"))
    avg_conversion = (completed / total_sessions * 100) if total_sessions > 0 else 0

    # 话术质量趋势
    quality_result = await db.execute(
        select(
            func.avg(ScriptQualityScore.overall_score).label("avg_score"),
            func.count(ScriptQualityScore.id).label("total_evaluations"),
        )
    )
    quality = quality_result.one()

    return {
        "team_size": total_sales or 0,
        "total_customers": total_customers or 0,
        "total_sessions": total_sessions or 0,
        "active_today": active_today or 0,
        "completed_sessions": completed or 0,
        "avg_conversion_rate": round(avg_conversion, 1),
        "avg_quality_score": round(float(quality.avg_score or 0), 1),
        "total_evaluations": quality.total_evaluations or 0,
    }


@router.get("/quality")
async def quality_scores(
    limit: int = 20,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="仅管理员和经理可访问")

    stmt = select(ScriptQualityScore).order_by(ScriptQualityScore.evaluated_at.desc()).offset(offset).limit(limit)
    result = await db.execute(stmt)
    scores = result.scalars().all()

    return [
        {
            "id": str(s.id),
            "session_id": str(s.session_id),
            "sales_id": str(s.sales_id),
            "rapport_score": s.rapport_score,
            "professionalism_score": s.professionalism_score,
            "guidance_score": s.guidance_score,
            "objection_handling_score": s.objection_handling_score,
            "overall_score": s.overall_score,
            "improvements": s.improvements,
            "evaluated_at": s.evaluated_at.isoformat(),
        }
        for s in scores
    ]
