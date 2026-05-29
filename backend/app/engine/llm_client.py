import time
from enum import Enum
from typing import AsyncIterator

from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

from app.config import get_settings

settings = get_settings()


class LLMProvider(str, Enum):
    DEEPSEEK = "deepseek"
    QWEN = "qwen"
    GLM = "glm"
    SPARK = "spark"
    CUSTOM = "custom"


def _env_provider_config(provider: LLMProvider) -> dict:
    """Build provider config from environment settings."""
    env_map = {
        LLMProvider.DEEPSEEK: {
            "base_url": settings.deepseek_base_url,
            "api_key": settings.deepseek_api_key,
            "default_model": "deepseek-chat",
        },
        LLMProvider.QWEN: {
            "base_url": settings.qwen_base_url,
            "api_key": settings.qwen_api_key,
            "default_model": "qwen-turbo",
        },
        LLMProvider.GLM: {
            "base_url": settings.glm_base_url,
            "api_key": settings.glm_api_key,
            "default_model": "glm-4",
        },
        LLMProvider.SPARK: {
            "base_url": settings.spark_base_url,
            "api_key": (
                f"{settings.spark_api_key}:{settings.spark_api_secret}"
                if settings.spark_api_secret
                else settings.spark_api_key
            ),
            "default_model": "spark-x",
        },
        LLMProvider.CUSTOM: {
            "base_url": "",
            "api_key": "",
            "default_model": "",
        },
    }
    return env_map.get(provider, env_map[LLMProvider.DEEPSEEK])


async def _get_db_overrides() -> dict[str, str]:
    """Read LLM settings from database (non-blocking). Returns empty dict if table missing."""
    try:
        from app.models.database import async_session
        from sqlalchemy import select
        from app.models.settings import AppSetting

        async with async_session() as db:
            result = await db.execute(select(AppSetting))
            rows = result.scalars().all()
            return {r.key: r.value for r in rows}
    except Exception:
        return {}


def _build_config(provider: LLMProvider, db_overrides: dict[str, str] | None = None) -> dict:
    """Merge env defaults with DB overrides for a provider."""
    env = _env_provider_config(provider)
    if not db_overrides:
        return env

    if provider == LLMProvider.CUSTOM:
        return {
            "base_url": db_overrides.get("custom_base_url", ""),
            "api_key": db_overrides.get("custom_api_key", ""),
            "default_model": db_overrides.get("custom_model", ""),
        }

    # Map provider to its DB keys
    key_map = {
        LLMProvider.DEEPSEEK: ("deepseek_api_key", "deepseek_base_url"),
        LLMProvider.QWEN: ("qwen_api_key", "qwen_base_url"),
        LLMProvider.GLM: ("glm_api_key", "glm_base_url"),
        LLMProvider.SPARK: ("spark_api_key", "spark_base_url"),
    }
    api_key_field, base_url_field = key_map.get(provider, (None, None))

    return {
        "base_url": db_overrides.get(base_url_field, "") or env["base_url"],
        "api_key": db_overrides.get(api_key_field, "") or env["api_key"],
        "default_model": db_overrides.get("llm_default_model", "") or env["default_model"],
    }


