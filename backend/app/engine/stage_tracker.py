class StageTracker:
    """销售流程阶段追踪器 — 7 阶段销售漏斗"""

    STAGES = [
        {"id": "opening", "name": "开场暖场", "order": 1},
        {"id": "exterior", "name": "外观展示", "order": 2},
        {"id": "interior", "name": "内饰空间", "order": 3},
        {"id": "performance", "name": "动力性能", "order": 4},
        {"id": "tech", "name": "智能科技", "order": 5},
        {"id": "test_drive", "name": "试驾邀约", "order": 6},
        {"id": "negotiation", "name": "价格谈判", "order": 7},
    ]

    # 每个阶段的典型关键词
    STAGE_KEYWORDS = {
        "opening": ["你好", "欢迎", "之前", "了解过", "怎么知道"],
        "exterior": ["外观", "颜色", "车灯", "轮毂", "车身", "造型", "设计"],
        "interior": ["内饰", "空间", "座椅", "天窗", "屏幕", "仪表", "质感"],
        "performance": ["加速", "续航", "油耗", "动力", "驾驶", "操控", "百公里"],
        "tech": ["智能", "辅助驾驶", "自动", "OTA", "系统", "芯片", "算力", "雷达"],
        "test_drive": ["试驾", "体验", "感受", "到店", "实际开", "预约"],
        "negotiation": ["价格", "优惠", "落地", "贷款", "分期", "置换", "保险"],
    }

    def __init__(self):
        self.current_stage = "opening"
        self.stage_coverage: dict[str, float] = {s["id"]: 0.0 for s in self.STAGES}
        self.keywords_covered: dict[str, set] = {s["id"]: set() for s in self.STAGES}

    def update(self, text: str) -> dict:
        """根据对话文本更新阶段状态"""
        text_lower = text.lower()

        # 检测每阶段的关键词覆盖
        for stage_id, keywords in self.STAGE_KEYWORDS.items():
            for kw in keywords:
                if kw in text_lower:
                    self.keywords_covered[stage_id].add(kw)

            total_kw = len(keywords)
            covered_kw = len(self.keywords_covered[stage_id])
            self.stage_coverage[stage_id] = min(covered_kw / max(total_kw, 1), 1.0)

        # 判断当前最可能的阶段
        best_stage = self.current_stage
        for stage in self.STAGES:
            if self.stage_coverage[stage["id"]] > 0.15:
                if stage["order"] >= self._stage_order(self.current_stage):
                    best_stage = stage["id"]

        prev_stage = self.current_stage
        self.current_stage = best_stage

        # 是否应该推进到下一阶段
        current_coverage = self.stage_coverage.get(self.current_stage, 0.0)
        should_advance = current_coverage >= 0.6

        next_stage = None
        if should_advance:
            current_order = self._stage_order(self.current_stage)
            for stage in self.STAGES:
                if stage["order"] == current_order + 1:
                    next_stage = stage["id"]
                    break

        return {
            "current_stage": self.current_stage,
            "stage_name": self._stage_name(self.current_stage),
            "completion": round(self.stage_coverage.get(self.current_stage, 0.0), 2),
            "should_advance": should_advance,
            "next_stage": next_stage,
            "hint": self._advance_hint(self.current_stage, next_stage) if should_advance else None,
        }

    def _stage_order(self, stage_id: str) -> int:
        for s in self.STAGES:
            if s["id"] == stage_id:
                return s["order"]
        return 1

    def _stage_name(self, stage_id: str) -> str:
        for s in self.STAGES:
            if s["id"] == stage_id:
                return s["name"]
        return stage_id

    def _advance_hint(self, current: str, next_stage: str | None) -> str | None:
        hints = {
            ("opening", "exterior"): "建议引导客户观看车辆外观",
            ("exterior", "interior"): "建议展示内饰和空间亮点",
            ("interior", "performance"): "建议介绍动力性能和续航",
            ("performance", "tech"): "建议介绍智能驾驶和车机系统",
            ("tech", "test_drive"): "建议邀约客户到店试驾",
            ("test_drive", "negotiation"): "客户试驾后可以开始谈价格和方案",
        }
        return hints.get((current, next_stage))
