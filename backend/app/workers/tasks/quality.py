import uuid as _uuid

from sqlalchemy import select

from app.workers.celery_app import celery_app
from app.models.database import SyncSession
from app.models.session import AnalysisEvent, SalesSession, ScriptQualityScore


@celery_app.task(name="calculate_quality_score")
def calculate_quality_score(session_id: str):
    """Calculate four-dimension script quality from analysis events."""
    with SyncSession() as db:
        session = db.get(SalesSession, _uuid.UUID(session_id))
        if not session:
            return {"session_id": session_id, "status": "session_not_found"}

        events = (
            db.execute(
                select(AnalysisEvent).where(
                    AnalysisEvent.session_id == session_id,
                    AnalysisEvent.event_type == "script",
                )
            )
            .scalars()
            .all()
        )

        if not events:
            return {"session_id": session_id, "status": "no_events"}

        rapport = professionalism = guidance = objection_handling = 0.0

        for e in events:
            p = e.payload or {}
            if isinstance(p, list):
                p = p[0] if p and isinstance(p[0], dict) else {}
            if not isinstance(p, dict):
                continue

            category = p.get("category", "")
            score = p.get("score", p.get("relevance_score", 70))
            if category == "rapport":
                rapport = max(rapport, score)
            elif category == "professional":
                professionalism = max(professionalism, score)
            elif category == "guidance":
                guidance = max(guidance, score)
            elif category == "objection_response":
                objection_handling = max(objection_handling, score)

        if not (rapport + professionalism + guidance + objection_handling):
            return {"session_id": session_id, "status": "no_scores"}

        overall = round((rapport + professionalism + guidance + objection_handling) / 4, 1)

        existing = db.execute(
            select(ScriptQualityScore).where(ScriptQualityScore.session_id == session_id)
        ).scalar_one_or_none()

        if existing:
            existing.rapport_score = rapport
            existing.professionalism_score = professionalism
            existing.guidance_score = guidance
            existing.objection_handling_score = objection_handling
            existing.overall_score = overall
        else:
            db.add(ScriptQualityScore(
                session_id=_uuid.UUID(session_id),
                sales_id=session.sales_id,
                rapport_score=rapport,
                professionalism_score=professionalism,
                guidance_score=guidance,
                objection_handling_score=objection_handling,
                overall_score=overall,
            ))

        db.commit()

        return {
            "session_id": session_id,
            "rapport": rapport,
            "professionalism": professionalism,
            "guidance": guidance,
            "objection_handling": objection_handling,
            "overall": overall,
            "status": "completed",
        }
