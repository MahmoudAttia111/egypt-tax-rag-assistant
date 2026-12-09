from fastapi import APIRouter

from app.api.v1 import admin, auth, chat, laws, saved, users

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(auth.router)
api_v1_router.include_router(chat.router)
api_v1_router.include_router(laws.router)
api_v1_router.include_router(saved.router)
api_v1_router.include_router(users.router)
api_v1_router.include_router(admin.router)
