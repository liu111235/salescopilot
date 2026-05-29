import uuid
from pydantic import BaseModel, field_serializer
from typing import Optional


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    username: Optional[str] = None
    user_id: Optional[str] = None
    role: Optional[str] = None


class LoginRequest(BaseModel):
    username: str
    password: str


class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    full_name: Optional[str] = None
    role: str = "sales"
    phone: Optional[str] = None
    dealership_id: Optional[str] = None


class UserResponse(BaseModel):
    id: uuid.UUID
    username: str
    email: str
    full_name: Optional[str] = None
    role: str
    phone: Optional[str] = None
    is_active: bool
    dealership_id: Optional[uuid.UUID] = None

    @field_serializer("id", "dealership_id")
    def serialize_uuid(self, v: uuid.UUID | None) -> str | None:
        return str(v) if v else None

    class Config:
        from_attributes = True
