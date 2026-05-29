import json
import os
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user
from app.config import get_settings
from app.models.database import get_db, async_session
from app.models.user import User
from app.models.customer import Customer
from app.models.session import SalesSession, TranscriptSegment, AnalysisEvent
from app.schemas.session import (
    SessionCreate,
    SessionResponse,
    SessionDetailResponse,
    SessionStatsResponse,
)
from app.services.livekit_service import get_livekit_service

settings = get_settings()

router = APIRouter(prefix="/api/sessions", tags=["sessions"])


def _get_public_base_url(request: Request) -> str:
    """Get the public base URL for customer-facing links.

    Uses PUBLIC_BASE_URL if configured, otherwise derives from the request Host header.
    Replaces localhost with auto-detected LAN IP when possible.
    """
    configured = settings.public_base_url
    if configured:
        return configured.rstrip("/")

    host = request.headers.get("host", "localhost")
    hostname = host.split(":")[0]

    # Always use HTTPS for customer-facing links (camera requires secure context)
    scheme = "https"
    port_str = host.split(":")[1] if ":" in host else None

    if port_str and port_str not in ("443", "80"):
        return f"{scheme}://{hostname}:{port_str}"
    return f"{scheme}://{hostname}"


def _get_livekit_ws_url(request: Request) -> str:
    """Derive LiveKit WebSocket URL. Uses nginx proxy path via the public base URL."""
    base = _get_public_base_url(request)
    # Route through nginx proxy so customers don't need direct access to port 7880
    # Convert http:// -> ws:// and https:// -> wss://
    ws_base = base.replace("https://", "wss://").replace("http://", "ws://")
    return f"{ws_base.rstrip('/')}/livekit-ws"


