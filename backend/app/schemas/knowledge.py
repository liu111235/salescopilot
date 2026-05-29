from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
import uuid


class KnowledgeEntryCreate(BaseModel):
    model_id: Optional[uuid.UUID] = None
    category: str
    title: str = Field(min_length=1, max_length=500)
    content: str
    keywords: Optional[list[str]] = None
    source: Optional[str] = None


class KnowledgeEntryResponse(BaseModel):
    id: uuid.UUID
    model_id: Optional[uuid.UUID]
    category: str
    title: str
    content: str
    keywords: Optional[list[str]]
    source: Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class KnowledgeSearchRequest(BaseModel):
    query: str = Field(min_length=1)
    top_k: int = Field(default=3, ge=1, le=10)
    category: Optional[str] = None


class KnowledgeSearchResult(BaseModel):
    id: uuid.UUID
    title: str
    content: str
    category: str
    relevance_score: float
    model_name: Optional[str] = None
    brand_name: Optional[str] = None


class RAGContext(BaseModel):
    query: str
    knowledge_items: list[KnowledgeSearchResult]
    system_context: str