class LLMClient:
    """多模型 LLM 客户端，支持自动降级"""

    def __init__(self, provider: LLMProvider | None = None):
        default = settings.llm_default_provider
        if default in ("custom", "Custom"):
            self.provider = LLMProvider.CUSTOM
        elif default in [p.value for p in LLMProvider]:
            self.provider = LLMProvider(default)
        else:
            self.provider = provider or LLMProvider.DEEPSEEK
        self.failure_count: dict[LLMProvider, int] = {p: 0 for p in LLMProvider}
        self.circuit_open: dict[LLMProvider, bool] = {p: False for p in LLMProvider}
        self.failure_threshold = 5
        self.clients: dict[LLMProvider, AsyncOpenAI] = {}
        self._config_cache: dict[LLMProvider, dict] = {}
        self._db_overrides: dict[str, str] | None = None
        self._db_loaded: bool = False

    async def _ensure_db_config(self):
        """Lazily load DB overrides on first use."""
        if self._db_loaded:
            return
        self._db_overrides = await _get_db_overrides() or {}
        if self._db_overrides:
            new_default = self._db_overrides.get("llm_default_provider", "")
            if new_default in [p.value for p in LLMProvider]:
                self.provider = LLMProvider(new_default)
        self._db_loaded = True

    async def _get_client(self, provider: LLMProvider) -> AsyncOpenAI:
        await self._ensure_db_config()
        config = self._config_cache.get(provider)
        if not config:
            config = _build_config(provider, self._db_overrides)
            self._config_cache[provider] = config

        if provider not in self.clients:
            self.clients[provider] = AsyncOpenAI(
                api_key=config["api_key"] or "sk-placeholder",
                base_url=config["base_url"] or "https://api.openai.com/v1",
                timeout=30.0,
            )
        return self.clients[provider]

    def reload_config(self, db_overrides: dict[str, str] | None = None):
        """Rebuild config cache with fresh DB settings."""
        self._config_cache.clear()
        self.clients.clear()
        self._db_overrides = db_overrides
        self._db_loaded = db_overrides is not None
        if db_overrides:
            new_default = db_overrides.get("llm_default_provider", "")
            if new_default and new_default in [p.value for p in LLMProvider]:
                self.provider = LLMProvider(new_default)

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=1, max=10))
    async def _call_llm(
        self,
        provider: LLMProvider,
        system_prompt: str,
        user_prompt: str,
        temperature: float = 0.3,
        max_tokens: int = 512,
    ) -> str:
        if self.circuit_open.get(provider, False):
            raise Exception(f"Circuit breaker open for {provider}")

        client = await self._get_client(provider)
        config = self._config_cache.get(provider, _build_config(provider, self._db_overrides))

        response = await client.chat.completions.create(
            model=config.get("default_model", "deepseek-chat"),
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=temperature,
            max_tokens=max_tokens,
        )
        content = response.choices[0].message.content or ""
        self.failure_count[provider] = 0
        return content

    async def chat(self, system_prompt: str, user_prompt: str, **kwargs) -> str:
        """按优先级尝试各模型，失败时自动降级"""
        providers = sorted(LLMProvider, key=lambda p: (
            p != self.provider,  # 当前provider优先
            self.failure_count.get(p, 0),  # 失败次数少的优先
        ))

        last_error = None
        for provider in providers:
            if self.circuit_open.get(provider):
                continue
            try:
                result = await self._call_llm(provider, system_prompt, user_prompt, **kwargs)
                return result
            except Exception as e:
                last_error = e
                self.failure_count[provider] += 1
                if self.failure_count[provider] >= self.failure_threshold:
                    self.circuit_open[provider] = True
                continue

        raise Exception(f"All LLM providers failed. Last error: {last_error}")

    async def chat_stream(self, system_prompt: str, user_prompt: str, **kwargs) -> AsyncIterator[str]:
        """流式调用 LLM，逐 token 返回"""
        provider = self.provider
        if self.circuit_open.get(provider):
            for p in LLMProvider:
                if not self.circuit_open.get(p):
                    provider = p
                    break

        client = await self._get_client(provider)
        config = self._config_cache.get(provider, _build_config(provider, self._db_overrides))

        stream = await client.chat.completions.create(
            model=config.get("default_model", "deepseek-chat"),
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=kwargs.get("temperature", 0.3),
            max_tokens=kwargs.get("max_tokens", 512),
            stream=True,
        )

        async for chunk in stream:
            if chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content

    def reset_circuit(self, provider: LLMProvider):
        self.circuit_open[provider] = False
        self.failure_count[provider] = 0


# 全局单例
_llm_client: LLMClient | None = None


def get_llm_client() -> LLMClient:
    global _llm_client
    if _llm_client is None:
        _llm_client = LLMClient()
    return _llm_client


def reset_llm_client():
    global _llm_client
    _llm_client = None
