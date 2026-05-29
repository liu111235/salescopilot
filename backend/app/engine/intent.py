import json
import re

from app.engine.llm_client import get_llm_client
from app.engine.prompts.intent import INTENT_SYSTEM_PROMPT, INTENT_USER_PROMPT


class IntentRecognizer:
    """七类意图识别器"""

    INTENTS = [
        "price_inquiry", "feature_inquiry", "comparison",
        "objection", "interest_signal", "purchase_intent", "other",
    ]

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

    async def recognize(self, text: str, speaker: str) -> dict:
        self.add_context(text, speaker)

        if speaker == "sales":
            return {
                "intent_type": "other",
                "confidence": 0.0,
                "keywords": [],
                "explanation_short": "销售发言",
            }

        try:
            user_prompt = INTENT_USER_PROMPT.format(
                context=self._format_context() or "（首次对话）",
                latest_text=text,
                speaker=speaker,
            )
            response = await self.llm.chat(INTENT_SYSTEM_PROMPT, user_prompt, temperature=0.1)
            return self._parse_response(response)
        except Exception:
            return self._fallback_recognition(text)

    def _parse_response(self, response: str) -> dict:
        try:
            json_match = re.search(r"\{[^{}]*\}", response, re.DOTALL)
            if json_match:
                data = json.loads(json_match.group())
                return {
                    "intent_type": data.get("intent_type", "other"),
                    "confidence": float(data.get("confidence", 0.5)),
                    "keywords": data.get("keywords", []),
                    "explanation_short": data.get("explanation_short", ""),
                }
        except (json.JSONDecodeError, ValueError):
            pass
        return self._fallback_recognition("")

    def _fallback_recognition(self, text: str) -> dict:
        text_lower = text.lower()
        if any(w in text_lower for w in ["多少钱", "价格", "优惠", "落地价", "分期"]):
            intent_type = "price_inquiry"
        elif any(w in text_lower for w in ["续航", "配置", "动力", "空间", "油耗", "智能"]):
            intent_type = "feature_inquiry"
        elif any(w in text_lower for w in ["比亚迪", "特斯拉", "蔚来", "理想", "小鹏", "比", "竞品"]):
            intent_type = "comparison"
        elif any(w in text_lower for w in ["太贵", "不满意", "担心", "不行"]):
            intent_type = "objection"
        elif any(w in text_lower for w in ["试驾", "什么时候", "定金", "订车"]):
            intent_type = "interest_signal"
        else:
            intent_type = "other"
        return {
            "intent_type": intent_type,
            "confidence": 0.5,
            "keywords": [],
            "explanation_short": "基于规则匹配",
        }
