from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class SessionCreate(BaseModel):
    customer_id: uuid.UUID
    session_type: str = "video"


class SessionResponse(BaseModel):
    id: uuid.UUID
    sales_id: uuid.UUID
    customer_id: uuid.UUID
    customer_name: Optional[str] = None
    status: str
    session_type: str
    livekit_room_name: Optional[str]
    customer_join_url: Optional[str]
    customer_link_sent: bool
    started_at: Optional[datetime]
    ended_at: Optional[datetime]
    duration_seconds: int
    recording_path: Optional[str] = None
    report_json: Optional[dict] = None
    report_generated_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class SessionDetailResponse(SessionResponse):
    transcript_segments: list["TranscriptSegmentResponse"] = []
    analysis_events: list["AnalysisEventResponse"] = []


class TranscriptSegmentResponse(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    speaker: str
    text: str
    start_time_seconds: Optional[float]
    end_time_seconds: Optional[float]
    confidence: float
    created_at: datetime

    class Config:
        from_attributes = True


class AnalysisEventResponse(BaseModel):
    id: uuid.UUID
    session_id: uuid.UUID
    event_type: str
    payload: dict
    created_at: datetime

    class Config:
        from_attributes = True


class SessionEndRequest(BaseModel):
    session_id: uuid.UUID


class SessionStatsResponse(BaseModel):
    total_sessions: int
    active_sessions: int
    completed_sessions: int
    avg_duration_seconds: float
    avg_purchase_score: float
    conversion_rate: float = 0.0
