import uuid

from app.engine.pipeline import AnalysisPipeline


class AnalysisService:
    """AI 分析编排服务"""

    def __init__(self):
        self.active_pipelines: dict[str, AnalysisPipeline] = {}

    def get_or_create_pipeline(self, session_id: str) -> AnalysisPipeline:
        if session_id not in self.active_pipelines:
            self.active_pipelines[session_id] = AnalysisPipeline(session_id)
        return self.active_pipelines[session_id]

    def remove_pipeline(self, session_id: str):
        self.active_pipelines.pop(session_id, None)


# 全局单例
_analysis_service: AnalysisService | None = None


def get_analysis_service() -> AnalysisService:
    global _analysis_service
    if _analysis_service is None:
        _analysis_service = AnalysisService()
    return _analysis_service
