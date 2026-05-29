from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class AnalysisPayload(BaseModel):
    session_id: str
    event_type: str
    data: dict


class SentimentResult(BaseModel):
    emotion: str = Field(description="interested/hesitant/satisfied/confused/resistant/indifferent")
    confidence: float = Field(ge=0.0, le=1.0)
    trend: str = Field(description="rising/stable/falling")
    timestamp: float


class IntentResult(BaseModel):
    intent_type: str = Field(description="price_inquiry/feature_inquiry/comparison/objection/interest_signal/purchase_intent/other")
    confidence: float = Field(ge=0.0, le=1.0)
    keywords: list[str]
    timestamp: float


class ObjectionResult(BaseModel):
    objection_type: str = Field(description="price/trust/need/competitor/time/product/service")
    confidence: float = Field(ge=0.0, le=1.0)
    original_text: str
    suggested_response: Optional[str] = None
    timestamp: float


class ScriptRecommendation(BaseModel):
    category: str
    title: str
    content: str
    relevance_score: float
    source: str = Field(description="knowledge_base/template/llm_generated")
    knowledge_refs: list[str] = []


class PurchaseScoreResult(BaseModel):
    score: float = Field(ge=0.0, le=100.0)
    level: str = Field(description="high/medium/low")
    positive_signals: list[str]
    warning_signals: list[str]
    trend: str
    timestamp: float


class StageProgress(BaseModel):
    current_stage: str
    stage_name: str
    completion: float = Field(ge=0.0, le=1.0)
    should_advance: bool
    next_stage: Optional[str] = None
    hint: Optional[str] = None


class SSEEvent(BaseModel):
    event: str
    data: dict
    id: Optional[str] = None
