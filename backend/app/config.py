from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # Application
    app_name: str = "SalesCopilot CN"
    app_version: str = "1.0.0"
    environment: str = "development"
    debug: bool = True
    secret_key: str = "change-me-to-a-random-secret-key"

    # Database
    database_url: str = "postgresql+asyncpg://salescopilot:salescopilot123@localhost:5432/salescopilot"
    database_url_sync: str = "postgresql://salescopilot:salescopilot123@localhost:5432/salescopilot"

    # Redis
    redis_url: str = "redis://localhost:6379/0"
    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"

    # LiveKit
    livekit_url: str = "http://localhost:7880"
    livekit_node_ip: str = ""
    livekit_api_key: str = "devkey"
    livekit_api_secret: str = "devsecret"

    # LLM
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com/v1"
    qwen_api_key: str = ""
    qwen_base_url: str = "https://dashscope.aliyuncs.com/compatible-mode/v1"
    glm_api_key: str = ""
    glm_base_url: str = "https://open.bigmodel.cn/api/paas/v4"
    spark_api_key: str = ""
    spark_api_secret: str = ""
    spark_app_id: str = ""
    spark_base_url: str = "https://spark-api-open.xf-yun.com/x2/"
    llm_default_provider: str = "deepseek"
    llm_default_model: str = "deepseek-chat"

    # Alibaba Cloud STT
    alibaba_stt_access_key_id: str = ""
    alibaba_stt_access_key_secret: str = ""
    alibaba_stt_app_key: str = ""

    # Public URL (used for customer invite links — set to LAN IP for production)
    public_base_url: str = ""

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # File Storage
    upload_dir: str = "/app/uploads"
    recording_dir: str = "/app/recordings"

    # JWT
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440  # 24 hours

    class Config:
        env_file = ".env"
        case_sensitive = False
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
