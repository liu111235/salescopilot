import uuid
from datetime import datetime

from sqlalchemy import String, DateTime, ForeignKey, Text, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.database import Base


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    wechat_id: Mapped[str] = mapped_column(String(100), nullable=True)
    source: Mapped[str] = mapped_column(String(50), default="online")
    status: Mapped[str] = mapped_column(String(30), default="new")
    intent_vehicle: Mapped[str] = mapped_column(String(255), nullable=True)
    budget_range: Mapped[str] = mapped_column(String(100), nullable=True)
    purchase_timeframe: Mapped[str] = mapped_column(String(50), nullable=True)
    decision_stage: Mapped[str] = mapped_column(String(50), nullable=True)
    customer_type: Mapped[str] = mapped_column(String(50), nullable=True)
    tags: Mapped[dict] = mapped_column(JSONB, default=list)
    notes: Mapped[str] = mapped_column(Text, nullable=True)
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    assigned_to: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    sales_sessions = relationship("SalesSession", back_populates="customer")
    profiles = relationship("CustomerProfile", back_populates="customer")


class CustomerProfile(Base):
    __tablename__ = "customer_profiles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("customers.id", ondelete="CASCADE"))
    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("sales_sessions.id", ondelete="SET NULL"), nullable=True)
    decision_stage: Mapped[str] = mapped_column(String(50), nullable=True)
    core_need: Mapped[str] = mapped_column(String(100), nullable=True)
    customer_type: Mapped[str] = mapped_column(String(50), nullable=True)
    purchase_probability: Mapped[str] = mapped_column(String(10), nullable=True)
    purchase_score: Mapped[float] = mapped_column(default=0.0)
    score_reason: Mapped[dict] = mapped_column(JSONB, default=dict)
    interests: Mapped[dict] = mapped_column(JSONB, default=list)
    concerns: Mapped[dict] = mapped_column(JSONB, default=list)
    objections: Mapped[dict] = mapped_column(JSONB, default=list)
    sentiment_timeline: Mapped[dict] = mapped_column(JSONB, default=list)
    next_contact_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=True)
    follow_suggestions: Mapped[str] = mapped_column(Text, nullable=True)
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    customer = relationship("Customer", back_populates="profiles")
