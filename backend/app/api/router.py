from fastapi import APIRouter
from app.api.auth import router as auth_router
from app.api.sessions import router as sessions_router
from app.api.customers import router as customers_router
from app.api.knowledge import router as knowledge_router
from app.api.admin import router as admin_router
from app.api.ws import router as ws_router
from app.api.settings import router as settings_router

api_router = APIRouter()

api_router.include_router(auth_router)
api_router.include_router(sessions_router)
api_router.include_router(customers_router)
api_router.include_router(knowledge_router)
api_router.include_router(admin_router)
api_router.include_router(ws_router)
api_router.include_router(settings_router)
