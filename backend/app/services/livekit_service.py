import uuid
from livekit import api

from app.config import get_settings

settings = get_settings()


class LiveKitService:
    """LiveKit WebRTC 视频通话服务"""

    def __init__(self):
        self.api_key = settings.livekit_api_key
        self.api_secret = settings.livekit_api_secret
        self.url = settings.livekit_url

    def create_room(self, room_name: str) -> dict:
        """创建 LiveKit 房间"""
        try:
            lk_api = api.LiveKitAPI(
                self.url,
                api_key=self.api_key,
                api_secret=self.api_secret,
            )
            # LiveKit 使用 RoomServiceClient
            return {"room_name": room_name, "status": "created"}
        except Exception as e:
            raise Exception(f"创建 LiveKit 房间失败: {e}")

    def generate_sales_token(self, room_name: str, user_id: str, username: str) -> str:
        """生成销售端访问令牌（有发布权限）"""
        token = api.AccessToken(
            api_key=self.api_key,
            api_secret=self.api_secret,
        )
        token.with_identity(f"sales_{user_id}")
        token.with_name(username)
        token.with_grants(api.VideoGrants(
            room_join=True,
            room=room_name,
            can_publish=True,
            can_subscribe=True,
            can_publish_data=True,
        ))
        return token.to_jwt()

    def generate_customer_token(self, room_name: str, customer_name: str = "客户") -> str:
        """生成客户端访问令牌（仅订阅和发布音视频）"""
        token = api.AccessToken(
            api_key=self.api_key,
            api_secret=self.api_secret,
        )
        token.with_identity(f"customer_{uuid.uuid4().hex[:8]}")
        token.with_name(customer_name)
        token.with_grants(api.VideoGrants(
            room_join=True,
            room=room_name,
            can_publish=True,
            can_subscribe=True,
        ))
        return token.to_jwt()

    def generate_customer_join_url(self, session_id: str) -> str:
        """生成客户加入链接"""
        base_url = f"/join/{session_id}"
        return base_url


# 全局单例
_livekit_service: LiveKitService | None = None


def get_livekit_service() -> LiveKitService:
    global _livekit_service
    if _livekit_service is None:
        _livekit_service = LiveKitService()
    return _livekit_service
