from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    phone: str = Field(min_length=1, max_length=20)
    wechat_id: Optional[str] = None
    source: str = "online"
    intent_vehicle: Optional[str] = None
    budget_range: Optional[str] = None
    purchase_timeframe: Optional[str] = None
    notes: Optional[str] = None


class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    wechat_id: Optional[str] = None
    source: Optional[str] = None
    status: Optional[str] = None
    intent_vehicle: Optional[str] = None
    budget_range: Optional[str] = None
    purchase_timeframe: Optional[str] = None
    decision_stage: Optional[str] = None
    customer_type: Optional[str] = None
    tags: Optional[list] = None
    notes: Optional[str] = None
    assigned_to: Optional[uuid.UUID] = None


class CustomerResponse(BaseModel):
    id: uuid.UUID
    name: str
    phone: str
    wechat_id: Optional[str]
    source: str
    status: str
    intent_vehicle: Optional[str]
    budget_range: Optional[str]
    purchase_timeframe: Optional[str]
    decision_stage: Optional[str]
    customer_type: Optional[str]
    tags: list
    notes: Optional[str]
    assigned_to: Optional[uuid.UUID]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class CustomerProfileResponse(BaseModel):
    id: uuid.UUID
    customer_id: uuid.UUID
    session_id: Optional[uuid.UUID]
    decision_stage: Optional[str]
    core_need: Optional[str]
    customer_type: Optional[str]
    purchase_probability: Optional[str]
    purchase_score: float
    score_reason: dict
    interests: list
    concerns: list
    objections: list
    sentiment_timeline: list
    next_contact_time: Optional[datetime]
    follow_suggestions: Optional[str]
    generated_at: datetime

    class Config:
        from_attributes = True
