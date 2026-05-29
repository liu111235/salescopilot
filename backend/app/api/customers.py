import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user
from app.models.database import get_db
from app.models.user import User
from app.models.customer import Customer
from app.models.session import SalesSession, TranscriptSegment, AnalysisEvent, FullTranscript, ScriptQualityScore
from app.schemas.customer import CustomerCreate, CustomerUpdate, CustomerResponse

router = APIRouter(prefix="/api/customers", tags=["customers"])


@router.post("", response_model=CustomerResponse)
async def create_customer(
    req: CustomerCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    # Check if customer with this phone already exists → reuse instead of duplicating
    existing_result = await db.execute(
        select(Customer).where(Customer.phone == req.phone)
    )
    existing = existing_result.scalars().first()
    if existing:
        # Update name and intent if provided, so stale info gets refreshed
        if req.name and req.name != "新客户":
            existing.name = req.name
        if req.intent_vehicle:
            existing.intent_vehicle = req.intent_vehicle
        await db.flush()
        await db.refresh(existing)
        return existing

    customer = Customer(
        name=req.name,
        phone=req.phone,
        wechat_id=req.wechat_id,
        source=req.source,
        intent_vehicle=req.intent_vehicle,
        budget_range=req.budget_range,
        purchase_timeframe=req.purchase_timeframe,
        notes=req.notes,
        created_by=user.id,
        assigned_to=user.id,
    )
    db.add(customer)
    await db.flush()
    await db.refresh(customer)
    return customer


@router.get("", response_model=list[CustomerResponse])
async def list_customers(
    status: str | None = None,
    search: str | None = None,
    limit: int = 20,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Customer)
    if user.role == "sales":
        stmt = stmt.where(Customer.assigned_to == user.id)
    if status:
        stmt = stmt.where(Customer.status == status)
    if search:
        stmt = stmt.where(
            (Customer.name.ilike(f"%{search}%")) | (Customer.phone.ilike(f"%{search}%"))
        )
    stmt = stmt.order_by(Customer.updated_at.desc()).offset(offset).limit(limit)
    result = await db.execute(stmt)
    return result.scalars().all()


@router.get("/by-phone/{phone}", response_model=CustomerResponse)
async def get_customer_by_phone(
    phone: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Look up a customer by phone number (exact match). Returns 404 if not found."""
    result = await db.execute(select(Customer).where(Customer.phone == phone))
    customer = result.scalars().first()
    if not customer:
        raise HTTPException(status_code=404, detail="客户不存在")
    return customer


@router.get("/{customer_id}", response_model=CustomerResponse)
async def get_customer(
    customer_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    customer = await db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="客户不存在")
    return customer


@router.patch("/{customer_id}", response_model=CustomerResponse)
async def update_customer(
    customer_id: uuid.UUID,
    req: CustomerUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    customer = await db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="客户不存在")

    if user.role == "sales" and customer.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="无权操作")

    update_data = req.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(customer, key, value)
    await db.flush()
    await db.refresh(customer)
    return customer


@router.delete("/{customer_id}", status_code=204)
async def delete_customer(
    customer_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    customer = await db.get(Customer, customer_id)
    if not customer:
        raise HTTPException(status_code=404, detail="客户不存在")
    if user.role == "sales" and customer.assigned_to != user.id:
        raise HTTPException(status_code=403, detail="无权操作")

    # Delete related sessions and their child records (manual cascade)
    sessions_result = await db.execute(
        select(SalesSession.id).where(SalesSession.customer_id == customer_id)
    )
    session_ids = [row[0] for row in sessions_result.all()]
    for sid in session_ids:
        await db.execute(delete(ScriptQualityScore).where(ScriptQualityScore.session_id == sid))
        await db.execute(delete(AnalysisEvent).where(AnalysisEvent.session_id == sid))
        await db.execute(delete(FullTranscript).where(FullTranscript.session_id == sid))
        await db.execute(delete(TranscriptSegment).where(TranscriptSegment.session_id == sid))
        await db.execute(delete(SalesSession).where(SalesSession.id == sid))

    await db.delete(customer)
    await db.flush()
