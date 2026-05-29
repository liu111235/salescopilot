from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user
from app.config import get_settings
from app.models.database import get_db, async_session
from app.models.settings import AppSetting
from app.models.user import User

router = APIRouter(prefix="/api/settings", tags=["settings"])

cfg = get_settings()

# LLM setting keys + env fallback defaults
LLM_KEYS = {
    "deepseek_api_key": cfg.deepseek_api_key,
    "deepseek_base_url": cfg.deepseek_base_url,
    "qwen_api_key": cfg.qwen_api_key,
    "qwen_base_url": cfg.qwen_base_url,
    "glm_api_key": cfg.glm_api_key,
    "glm_base_url": cfg.glm_base_url,
    "spark_api_key": cfg.spark_api_key,
    "spark_api_secret": cfg.spark_api_secret,
    "spark_app_id": cfg.spark_app_id,
    "spark_base_url": cfg.spark_base_url,
    "llm_default_provider": cfg.llm_default_provider,
    "llm_default_model": cfg.llm_default_model,
    "custom_api_key": "",
    "custom_base_url": "",
    "custom_model": "",
}

PROVIDER_PRESETS = {
    "deepseek": {"base_url": cfg.deepseek_base_url, "model": "deepseek-chat"},
    "qwen": {"base_url": cfg.qwen_base_url, "model": "qwen-turbo"},
    "glm": {"base_url": cfg.glm_base_url, "model": "glm-4"},
    "spark": {"base_url": cfg.spark_base_url, "model": "spark-x"},
    "custom": {"base_url": "", "model": ""},
}

# STT setting keys + env fallback defaults
STT_KEYS = {
    "stt_default_provider": "alibaba",
    "alibaba_stt_access_key_id": cfg.alibaba_stt_access_key_id,
    "alibaba_stt_access_key_secret": cfg.alibaba_stt_access_key_secret,
    "alibaba_stt_app_key": cfg.alibaba_stt_app_key,
    "openai_stt_api_key": "",
    "openai_stt_base_url": "https://api.openai.com/v1",
    "openai_stt_model": "whisper-1",
    "custom_stt_api_key": "",
    "custom_stt_base_url": "",
    "custom_stt_model": "",
}

STT_PROVIDER_PRESETS = {
    "alibaba": {"base_url": "https://nls-gateway.cn-shanghai.aliyuncs.com/ws/v1", "model": "paraformer-v1"},
    "openai": {"base_url": "https://api.openai.com/v1", "model": "whisper-1"},
    "custom": {"base_url": "", "model": ""},
}


async def _get_db_settings(db: AsyncSession) -> dict[str, str]:
    """Read all app_settings from DB and return as dict."""
    result = await db.execute(select(AppSetting))
    rows = result.scalars().all()
    return {r.key: r.value for r in rows}


@router.get("/llm")
async def get_llm_settings(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Return LLM provider settings, merging DB overrides on top of env defaults."""
    db_settings = await _get_db_settings(db)

    merged = {}
    for key, env_default in LLM_KEYS.items():
        merged[key] = db_settings.get(key, env_default)

    # Add provider presets so frontend can show defaults
    merged["provider_presets"] = PROVIDER_PRESETS

    return merged


@router.put("/llm")
async def update_llm_settings(
    payload: dict,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Save LLM settings to database (upsert). Only known keys are accepted."""
    if user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="仅管理员和经理可修改设置")

    updated_count = 0
    for key, value in payload.items():
        if key not in LLM_KEYS:
            continue
        # Upsert
        existing = await db.get(AppSetting, key)
        if existing:
            existing.value = str(value)
        else:
            db.add(AppSetting(key=key, value=str(value)))
        updated_count += 1

    await db.commit()

    # Reset LLM client singleton so it picks up new config
    from app.engine.llm_client import reset_llm_client
    reset_llm_client()

    return {"status": "ok", "updated": updated_count}


@router.get("/stt")
async def get_stt_settings(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Return STT provider settings, merging DB overrides on top of env defaults."""
    db_settings = await _get_db_settings(db)

    merged = {}
    for key, env_default in STT_KEYS.items():
        merged[key] = db_settings.get(key, env_default)

    merged["provider_presets"] = STT_PROVIDER_PRESETS

    return merged


@router.put("/stt")
async def update_stt_settings(
    payload: dict,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """Save STT settings to database (upsert). Only known keys are accepted."""
    if user.role not in ("admin", "manager"):
        raise HTTPException(status_code=403, detail="仅管理员和经理可修改设置")

    updated_count = 0
    for key, value in payload.items():
        if key not in STT_KEYS:
            continue
        existing = await db.get(AppSetting, key)
        if existing:
            existing.value = str(value)
        else:
            db.add(AppSetting(key=key, value=str(value)))
        updated_count += 1

    await db.commit()

    return {"status": "ok", "updated": updated_count}
