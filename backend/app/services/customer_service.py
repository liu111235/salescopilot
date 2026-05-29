import uuid

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.customer import Customer, CustomerProfile


class CustomerService:
    """客户管理业务逻辑"""

    async def update_customer_profile(
        self, db: AsyncSession, customer_id: uuid.UUID, profile_data: dict
    ) -> CustomerProfile | None:
        """更新客户画像"""
        customer = await db.get(Customer, customer_id)
        if not customer:
            return None

        # 更新客户主表的核心字段
        update_fields = {}
        for field in ["decision_stage", "customer_type"]:
            if field in profile_data and profile_data[field]:
                update_fields[field] = profile_data[field]

        if update_fields:
            stmt = update(Customer).where(Customer.id == customer_id).values(**update_fields)
            await db.execute(stmt)

        # 创建客户画像记录
        profile = CustomerProfile(
            customer_id=customer_id,
            session_id=uuid.UUID(profile_data["session_id"]) if profile_data.get("session_id") else None,
            decision_stage=profile_data.get("decision_stage"),
            core_need=profile_data.get("core_need"),
            customer_type=profile_data.get("customer_type"),
            purchase_probability=profile_data.get("purchase_probability"),
            purchase_score=profile_data.get("purchase_score", 0.0),
            score_reason=profile_data.get("score_reason", {}),
            interests=profile_data.get("interests", []),
            concerns=profile_data.get("concerns", []),
            objections=profile_data.get("objections_summary", []),
            sentiment_timeline=profile_data.get("sentiment_timeline", []),
            next_contact_time=profile_data.get("next_contact_time"),
            follow_suggestions=profile_data.get("follow_suggestions"),
        )
        db.add(profile)
        await db.flush()
        await db.refresh(profile)
        return profile

    async def get_customer_profiles(
        self, db: AsyncSession, customer_id: uuid.UUID, limit: int = 10
    ) -> list[CustomerProfile]:
        stmt = (
            select(CustomerProfile)
            .where(CustomerProfile.customer_id == customer_id)
            .order_by(CustomerProfile.generated_at.desc())
            .limit(limit)
        )
        result = await db.execute(stmt)
        return result.scalars().all()


# 全局单例
_customer_service: CustomerService | None = None


def get_customer_service() -> CustomerService:
    global _customer_service
    if _customer_service is None:
        _customer_service = CustomerService()
    return _customer_service
