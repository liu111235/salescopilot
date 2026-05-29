from sqlalchemy import create_engine, text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine, AsyncSession
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import get_settings

settings = get_settings()

engine = create_async_engine(
    settings.database_url,
    echo=settings.debug,
    pool_size=20,
    max_overflow=10,
    pool_pre_ping=True,
)

async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

# Synchronous engine & session for Celery tasks
sync_engine = create_engine(settings.database_url_sync, echo=settings.debug)
SyncSession = sessionmaker(sync_engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    async with async_session() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Column migrations (no Alembic)
        for col_sql in [
            "ALTER TABLE sales_sessions ADD COLUMN IF NOT EXISTS recording_path VARCHAR(500)",
            "ALTER TABLE sales_sessions ADD COLUMN IF NOT EXISTS report_json JSONB",
            "ALTER TABLE sales_sessions ADD COLUMN IF NOT EXISTS report_generated_at TIMESTAMPTZ",
        ]:
            await conn.execute(text(col_sql))