@router.post("", response_model=SessionResponse)
async def create_session(
    req: SessionCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    customer = await db.get(Customer, req.customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="客户不存在")

    room_name = f"room_{uuid.uuid4().hex[:12]}"
    session = SalesSession(
        sales_id=user.id,
        customer_id=req.customer_id,
        session_type=req.session_type,
        livekit_room_name=room_name,
        status="created",
    )
    db.add(session)
    await db.flush()
    await db.refresh(session)

    # Generate full customer join URL with LAN IP
    base_url = _get_public_base_url(request)
    session.customer_join_url = f"{base_url}/join/{session.id}"
    return session


@router.get("", response_model=list[SessionResponse])
async def list_sessions(
    status: str | None = None,
    customer_id: str | None = None,
    limit: int = 20,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = (
        select(SalesSession, Customer.name.label("customer_name"))
        .join(Customer, SalesSession.customer_id == Customer.id)
        .where(SalesSession.sales_id == user.id)
    )
    if status:
        stmt = stmt.where(SalesSession.status == status)
    if customer_id:
        stmt = stmt.where(SalesSession.customer_id == uuid.UUID(customer_id))
    stmt = stmt.order_by(SalesSession.created_at.desc()).offset(offset).limit(limit)
    result = await db.execute(stmt)
    rows = result.all()
    sessions = []
    for row in rows:
        session = row[0]
        session.customer_name = row.customer_name
        sessions.append(session)
    return sessions


@router.get("/join/{session_id}")
async def join_session_info(
    session_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Public endpoint for customers to verify a session before joining (no auth required)"""
    session = await db.get(SalesSession, session_id)
    if not session or session.status not in ("created", "active"):
        raise HTTPException(status_code=404, detail="会话不存在或已结束")

    lk = get_livekit_service()
    customer_token = lk.generate_customer_token(session.livekit_room_name)

    return {
        "id": str(session.id),
        "status": session.status,
        "session_type": session.session_type,
        "livekit_room_name": session.livekit_room_name,
        "livekit_token": customer_token,
        "livekit_url": _get_livekit_ws_url(request),
    }


@router.get("/stats/summary", response_model=SessionStatsResponse)
async def get_session_stats(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(SalesSession).where(SalesSession.sales_id == user.id)
    result = await db.execute(stmt)
    sessions = result.scalars().all()

    total = len(sessions)
    active = sum(1 for s in sessions if s.status == "active")
    completed = sum(1 for s in sessions if s.status == "completed")
    durations = [s.duration_seconds for s in sessions if s.duration_seconds > 0]
    avg_duration = sum(durations) / len(durations) if durations else 0

    conversion = round(completed / total * 100, 1) if total > 0 else 0.0

    return SessionStatsResponse(
        total_sessions=total,
        active_sessions=active,
        completed_sessions=completed,
        avg_duration_seconds=avg_duration,
        avg_purchase_score=0.0,
        conversion_rate=conversion,
    )


@router.get("/{session_id}", response_model=SessionResponse)
async def get_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = (
        select(SalesSession, Customer.name.label("customer_name"))
        .join(Customer, SalesSession.customer_id == Customer.id)
        .where(SalesSession.id == session_id)
    )
    result = await db.execute(stmt)
    row = result.one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="会话不存在")
    session = row[0]
    session.customer_name = row.customer_name
    return session


@router.post("/{session_id}/start")
async def start_session(
    session_id: uuid.UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    session = await db.get(SalesSession, session_id)
    if not session or session.sales_id != user.id:
        raise HTTPException(status_code=404, detail="会话不存在")
    from datetime import datetime, timezone
    session.status = "active"
    session.started_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(session)

    lk = get_livekit_service()
    sales_token = lk.generate_sales_token(
        session.livekit_room_name, str(user.id), user.full_name or user.username
    )

    return {
        "id": str(session.id),
        "status": session.status,
        "livekit_room_name": session.livekit_room_name,
        "livekit_token": sales_token,
        "livekit_url": _get_livekit_ws_url(request),
    }


@router.post("/{session_id}/end", response_model=SessionResponse)
async def end_session(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    session = await db.get(SalesSession, session_id)
    if not session or session.sales_id != user.id:
        raise HTTPException(status_code=404, detail="会话不存在")
    from datetime import datetime, timezone
    session.status = "completed"
    session.ended_at = datetime.now(timezone.utc)
    if session.started_at:
        session.duration_seconds = int((session.ended_at - session.started_at).total_seconds())
    await db.flush()
    await db.refresh(session)

    # Trigger post-session Celery processing
    from app.workers.tasks.post_session import process_session_after_end
    process_session_after_end.delay(str(session_id))

    return session


@router.get("/{session_id}/recording")
async def download_recording(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Download the call recording WAV file."""
    session = await db.get(SalesSession, session_id)
    if not session or session.sales_id != user.id:
        raise HTTPException(status_code=404, detail="会话不存在")
    if not session.recording_path:
        raise HTTPException(status_code=404, detail="录音文件不存在")
    if not os.path.exists(session.recording_path):
        raise HTTPException(status_code=404, detail="录音文件已丢失")

    filename = f"session_{session_id}_recording.wav"
    return FileResponse(
        path=session.recording_path,
        media_type="audio/wav",
        filename=filename,
    )


@router.get("/{session_id}/report")
async def get_session_report(
    session_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Get the post-session analysis report."""
    session = await db.get(SalesSession, session_id)
    if not session or session.sales_id != user.id:
        raise HTTPException(status_code=404, detail="会话不存在")

    seg_count_result = await db.execute(
        select(func.count()).select_from(TranscriptSegment).where(
            TranscriptSegment.session_id == session_id
        )
    )
    seg_count = seg_count_result.scalar() or 0

    event_count_result = await db.execute(
        select(func.count()).select_from(AnalysisEvent).where(
            AnalysisEvent.session_id == session_id
        )
    )
    event_count = event_count_result.scalar() or 0

    return {
        "session_id": str(session.id),
        "duration_seconds": session.duration_seconds,
        "transcript_segment_count": seg_count,
        "analysis_event_count": event_count,
        "report": session.report_json,
        "generated_at": session.report_generated_at.isoformat() if session.report_generated_at else None,
    }


# ── Content generation & push (REST API) ──

from pydantic import BaseModel

class GenerateContentRequest(BaseModel):
    topic: str
    vehicle: str = ""

class PushContentRequest(BaseModel):
    data: dict


@router.post("/{session_id}/content/generate")
async def generate_content_rest(
    session_id: uuid.UUID,
    body: GenerateContentRequest,
    current_user: User = Depends(get_current_user),
):
    """Generate vehicle content via LLM and return it."""
    import re as _re
    from datetime import datetime
    from app.engine.llm_client import get_llm_client

    llm = get_llm_client()
    vehicle_name = body.vehicle or "XPeng MONA M03"

    prompt = f"""你是一位专业的汽车产品专家。请生成关于"{body.topic}"的车辆介绍内容，车型为{vehicle_name}，内容供销售顾问推送给客户查看。

请只返回以下JSON格式，不要输出其他内容：
{{
  "title": "内容标题（简洁，不超过15字）",
  "sections": [
    {{"heading": "小节标题", "body": "小节内容，详细但简洁，适合客户阅读"}}
  ],
  "key_specs": [
    {{"label": "参数名", "value": "参数值"}}
  ],
  "summary": "一句话总结，突出最吸引客户的亮点"
}}

要求：内容准确专业、简洁易懂、突出产品优势。"""

    try:
        response = await llm.chat(
            "你是一位专业的汽车产品专家，擅长用简洁清晰的语言介绍车辆特性。",
            prompt,
            temperature=0.3,
            max_tokens=1024,
        )

        json_match = _re.search(r"\{[\s\S]*\}", response, _re.DOTALL)
        if json_match:
            content_data = json.loads(json_match.group())
            content_data["id"] = str(uuid.uuid4())
            content_data["timestamp"] = datetime.utcnow().isoformat()
            content_data["vehicle"] = vehicle_name
            content_data["topic"] = body.topic
            return {"status": "ok", "data": content_data}
        else:
            raise HTTPException(500, "LLM did not return valid JSON")
    except Exception as e:
        raise HTTPException(500, f"Content generation failed: {e}")


@router.post("/{session_id}/content/push")
async def push_content_rest(
    session_id: uuid.UUID,
    body: PushContentRequest,
    current_user: User = Depends(get_current_user),
):
    """Push vehicle content to the customer client (WebSocket + DB persistence)."""
    from app.api.ws import _get_role_ws
    from app.models.session import AnalysisEvent

    content = body.data
    print(f"[Push] Session {session_id}: pushing content id={content.get('id','?')} title={content.get('title','?')[:30]}")

    # Persist pushed content as AnalysisEvent so customer can load on reconnect
    async with async_session() as db:
        event = AnalysisEvent(
            session_id=session_id,
            event_type="push_content",
            payload=content,
        )
        db.add(event)
        await db.commit()

    # Also send via WebSocket for real-time delivery
    customer_ws = _get_role_ws(str(session_id), "customer")
    delivered = False
    if customer_ws:
        try:
            await customer_ws.send_json({
                "type": "push_content",
                "data": content,
            })
            delivered = True
        except Exception as e:
            print(f"[Push] WebSocket send failed: {e}")

    print(f"[Push] delivered={delivered}")
    return {"status": "sent", "content_id": content.get("id", ""), "delivered": delivered}


@router.get("/{session_id}/content/pushed")
async def get_pushed_contents(
    session_id: uuid.UUID,
):
    """Get all pushed content for a session (for customer page load)."""
    from sqlalchemy import select as sa_select
    from app.models.session import AnalysisEvent

    async with async_session() as db:
        result = await db.execute(
            sa_select(AnalysisEvent).where(
                AnalysisEvent.session_id == session_id,
                AnalysisEvent.event_type == "push_content",
            ).order_by(AnalysisEvent.created_at.asc())
        )
        events = result.scalars().all()
        return [e.payload for e in events if e.payload]


# ── Simulated customer speech for testing ──

class SimulateSpeechRequest(BaseModel):
    text: str
    speaker: str = "customer"
    confidence: float = 0.9


@router.post("/{session_id}/simulate-speech")
async def simulate_customer_speech(
    session_id: uuid.UUID,
    body: SimulateSpeechRequest,
):
    """Simulate customer (or sales) speech for testing the AI pipeline.

    Processes the text through the full AI analysis pipeline:
    sentiment, intent, objection, stage, purchase score, and script recommendations.
    Results are broadcast to the sales WebSocket in real-time.
    """
    from app.api.ws import handle_transcript_input

    message = {
        "text": body.text,
        "speaker": body.speaker,
        "confidence": body.confidence,
    }

    try:
        await handle_transcript_input(str(session_id), message, body.speaker)
        return {"status": "ok", "text": body.text[:100], "speaker": body.speaker}
    except Exception as e:
        raise HTTPException(500, f"Simulation failed: {e}")
