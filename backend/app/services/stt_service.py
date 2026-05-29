import asyncio
from app.config import get_settings

settings = get_settings()


class STTService:
    """阿里云实时语音识别服务封装"""

    def __init__(self):
        self.access_key_id = settings.alibaba_stt_access_key_id
        self.access_key_secret = settings.alibaba_stt_access_key_secret
        self.app_key = settings.alibaba_stt_app_key

    async def transcribe_stream(self, audio_stream) -> asyncio.StreamReader | None:
        """
        流式语音转写。
        生产环境中集成阿里云 NLS SDK 实时识别。
        当前为接口预留，实际使用时替换为真实 SDK 调用。
        """
        # TODO: 集成阿里云 NLS Python SDK
        # from nls import SpeechRecognizer
        # recognizer = SpeechRecognizer(...)
        # async for result in recognizer.recognize_stream(audio_stream):
        #     yield result
        return None

    async def transcribe_chunk(self, audio_chunk: bytes, sample_rate: int = 16000) -> str:
        """转写单个音频片段（非实时模式）"""
        # 生产环境使用阿里云一句话识别 API
        # 开发阶段返回空字符串
        return ""


class MockSTTService:
    """开发阶段模拟 STT 服务"""

    async def mock_transcribe(self, audio_chunk: bytes) -> str:
        """返回模拟转写结果，用于开发测试"""
        await asyncio.sleep(0.1)  # 模拟网络延迟
        return "[模拟转写] 客户询问了关于车辆的信息"


# 全局单例
_stt_service: STTService | None = None


def get_stt_service() -> STTService:
    global _stt_service
    if _stt_service is None:
        _stt_service = STTService()
    return _stt_service
