import json
import uuid
import asyncio
import os

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from jose import jwt, JWTError

from app.config import get_settings
from app.models.database import get_db, async_session
from app.models.session import SalesSession
from app.engine.pipeline import AnalysisPipeline
from app.services.asr.iflytek_service import IFlytekASRConnection
from app.services.recording import AudioRecorder

router = APIRouter(prefix="/ws", tags=["websocket"])
settings = get_settings()

# Active WebSocket connections per session
# {session_id: {conn_id: {"ws": WebSocket, "role": str}}}
active_connections: dict[str, dict[str, dict]] = {}

# Per-session iFlytek ASR connections
# {session_id: {"sales": IFlytekASRConnection, "customer": IFlytekASRConnection}}
asr_sessions: dict[str, dict] = {}

# Per-session audio recorders
# {session_id: AudioRecorder}
audio_recorders: dict[str, AudioRecorder] = {}

# Track last partial text per speaker per session (fallback if iFlytek never finalizes)
# {session_id: {speaker: last_partial_text}}
pending_partials: dict[str, dict[str, str]] = {}

# Throttle AI analysis on partials (avoid excessive LLM calls)
# {session_id: {speaker: last_analysis_timestamp}}
_last_partial_analysis: dict[str, dict[str, float]] = {}


def _get_role_ws(session_id: str, role: str) -> WebSocket | None:
    """Get the most recent WebSocket for a given session and role."""
    conns = active_connections.get(session_id, {})
    for conn_id in reversed(list(conns.keys())):
        c = conns[conn_id]
        if c["role"] == role:
            return c["ws"]
    return None


async def get_token_user(token: str):
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
        return payload
    except JWTError:
        return None


async def _on_iflytek_text(session_id: str, speaker: str, text: str, is_final: bool):
    """Callback from iFlytek when a transcript result arrives."""
    if not text.strip():
        return

    print(f"[iFlytek] {speaker}: '{text}' {'[FINAL]' if is_final else '[partial]'}")

    # Notify frontend — send partial and final results
    for conn in active_connections.get(session_id, {}).values():
        try:
            await conn["ws"].send_json({
                "type": "transcript",
                "session_id": session_id,
                "speaker": speaker,
                "text": text,
                "language": "zh",
                "is_final": is_final,
            })
        except Exception:
            pass

    # Track last partial as fallback (iFlytek may never finalize short utterances)
    if not is_final:
        if session_id not in pending_partials:
            pending_partials[session_id] = {}
        pending_partials[session_id][speaker] = text
        # Throttled AI analysis on partials (every 3s per speaker) for real-time UI updates
        now = asyncio.get_event_loop().time()
        if session_id not in _last_partial_analysis:
            _last_partial_analysis[session_id] = {}
        last_ts = _last_partial_analysis[session_id].get(speaker, 0)
        if now - last_ts >= 3.0:
            _last_partial_analysis[session_id][speaker] = now
            asyncio.create_task(_run_ai_pipeline(session_id, speaker, text))
        return

    # Clear pending partial for this speaker (we got a final)
    if session_id in pending_partials:
        pending_partials[session_id].pop(speaker, None)

    # Store transcript segment
    try:
        async with async_session() as db:
            from app.models.session import TranscriptSegment
            segment = TranscriptSegment(
                session_id=uuid.UUID(session_id),
                speaker=speaker,
                text=text,
                confidence=0.95,
            )
            db.add(segment)
            await db.commit()
    except Exception as e:
        print(f"[ASR] Store segment failed: {e}")

    # Trigger AI analysis pipeline
    asyncio.create_task(_run_ai_pipeline(session_id, speaker, text))


async def _run_ai_pipeline(session_id: str, speaker: str, text: str):
    """Run AI analysis pipeline and push results to sales WebSocket."""
    try:
        pipeline = AnalysisPipeline(session_id)
        results = await pipeline.analyze(text, speaker)
    except Exception as e:
        print(f"[ASR] AI pipeline failed: {e}")
        return

    # Broadcast AI results to ALL sales connections (both ASR WS and Session WS)
    for conn in active_connections.get(session_id, {}).values():
        if conn["role"] != "sales":
            continue
        try:
            for result_type, result_data in results.items():
                await conn["ws"].send_json({"type": result_type, "data": result_data})
        except Exception:
            pass


def _get_iflytek_app_id() -> str:
    return os.getenv("IFLYTEK_ASR_APP_ID") or os.getenv("SPARK_APP_ID", "")


