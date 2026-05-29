import uuid
from datetime import datetime

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.session import SalesSession, TranscriptSegment, AnalysisEvent
from app.services.livekit_service import get_livekit_service
from app.config import get_settings


class SessionService:
    """会话管理业务逻辑"""

    def __init__(self):
        self.livekit = get_livekit_service()

    async def create_session(
        self, db: AsyncSession, sales_id: uuid.UUID, customer_id: uuid.UUID, session_type: str = "video"
    ) -> SalesSession:
        room_name = f"room_{uuid.uuid4().hex[:12]}"

        session = SalesSession(
            sales_id=sales_id,
            customer_id=customer_id,
            session_type=session_type,
            livekit_room_name=room_name,
            status="created",
        )
        db.add(session)
        await db.flush()

        # 生成 LiveKit token
        livekit_token = self.livekit.generate_sales_token(room_name, str(sales_id), "sales")
        session.livekit_token = livekit_token

        # 生成客户加入链接（完整URL）
        settings = get_settings()
        base_url = settings.public_base_url or "https://localhost"
        session.customer_join_url = f"{base_url}/join/{session.id}"

        await db.flush()
        await db.refresh(session)
        return session

    async def start_session(self, db: AsyncSession, session_id: uuid.UUID) -> SalesSession:
        session = await db.get(SalesSession, session_id)
        if session:
            session.status = "active"
            session.started_at = datetime.utcnow()
            await db.flush()
            await db.refresh(session)
        return session

    async def end_session(self, db: AsyncSession, session_id: uuid.UUID) -> SalesSession:
        session = await db.get(SalesSession, session_id)
        if session:
            session.status = "completed"
            session.ended_at = datetime.utcnow()
            if session.started_at:
                session.duration_seconds = int(
                    (session.ended_at - session.started_at).total_seconds()
                )
            await db.flush()
            await db.refresh(session)
        return session

    async def get_transcript(self, db: AsyncSession, session_id: uuid.UUID) -> list:
        stmt = (
            select(TranscriptSegment)
            .where(TranscriptSegment.session_id == session_id)
            .order_by(TranscriptSegment.created_at)
        )
        result = await db.execute(stmt)
        return result.scalars().all()

    async def get_analysis_events(self, db: AsyncSession, session_id: uuid.UUID) -> list:
        stmt = (
            select(AnalysisEvent)
            .where(AnalysisEvent.session_id == session_id)
            .order_by(AnalysisEvent.created_at)
        )
        result = await db.execute(stmt)
        return result.scalars().all()


# 全局单例
_session_service: SessionService | None = None


def get_session_service() -> SessionService:
    global _session_service
    if _session_service is None:
        _session_service = SessionService()
    return _session_service
