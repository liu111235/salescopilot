from celery import Celery

from app.config import get_settings

settings = get_settings()

celery_app = Celery(
    "salescopilot",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=[
        "app.workers.tasks.post_session",
        "app.workers.tasks.quality",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Shanghai",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=600,  # 10分钟
    task_soft_time_limit=480,  # 8分钟软超时
    worker_max_tasks_per_child=100,
)
