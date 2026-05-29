"use client";

import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { IntentResult } from "@/types";

const INTENT_LABELS: Record<string, string> = {
  price_inquiry: "价格咨询",
  feature_inquiry: "功能咨询",
  comparison: "竞品对比",
  objection: "提出异议",
  interest_signal: "兴趣信号",
  purchase_intent: "购买意向",
  other: "其他",
};

interface Props {
  intent: IntentResult | null;
}

export function IntentIndicator({ intent }: Props) {
  return (
    <Card title="意图识别">
      {intent && intent.intent_type !== "other" ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <Badge variant="info">
              {INTENT_LABELS[intent.intent_type] || intent.intent_type}
            </Badge>
            <span className="text-[10px] text-white/18 tabular-nums tracking-wider font-semibold">
              {Math.round(intent.confidence * 100)}%
            </span>
          </div>
          {intent.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {intent.keywords.map((kw, i) => (
                <Badge key={i} variant="default">
                  {kw}
                </Badge>
              ))}
            </div>
          )}
          <p className="text-[11px] leading-relaxed text-white/22">
            {intent.explanation_short}
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-white/10 text-center py-6">
          暂无明确意图
        </p>
      )}
    </Card>
  );
}
