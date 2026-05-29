import asyncio
import json
import uuid as _uuid
from datetime import datetime, timezone

from sqlalchemy import select, func

from app.workers.celery_app import celery_app
from app.models.database import SyncSession
from app.models.session import (
    SalesSession,
    TranscriptSegment,
    FullTranscript,
    AnalysisEvent,
)
from app.engine.prompts.summary import SUMMARY_SYSTEM_PROMPT, SUMMARY_USER_PROMPT


def _run_async(coro):
    """Run async LLM calls inside sync Celery tasks."""
    return asyncio.run(coro)


@celery_app.task(name="process_session_after_end")
def process_session_after_end(session_id: str):
    """Orchestrator: runs post-session analysis sequentially."""
    print(f"[Celery] Processing session {session_id}")

    with SyncSession() as db:
        # Lock the session row to prevent duplicate processing by concurrent workers
        session = db.execute(
            select(SalesSession).where(SalesSession.id == _uuid.UUID(session_id)).with_for_update()
        ).scalar_one_or_none()
        if not session:
            print(f"[Celery] Session {session_id} not found, skipping")
            return {"session_id": session_id, "status": "not_found"}

        if session.report_generated_at:
            elapsed = (datetime.now(timezone.utc) - session.report_generated_at).total_seconds()
            if elapsed < 300:
                print(f"[Celery] Session {session_id} already processed {elapsed}s ago, skipping")
                db.rollback()
                return {"session_id": session_id, "status": "already_processed"}

        for fn in [_generate_full_transcript, _generate_customer_profile,
                   _generate_session_report, _evaluate_script_quality]:
            try:
                fn(db, session_id)
            except Exception as exc:
                print(f"[Celery] {fn.__name__} failed: {exc}")

        db.commit()

    print(f"[Celery] Session {session_id} processing complete")
    return {"session_id": session_id, "status": "completed"}


def _generate_full_transcript(db, session_id: str):
    """Aggregate all TranscriptSegments into FullTranscript."""
    segments = (
        db.execute(
            select(TranscriptSegment)
            .where(TranscriptSegment.session_id == session_id)
            .order_by(TranscriptSegment.created_at.asc())
        )
        .scalars()
        .all()
    )
    if not segments:
        print(f"[Celery] No transcript segments for session {session_id}")
        return

    lines = []
    for seg in segments:
        speaker_label = "销售" if seg.speaker == "sales" else "客户"
        lines.append(f"[{speaker_label}] {seg.text}")

    full_text = "\n".join(lines)
    word_count = len(full_text)

    existing = db.execute(
        select(FullTranscript).where(FullTranscript.session_id == session_id)
    ).scalar_one_or_none()
    if existing:
        existing.full_text = full_text
        existing.word_count = word_count
    else:
        ft = FullTranscript(
            session_id=_uuid.UUID(session_id),
            full_text=full_text,
            word_count=word_count,
        )
        db.add(ft)

    print(f"[Celery] Full transcript: {word_count} chars, {len(segments)} segments")


def _generate_customer_profile(db, session_id: str):
    """Use LLM to generate customer profile from full transcript."""
    ft = db.execute(
        select(FullTranscript).where(FullTranscript.session_id == session_id)
    ).scalar_one_or_none()
    if not ft or len(ft.full_text) < 50:
        print(f"[Celery] Not enough transcript for customer profile in session {session_id}")
        return

    session = db.get(SalesSession, _uuid.UUID(session_id))
    duration = session.duration_seconds if session else 0

    prompt = SUMMARY_USER_PROMPT.format(
        customer_name="",
        intent_vehicle="",
        full_transcript=ft.full_text[:8000],
        duration=duration,
    )

    try:
        from app.engine.llm_client import get_llm_client
        llm = get_llm_client()
        response = _run_async(llm.chat(SUMMARY_SYSTEM_PROMPT, prompt, temperature=0.3, max_tokens=1024))
        print(f"[Celery] Customer profile generated for session {session_id}")
    except Exception as e:
        print(f"[Celery] Customer profile LLM failed: {e}")
        response = None

    if response and session:
        try:
            import re as _re
            json_match = _re.search(r"\{[\s\S]*\}", response, _re.DOTALL)
            if json_match:
                profile = json.loads(json_match.group())
                session.report_json = (session.report_json or {}) | {"customer_profile": profile}
        except Exception:
            pass


def _generate_session_report(db, session_id: str):
    """Aggregate analysis events and generate overall session report via LLM."""
    events = (
        db.execute(
            select(AnalysisEvent)
            .where(AnalysisEvent.session_id == session_id)
            .order_by(AnalysisEvent.created_at.asc())
        )
        .scalars()
        .all()
    )

    ft = db.execute(
        select(FullTranscript).where(FullTranscript.session_id == session_id)
    ).scalar_one_or_none()

    session = db.get(SalesSession, _uuid.UUID(session_id))
    if not session:
        return

    # Build event summary stats
    sentiment_events = [e for e in events if e.event_type == "sentiment"]
    intent_events = [e for e in events if e.event_type == "intent"]
    objection_events = [e for e in events if e.event_type == "objection"]
    score_events = [e for e in events if e.event_type == "purchase_score"]
    stage_events = [e for e in events if e.event_type == "stage"]

    transcript_text = ft.full_text[:6000] if ft else ""

    system_prompt = """你是一位汽车销售会话分析专家。基于通话转写和实时分析事件，生成会话总结报告。

## 输出格式 (JSON)
{
  "overall_assessment": "总体评估（100字内）",
  "sentiment_summary": "客户情绪变化趋势概述",
  "key_intents": ["识别到的关键意图"],
  "objections_handled": [{"objection": "异议", "handled": true/false, "response_quality": "good/acceptable/poor"}],
  "purchase_likelihood": {"score": 0-100, "level": "high/medium/low", "reason": "判断依据"},
  "conversation_highlights": ["关键亮点"],
  "areas_for_improvement": ["需要改进的地方"],
  "follow_up_recommendations": "跟进建议（150字内）"
}"""

    user_prompt = f"""请分析以下销售通话：

## 通话统计
- 时长: {session.duration_seconds}秒
- 转写段数: {len(events)}个分析事件
- 情感事件: {len(sentiment_events)}个
- 意图事件: {len(intent_events)}个
- 异议事件: {len(objection_events)}个
- 购买意向评分事件: {len(score_events)}个

## 通话转写
{transcript_text}

请生成JSON格式的分析报告。"""

    try:
        from app.engine.llm_client import get_llm_client
        llm = get_llm_client()
        response = _run_async(llm.chat(system_prompt, user_prompt, temperature=0.3, max_tokens=1500))
        print(f"[Celery] Session report generated for session {session_id}")
    except Exception as e:
        print(f"[Celery] Session report LLM failed: {e}")
        response = None

    if response:
        try:
            import re as _re
            json_match = _re.search(r"\{[\s\S]*\}", response, _re.DOTALL)
            if json_match:
                report = json.loads(json_match.group())
                existing_report = session.report_json or {}
                session.report_json = existing_report | report
        except Exception as e:
            print(f"[Celery] Failed to parse report JSON: {e}")

    session.report_generated_at = datetime.now(timezone.utc)


def _evaluate_script_quality(db, session_id: str):
    """Delegate to calculate_quality_score task."""
    from app.workers.tasks.quality import calculate_quality_score
    result = calculate_quality_score(session_id)
    print(f"[Celery] Script quality: {result}")
