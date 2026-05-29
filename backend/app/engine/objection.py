import json
import re

from app.engine.llm_client import get_llm_client
from app.engine.prompts.objection import OBJECTION_SYSTEM_PROMPT, OBJECTION_USER_PROMPT


class ObjectionDetector:
    """异议检测器"""

    OBJECTIONS = ["price", "trust", "need", "competitor", "time", "product", "service"]

    def __init__(self):
        self.llm = get_llm_client()
        self.context_window: list[dict] = []

    def add_context(self, text: str, speaker: str):
        self.context_window.append({"text": text, "speaker": speaker})
        if len(self.context_window) > 10:
            self.context_window = self.context_window[-10:]

    def _format_context(self) -> str:
        return "\n".join(
            f"[{c['speaker']}]: {c['text']}" for c in self.context_window[:-1]
        )

    async def detect(self, text: str, speaker: str) -> dict:
        self.add_context(text, speaker)

        if speaker == "sales":
            return {"is_objection": False, "objection_type": None, "confidence": 0.0,
                    "suggested_response": None, "explanation_short": ""}

        try:
            user_prompt = OBJECTION_USER_PROMPT.format(
                context=self._format_context() or "（首次对话）",
                latest_text=text,
                speaker=speaker,
            )
            response = await self.llm.chat(OBJECTION_SYSTEM_PROMPT, user_prompt, temperature=0.1)
            return self._parse_response(response)
        except Exception:
            return self._fallback_detect(text)

    def _parse_response(self, response: str) -> dict:
        try:
            json_match = re.search(r"\{[^{}]*\}", response, re.DOTALL)
            if json_match:
                return json.loads(json_match.group())
        except (json.JSONDecodeError, ValueError):
            pass
        return {"is_objection": False, "objection_type": None, "confidence": 0.0,
                "suggested_response": None, "explanation_short": ""}

    def _fallback_detect(self, text: str) -> dict:
        objection_patterns = {
            "price": ["太贵", "贵了", "便宜", "优惠", "不值", "再低"],
            "trust": ["担心质量", "靠谱", "真的吗", "会不会", "别人说"],
            "need": ["不需要", "用不上", "没必要", "算了"],
            "competitor": ["比亚迪", "特斯拉", "蔚来", "理想", "更好", "比他"],
            "time": ["再等等", "不着急", "过段时间", "新款", "以后"],
            "product": ["续航短", "空间小", "不好看", "不够", "不满意"],
            "service": ["售后", "维修", "保养", "服务差", "不方便"],
        }

        for obj_type, patterns in objection_patterns.items():
            if any(p in text for p in patterns):
                return {
                    "is_objection": True,
                    "objection_type": obj_type,
                    "confidence": 0.5,
                    "suggested_response": None,
                    "explanation_short": f"检测到{obj_type}异议",
                }

        return {"is_objection": False, "objection_type": None, "confidence": 0.0,
                "suggested_response": None, "explanation_short": ""}
