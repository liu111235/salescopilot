class PurchaseScoreCalculator:
    """购买意向评分器 — 基于多维度信号加权计算"""

    def __init__(self):
        self.signal_history: list[dict] = []  # 正负信号积累
        self.last_score = 50.0  # 初始中性分数

    def add_signal(self, sentiment: dict, intent: dict, objection: dict):
        self.signal_history.append({
            "sentiment": sentiment,
            "intent": intent,
            "objection": objection,
        })
        if len(self.signal_history) > 50:
            self.signal_history = self.signal_history[-50:]

    def calculate(self) -> dict:
        """基于累积信号计算购买意向评分"""
        if not self.signal_history:
            return {"score": 50.0, "level": "medium", "positive_signals": [], "warning_signals": [], "trend": "stable"}

        positive_score = 0.0
        negative_score = 0.0
        positive_signals = []
        warning_signals = []

        for sig in self.signal_history:
            # 情感加分
            emotion = sig["sentiment"].get("emotion", "")
            if emotion == "interested":
                positive_score += 2.0
                positive_signals.append("客户表现出兴趣")
            elif emotion == "satisfied":
                positive_score += 1.5
                positive_signals.append("客户表示满意")
            elif emotion in ("resistant", "confused"):
                negative_score += 2.0
                warning_signals.append(f"客户情绪: {emotion}")
            elif emotion == "hesitant":
                negative_score += 1.0

            # 意图加分
            intent_type = sig["intent"].get("intent_type", "")
            if intent_type == "purchase_intent":
                positive_score += 5.0
                positive_signals.append("客户表达购买意向")
            elif intent_type == "interest_signal":
                positive_score += 3.0
                positive_signals.append("释放购买信号")
            elif intent_type == "price_inquiry":
                positive_score += 1.0  # 问价本身是中性的，但表明有一定兴趣

            # 异议减分
            if sig["objection"].get("is_objection"):
                obj_type = sig["objection"].get("objection_type", "")
                if obj_type == "price":
                    negative_score += 1.5
                elif obj_type == "competitor":
                    negative_score += 2.0
                    warning_signals.append("客户提及竞品")
                elif obj_type == "time":
                    negative_score += 1.0
                    warning_signals.append("客户不急于购买")
                else:
                    negative_score += 1.0

        # 衰减旧信号（最近信号权重更高）
        total_signals = len(self.signal_history)
        recent_ratio = min(len(self.signal_history[-5:]) / 5, 1.0)  # 最近5个信号占比

        base_score = 50.0
        adjusted_score = base_score + (positive_score - negative_score) * (1.0 + recent_ratio * 0.5)
        adjusted_score = max(0.0, min(100.0, adjusted_score))

        # 趋势计算
        if len(self.signal_history) >= 4:
            recent_avg = sum(
                1 if s["sentiment"].get("emotion") in ("interested", "satisfied") else
                -1 if s["sentiment"].get("emotion") in ("resistant", "confused") else 0
                for s in self.signal_history[-4:]
            ) / 4
            trend = "rising" if recent_avg > 0.2 else "falling" if recent_avg < -0.2 else "stable"
        else:
            trend = "stable"

        level = "high" if adjusted_score >= 70 else "low" if adjusted_score < 40 else "medium"

        # 平滑过渡
        self.last_score = self.last_score * 0.7 + adjusted_score * 0.3

        return {
            "score": round(self.last_score, 1),
            "level": level,
            "positive_signals": list(set(positive_signals))[-5:],
            "warning_signals": list(set(warning_signals))[-5:],
            "trend": trend,
        }
