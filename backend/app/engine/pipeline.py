import asyncio
import json
from datetime import datetime

from app.engine.sentiment import SentimentAnalyzer
from app.engine.intent import IntentRecognizer
from app.engine.objection import ObjectionDetector
from app.engine.script_gen import ScriptGenerator
from app.engine.purchase_score import PurchaseScoreCalculator
from app.engine.stage_tracker import StageTracker
from app.engine.rag import RAGRetriever


class AnalysisPipeline:
    """AI 分析主 Pipeline — 协调各个分析模块并行运行"""

    def __init__(self, session_id: str):
        self.session_id = session_id
        self.sentiment = SentimentAnalyzer()
        self.intent = IntentRecognizer()
        self.objection = ObjectionDetector()
        self.script_gen = ScriptGenerator()
        self.purchase_calc = PurchaseScoreCalculator()
        self.stage_tracker = StageTracker()
        self.rag = RAGRetriever()
        self.last_knowledge: list[dict] = []

    async def analyze(self, text: str, speaker: str) -> dict[str, dict]:
        """执行全链路分析，返回各类分析结果"""

        # 第1步：并行执行基础分析（情感、意图、异议、阶段、知识检索）
        results = await asyncio.gather(
            self.sentiment.analyze(text, speaker),
            self.intent.recognize(text, speaker),
            self.objection.detect(text, speaker),
            self._update_stage(text),
            self._retrieve_knowledge(text),
            return_exceptions=True,
        )

        sentiment_result = results[0] if not isinstance(results[0], Exception) else {}
        intent_result = results[1] if not isinstance(results[1], Exception) else {}
        objection_result = results[2] if not isinstance(results[2], Exception) else {}
        stage_result = results[3] if not isinstance(results[3], Exception) else {}
        knowledge_results = results[4] if not isinstance(results[4], Exception) else []

        if knowledge_results:
            self.last_knowledge = knowledge_results

        # 第2步：基于分析结果计算购买意向评分
        self.purchase_calc.add_signal(sentiment_result, intent_result, objection_result)
        purchase_result = self.purchase_calc.calculate()

        # 第3步：基于分析结果生成话术推荐
        script_result = await self.script_gen.generate(
            text=text,
            emotion_info=sentiment_result,
            intent_info=intent_result,
            objection_info=objection_result,
            knowledge_context=self.last_knowledge[:3],
            stage_info=stage_result,
        )

        # 第4步：保存分析事件到数据库
        await self._save_analysis_events({
            "sentiment": sentiment_result,
            "intent": intent_result,
            "objection": objection_result,
            "purchase_score": purchase_result,
            "stage": stage_result,
            "script": script_result,
        })

        # 组装返回结果
        return {
            "sentiment": {
                **sentiment_result,
                "timestamp": datetime.utcnow().timestamp(),
            },
            "intent": {
                **intent_result,
                "timestamp": datetime.utcnow().timestamp(),
            },
            "objection": {
                **objection_result,
                "timestamp": datetime.utcnow().timestamp(),
            },
            "purchase_score": {
                **purchase_result,
                "timestamp": datetime.utcnow().timestamp(),
            },
            "stage": stage_result,
            "script_recommendations": script_result,
            "knowledge": knowledge_results[:3],
        }

    async def _update_stage(self, text: str) -> dict:
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, self.stage_tracker.update, text)

    async def _retrieve_knowledge(self, text: str) -> list[dict]:
        # 检测文本中是否有汽车相关关键词
        vehicle_keywords = [
            "续航", "加速", "电池", "充电", "动力", "配置", "价格", "参数",
            "L2", "辅助驾驶", "CTC", "800V", "高压", "底盘", "悬挂", "空间",
            "百公里", "油耗", "电耗", "质保", "保养", "售后", "置换",
            "比亚迪", "特斯拉", "蔚来", "理想", "小鹏", "问界", "极氪",
        ]
        has_keyword = any(kw in text for kw in vehicle_keywords)

        if has_keyword:
            return await self.rag.retrieve(text, top_k=3)
        return []

    async def _save_analysis_events(self, results: dict):
        """将所有分析结果保存到数据库"""
        try:
            from app.models.database import async_session
            from app.models.session import AnalysisEvent
            import uuid

            async with async_session() as db:
                for event_type, event_data in results.items():
                    if event_data:
                        event = AnalysisEvent(
                            session_id=uuid.UUID(self.session_id),
                            event_type=event_type,
                            payload=event_data,
                        )
                        db.add(event)
                await db.commit()
        except Exception as e:
            print(f"保存分析事件失败: {e}")