async def _get_or_create_iflytek(session_id: str, speaker: str):
    """Get or create an iFlytek ASR connection for a given session+speaker.
    Reconnection is handled internally by the send loop."""
    if session_id not in asr_sessions:
        asr_sessions[session_id] = {}

    if speaker not in asr_sessions[session_id]:
        conn = IFlytekASRConnection(
            app_id=_get_iflytek_app_id(),
            on_text=lambda spk, txt, final: _on_iflytek_text(session_id, spk, txt, final),
        )
        conn.speaker = speaker
        ok = await conn.connect()
        if not ok:
            print(f"[iFlytek] Failed to connect for session={session_id} speaker={speaker}")
            return None
        asr_sessions[session_id][speaker] = conn
        print(f"[iFlytek] Created connection for session={session_id} speaker={speaker}")

    return asr_sessions[session_id][speaker]


async def _cleanup_asr(session_id: str) -> None:
    """Close all iFlytek connections for a session. Store any pending partials as fallback."""
    if session_id in asr_sessions:
        for conn in asr_sessions[session_id].values():
            speaker = conn.speaker
            await conn.flush()
            await conn.close()
            # After flush+close, if iFlytek still didn't produce a final for this speaker,
            # store the last partial as a fallback and trigger AI analysis
            partials = pending_partials.get(session_id, {})
            if speaker in partials and partials[speaker].strip():
                fallback_text = partials[speaker]
                try:
                    async with async_session() as db:
                        from app.models.session import TranscriptSegment
                        segment = TranscriptSegment(
                            session_id=uuid.UUID(session_id),
                            speaker=speaker,
                            text=fallback_text,
                            confidence=0.7,
                        )
                        db.add(segment)
                        await db.commit()
                        print(f"[ASR] Stored fallback partial for {speaker}: '{fallback_text[:60]}'")
                except Exception as e:
                    print(f"[ASR] Fallback partial store failed: {e}")
                # Trigger AI analysis so frontend receives results before disconnect
                try:
                    await _run_ai_pipeline(session_id, speaker, fallback_text)
                except Exception as exc:
                    print(f"[ASR] Fallback AI pipeline failed for {speaker}: {exc}")
        del asr_sessions[session_id]
    # Clean up pending partials and throttle tracking
    pending_partials.pop(session_id, None)
    _last_partial_analysis.pop(session_id, None)


