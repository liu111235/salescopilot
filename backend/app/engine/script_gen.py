import json
import re

from app.engine.llm_client import get_llm_client
from app.engine.prompts.script import SCRIPT_SYSTEM_PROMPT, SCRIPT_USER_PROMPT


class ScriptGenerator:
    """话术推荐生成器"""

    def __init__(self):
        self.llm = get_llm_client()
        self.context_window: list[dict] = []

    def add_context(self, text: str, speaker: str):
        self.context_window.append({"text": text, "speaker": speaker})
        if len(self.context_window) > 20:
            self.context_window = self.context_window[-20:]

    def _format_context(self) -> str:
        return "\n".join(
            f"[{c['speaker']}]: {c['text']}" for c in self.context_window
        )

    async def generate(
        self,
        text: str,
        emotion_info: dict,
        intent_info: dict,
        objection_info: dict,
        knowledge_context: list[dict],
        stage_info: dict,
    ) -> list[dict]:
        self.add_context(text, "customer")

        user_prompt = SCRIPT_USER_PROMPT.format(
            context=self._format_context() or "（对话开始）",
            latest_text=text,
            emotion_info=json.dumps(emotion_info, ensure_ascii=False),
            intent_info=json.dumps(intent_info, ensure_ascii=False),
            objection_info=json.dumps(objection_info, ensure_ascii=False),
            knowledge_context=json.dumps(knowledge_context, ensure_ascii=False, indent=2),
            stage_info=json.dumps(stage_info, ensure_ascii=False),
        )

        try:
            response = await self.llm.chat(SCRIPT_SYSTEM_PROMPT, user_prompt, temperature=0.5, max_tokens=800)
            return self._parse_response(response)
        except Exception:
            return self._fallback_script(objection_info, knowledge_context)

    def _parse_response(self, response: str) -> list[dict]:
        try:
            json_match = re.search(r"\[[\s\S]*\]", response, re.DOTALL)
            if json_match:
                data = json.loads(json_match.group())
                return data
        except (json.JSONDecodeError, ValueError):
            pass
        return self._fallback_script({}, [])

    def _fallback_script(self, objection_info: dict, knowledge: list[dict]) -> list[dict]:
        scripts = []

        # 基于异议的兜底话术
        if objection_info.get("is_objection"):
            obj_type = objection_info.get("objection_type", "")
            templates = {
                "price": {
                    "title": "价格异议应对话术",
                    "content": "我理解您对价格的关注。这款车的性价比在同级别中非常突出，我们可以帮您算一下综合用车成本，包括油费/电费节省和保养成本，您会发现长期来看其实很划算。",
                    "category": "objection_handling",
                },
                "trust": {
                    "title": "信任建立话术",
                    "content": "您的担心很正常，买车确实是个大决定。我们这款车在XX平台的用户满意度评分是4.8分，而且我们提供X年X万公里的质保，您可以放心。要不我先带您看看实车？",
                    "category": "objection_handling",
                },
                "competitor": {
                    "title": "竞品对比话术",
                    "content": "您提到的XX确实也是不错的车，各有各的优势。我们这款车在XX方面有独特优势，关键是看您的实际用车需求——比如您平时主要是在市区通勤还是经常跑长途？",
                    "category": "objection_handling",
                },
            }
            if obj_type in templates:
                scripts.append({**templates[obj_type], "relevance_score": 0.7, "stage": "any", "based_on": f"检测到{obj_type}异议"})

        # 知识库话术
        if knowledge:
            for k in knowledge[:1]:
                scripts.append({
                    "category": "feature_intro",
                    "title": f"关于{k.get('title', '车辆知识')}",
                    "content": k.get("content", ""),
                    "relevance_score": k.get("relevance_score", 0.5),
                    "stage": "any",
                    "based_on": "知识库检索",
                })

        if not scripts:
            scripts.append({
                "category": "feature_intro",
                "title": "引导话术",
                "content": "您目前最关心的方面是什么？是续航、性能还是空间？跟我说说，我可以给您重点介绍一下。",
                "relevance_score": 0.5,
                "stage": "opening",
                "based_on": "通用引导",
            })

        return scripts
