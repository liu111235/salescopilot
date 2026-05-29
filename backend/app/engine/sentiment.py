import json
import re

from app.engine.llm_client import get_llm_client
from app.engine.prompts.sentiment import SENTIMENT_SYSTEM_PROMPT, SENTIMENT_USER_PROMPT


class SentimentAnalyzer:
    """六维情感分析器"""

    EMOTIONS = ["interested", "hesitant", "satisfied", "confused", "resistant", "indifferent"]

    def __init__(self):
        self.llm = get_llm_client()
        self.context_window: list[dict] = []  # 保留最近对话上下文

    def add_context(self, text: str, speaker: str):
        self.context_window.append({"text": text, "speaker": speaker})
        if len(self.context_window) > 10:
            self.context_window = self.context_window[-10:]

    def _format_context(self) -> str:
        return "\n".join(
            f"[{c['speaker']}]: {c['text']}" for c in self.context_window[:-1]
        )

    async def analyze(self, text: str, speaker: str) -> dict:
        self.add_context(text, speaker)

        # 如果说话人是销售，跳过情感分析但保留上下文
        if speaker == "sales":
            return {
                "emotion": "indifferent",
                "confidence": 0.0,
                "trend": "stable",
                "keywords": [],
                "explanation_short": "销售发言，跳过情感分析",
            }

        try:
            user_prompt = SENTIMENT_USER_PROMPT.format(
                context=self._format_context() or "（首次对话）",
                latest_text=text,
                speaker=speaker,
            )
            response = await self.llm.chat(SENTIMENT_SYSTEM_PROMPT, user_prompt, temperature=0.1)
            return self._parse_response(response)
        except Exception:
            return self._fallback_analysis(text)

    def _parse_response(self, response: str) -> dict:
        try:
            json_match = re.search(r"\{[^{}]*\}", response, re.DOTALL)
            if json_match:
                data = json.loads(json_match.group())
                return {
                    "emotion": data.get("emotion", "indifferent"),
                    "confidence": float(data.get("confidence", 0.5)),
                    "trend": data.get("trend", "stable"),
                    "keywords": data.get("keywords", []),
                    "explanation_short": data.get("explanation_short", ""),
                }
        except (json.JSONDecodeError, ValueError):
            pass
        return self._fallback_analysis("")

    def _fallback_analysis(self, text: str) -> dict:
        """LLM 不可用时的规则兜底"""
        text_lower = text.lower()
        if any(w in text_lower for w in ["不错", "喜欢", "可以", "好", "行", "什么时候"]):
            emotion, confidence = "interested", 0.6
        elif any(w in text_lower for w in ["再看看", "考虑", "不一定", "差不多"]):
            emotion, confidence = "hesitant", 0.5
        elif any(w in text_lower for w in ["太贵", "便宜点", "贵了", "怎么"]):
            emotion, confidence = "resistant", 0.5
        elif any(w in text_lower for w in ["不懂", "什么意思", "没明白"]):
            emotion, confidence = "confused", 0.5
        else:
            emotion, confidence = "indifferent", 0.3
        return {
            "emotion": emotion,
            "confidence": confidence,
            "trend": "stable",
            "keywords": [],
            "explanation_short": "基于规则匹配",
        }