@router.websocket("/session/{session_id}")
async def session_websocket(
    websocket: WebSocket,
    session_id: str,
    token: str = Query(...),
    role: str = Query("sales"),
):
    await websocket.accept()

    # Validate token
    user_payload = await get_token_user(token)
    if not user_payload:
        if settings.debug and token == "guest":
            user_payload = {"sub": "guest", "role": role}
        else:
            await websocket.close(code=4001, reason="认证失败")
            return

    # Register connection
    conn_id = str(uuid.uuid4())
    if session_id not in active_connections:
        active_connections[session_id] = {}
    active_connections[session_id][conn_id] = {"ws": websocket, "role": role}
    print(f"[WS] Connected: session={session_id}, role={role}, conn_id={conn_id}")

    _frame_count = 0

    try:
        while True:
            try:
                msg = await websocket.receive()
            except WebSocketDisconnect:
                raise  # let outer handler process
            except RuntimeError:
                # Starlette raises RuntimeError when receive is called after disconnect
                raise WebSocketDisconnect(code=1000, reason="connection closed")

            # ── Binary audio message ──
            if "bytes" in msg:
                raw = msg["bytes"]
                # Protocol: 1-byte speaker flag (0=sales, 1=customer) + Int16 PCM
                flag = raw[0]
                speaker = "sales" if flag == 0 else "customer"
                pcm_bytes = bytes(raw[1:])

                # Buffer audio for recording
                if session_id not in audio_recorders:
                    audio_recorders[session_id] = AudioRecorder(session_id, settings.recording_dir)
                    print(f"[Recording] Created AudioRecorder for session={session_id}")
                audio_recorders[session_id].feed(speaker, pcm_bytes)

                _frame_count += 1

                # Forward to iFlytek
                conn = await _get_or_create_iflytek(session_id, speaker)
                if conn:
                    await conn.send_audio(pcm_bytes)

                    if _frame_count % 100 == 1:
                        print(f"[ASR] frame={_frame_count} speaker={speaker} "
                              f"pcm_len={len(pcm_bytes)} alive={conn.is_alive()}")

                    # VAD status for frontend — only if iFlytek connection is alive
                    if _frame_count % 10 == 1 and conn.is_alive():
                        sales_ws = _get_role_ws(session_id, "sales")
                        if sales_ws:
                            try:
                                await sales_ws.send_json({
                                    "type": "vad",
                                    "speaker": speaker,
                                    "is_speech": True,
                                    "prob": 0.8,
                                })
                            except Exception:
                                pass

                continue

            # ── Text / JSON message ──
            if "text" not in msg:
                continue

            data = msg["text"]
            message = json.loads(data)
            msg_type = message.get("type", "")
            print(f"[WS] Received: type={msg_type}, session={session_id}")

            if msg_type == "transcript":
                await handle_transcript_input(session_id, message, role)
            elif msg_type == "push_content":
                content = message.get("data", {})
                await push_content_to_customer(session_id, content)
            elif msg_type == "request_vehicle_content":
                topic = message.get("topic", "")
                vehicle = message.get("vehicle", "")
                await generate_vehicle_content(session_id, topic, vehicle)
            elif msg_type == "ping":
                await websocket.send_json({"type": "pong"})
            elif msg_type == "end_session":
                await handle_session_end(session_id)

    except WebSocketDisconnect:
        if session_id in active_connections:
            active_connections[session_id].pop(conn_id, None)
            if not active_connections[session_id]:
                del active_connections[session_id]
                await _cleanup_asr(session_id)
                # Clean up audio recorder for this session
                recorder = audio_recorders.pop(session_id, None)
                if recorder:
                    paths = recorder.flush()
                    for spk, fp in paths.items():
                        print(f"[Recording] Disconnect-flushed {spk}: {fp}")
                    # Persist recording_path to DB (safety net in case handle_session_end wasn't called)
                    recording_path = paths.get("sales") or paths.get("customer") or None
                    if recording_path:
                        try:
                            async with async_session() as db:
                                session = await db.get(SalesSession, _uuid.UUID(session_id))
                                if session:
                                    session.recording_path = recording_path
                                    # Auto-complete session if all parties disconnected
                                    if session.status in ("created", "active"):
                                        from datetime import datetime, timezone
                                        session.status = "completed"
                                        session.ended_at = datetime.now(timezone.utc)
                                        if session.started_at:
                                            session.duration_seconds = int(
                                                (session.ended_at - session.started_at).total_seconds()
                                            )
                                    await db.commit()
                                    print(f"[Recording] Saved path to DB on disconnect for session={session_id}")
                                    # Trigger post-session Celery processing
                                    from app.workers.tasks.post_session import process_session_after_end
                                    process_session_after_end.delay(session_id)
                                    print(f"[Recording] Triggered Celery on disconnect for session={session_id}")
                        except Exception as e:
                            print(f"[Recording] Failed to save recording_path on disconnect: {e}")
        print(f"[WS] Disconnected: session={session_id}, role={role}, conn_id={conn_id}")
    except Exception as e:
        print(f"WebSocket error: {e}")
        if session_id in active_connections:
            active_connections[session_id].pop(conn_id, None)
            if not active_connections[session_id]:
                del active_connections[session_id]
                await _cleanup_asr(session_id)
        # Flush & save recording even on unexpected errors (same logic as disconnect)
        recorder = audio_recorders.pop(session_id, None)
        if recorder:
            paths = recorder.flush()
            if paths:
                print(f"[Recording] Error-flushed: {paths}")
                recording_path = paths.get("sales") or paths.get("customer") or None
                if recording_path:
                    try:
                        async with async_session() as db:
                            session = await db.get(SalesSession, _uuid.UUID(session_id))
                            if session:
                                session.recording_path = recording_path
                                if session.status in ("created", "active"):
                                    from datetime import datetime, timezone
                                    session.status = "completed"
                                    session.ended_at = datetime.now(timezone.utc)
                                    if session.started_at:
                                        session.duration_seconds = int(
                                            (session.ended_at - session.started_at).total_seconds()
                                        )
                                await db.commit()
                                from app.workers.tasks.post_session import process_session_after_end
                                process_session_after_end.delay(session_id)
                    except Exception as ex:
                        print(f"[Recording] Failed to save on error-flush: {ex}")
        reason = str(e)[:120]
        try:
            await websocket.close(code=4000, reason=reason)
        except Exception:
            pass


async def handle_transcript_input(session_id: str, message: dict, role: str):
    """Handle text transcript input, run AI analysis Pipeline."""
    text = message.get("text", "")
    speaker = message.get("speaker", role)

    if not text.strip():
        return

    if len(text) > 5000:
        text = text[:5000]

    try:
        async with async_session() as db:
            from app.models.session import TranscriptSegment
            segment = TranscriptSegment(
                session_id=uuid.UUID(session_id),
                speaker=speaker,
                text=text,
                confidence=message.get("confidence", 0.9),
            )
            db.add(segment)
            await db.commit()
    except Exception as e:
        print(f"Store segment failed: {e}")
        return

    try:
        pipeline = AnalysisPipeline(session_id)
        results = await pipeline.analyze(text, speaker)
    except Exception as e:
        print(f"AI Pipeline failed: {e}")
        return

    # Broadcast transcript text to all connections (so it shows in the transcript panel)
    for conn in active_connections.get(session_id, {}).values():
        try:
            await conn["ws"].send_json({
                "type": "transcript",
                "session_id": session_id,
                "speaker": speaker,
                "text": text,
                "language": "zh",
                "is_final": True,
            })
        except Exception:
            pass

    # Broadcast AI analysis results to ALL sales connections
    for conn in active_connections.get(session_id, {}).values():
        if conn["role"] != "sales":
            continue
        try:
            for result_type, result_data in results.items():
                await conn["ws"].send_json({
                    "type": result_type,
                    "data": result_data,
                })
        except Exception:
            pass


async def handle_session_end(session_id: str):
    """Handle session end — save recording and trigger post-session processing."""
    import uuid as _uuid

    # Flush & close ASR connections
    await _cleanup_asr(session_id)

    # Save recording to WAV
    recorder = audio_recorders.pop(session_id, None)
    print(f"[Recording] handle_session_end: recorder={'present' if recorder else 'None'}, "
          f"active_recorders={list(audio_recorders.keys())}")
    recording_path = None
    if recorder:
        print(f"[Recording] Flushing buffers: sales={len(recorder.sales_buffer)} customer={len(recorder.customer_buffer)}")
        paths = recorder.flush()
        recording_path = paths.get("sales") or paths.get("customer") or None
        print(f"[Recording] Flush result: paths={list(paths.keys())} selected={recording_path}")

    # Persist recording_path to DB
    if recording_path:
        try:
            async with async_session() as db:
                from app.models.session import SalesSession
                session = await db.get(SalesSession, _uuid.UUID(session_id))
                if session:
                    session.recording_path = recording_path
                    await db.commit()
                    print(f"[Recording] Saved path to DB for session={session_id}")
        except Exception as e:
            print(f"[Recording] Failed to save recording_path: {e}")

    # Trigger Celery post-processing
    from app.workers.tasks.post_session import process_session_after_end
    process_session_after_end.delay(session_id)
    print(f"[WS] Triggered post-session processing for session={session_id}")


async def push_content_to_customer(session_id: str, content: dict):
    """Push content to customer client."""
    customer_ws = _get_role_ws(session_id, "customer")
    if customer_ws:
        try:
            await customer_ws.send_json({
                "type": "push_content",
                "data": content,
            })
        except Exception:
            pass

    sales_ws = _get_role_ws(session_id, "sales")
    if sales_ws:
        try:
            await sales_ws.send_json({
                "type": "push_content_ack",
                "data": {"status": "sent", "content_id": content.get("id")},
            })
        except Exception:
            pass


async def generate_vehicle_content(session_id: str, topic: str, vehicle: str):
    """Generate vehicle content via AI and send to sales for preview."""
    from app.engine.llm_client import get_llm_client
    from datetime import datetime

    print(f"[WS] generate_vehicle_content: session={session_id}, topic={topic}, vehicle={vehicle}")
    llm = get_llm_client()
    vehicle_name = vehicle or "XPeng MONA M03"

    prompt = f"""你是一位专业的汽车产品专家。请生成关于"{topic}"的车辆介绍内容，车型为{vehicle_name}，内容供销售顾问推送给客户查看。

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
        print(f"[WS] Calling LLM chat for topic={topic}...")
        response = await llm.chat(
            "你是一位专业的汽车产品专家，擅长用简洁清晰的语言介绍车辆特性。",
            prompt,
            temperature=0.3,
            max_tokens=1024,
        )
        print(f"[WS] LLM response received, length={len(response)}")

        import re
        json_match = re.search(r"\{[\s\S]*\}", response, re.DOTALL)
        if json_match:
            content_data = json.loads(json_match.group())
            content_data["id"] = str(uuid.uuid4())
            content_data["timestamp"] = datetime.utcnow().isoformat()
            content_data["vehicle"] = vehicle_name
            content_data["topic"] = topic

            sales_ws = _get_role_ws(session_id, "sales")
            if sales_ws:
                await sales_ws.send_json({
                    "type": "vehicle_content_generated",
                    "data": content_data,
                })
                print(f"[WS] Sent vehicle_content_generated to sales, session={session_id}")
            else:
                print(f"[WS] No sales WebSocket found for session={session_id}")
        else:
            raise ValueError("LLM did not return valid JSON")
    except Exception as e:
        sales_ws = _get_role_ws(session_id, "sales")
        if sales_ws:
            await sales_ws.send_json({
                "type": "vehicle_content_error",
                "data": {"error": str(e), "topic": topic},
            })
