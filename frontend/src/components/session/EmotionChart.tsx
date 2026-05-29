"use client";

import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { emotionLabel } from "@/lib/utils";
import type { SentimentResult } from "@/types";

const emotionGlow: Record<string, string> = {
  interested: "rgba(16,185,129,0.35)",
  hesitant: "rgba(240,165,0,0.35)",
  satisfied: "rgba(91,141,239,0.35)",
  confused: "rgba(168,85,247,0.35)",
  resistant: "rgba(239,68,68,0.35)",
  indifferent: "rgba(255,255,255,0.1)",
};

const emotionColor: Record<string, string> = {
  interested: "#10b981",
  hesitant: "#f0a500",
  satisfied: "#5b8def",
  confused: "#a855f7",
  resistant: "#ef4444",
  indifferent: "rgba(255,255,255,0.4)",
};

interface Props {
  sentiment: SentimentResult | null;
}

export function EmotionChart({ sentiment }: Props) {
  return (
    <Card title="情感分析">
      {sentiment ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span
              className="px-3 py-1.5 rounded-full text-sm font-semibold"
              style={{
                background: `${emotionColor[sentiment.emotion] || "rgba(255,255,255,0.06)"}15`,
                color: emotionColor[sentiment.emotion] || "rgba(255,255,255,0.7)",
                border: `1px solid ${emotionColor[sentiment.emotion] || "rgba(255,255,255,0.1)"}25`,
                boxShadow: `0 0 14px -5px ${emotionGlow[sentiment.emotion] || "transparent"}`,
              }}
            >
              {emotionLabel(sentiment.emotion)}
            </span>
            <Badge
              variant={
                sentiment.trend === "rising"
                  ? "success"
                  : sentiment.trend === "falling"
                    ? "danger"
                    : "default"
              }
            >
              {sentiment.trend === "rising"
                ? "↑ 上升"
                : sentiment.trend === "falling"
                  ? "↓ 下降"
                  : "→ 平稳"}
            </Badge>
          </div>

          {/* Confidence bar */}
          <div>
            <div className="flex justify-between text-[10px] text-white/20 mb-1.5 uppercase tracking-widest font-semibold">
              <span>置信度</span>
              <span className="tabular-nums">
                {Math.round(sentiment.confidence * 100)}%
              </span>
            </div>
            <div
              className="w-full rounded-full h-1.5"
              style={{ background: "rgba(255,255,255,0.04)" }}
            >
              <div
                className="h-1.5 rounded-full transition-all duration-700 ease-out-expo"
                style={{
                  width: `${sentiment.confidence * 100}%`,
                  background:
                    "linear-gradient(90deg, rgba(240,165,0,0.2), #f0a500)",
                  boxShadow: "0 0 10px -3px rgba(240,165,0,0.35)",
                }}
              />
            </div>
          </div>

          {sentiment.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {sentiment.keywords.map((kw, i) => (
                <Badge key={i} variant="default">
                  {kw}
                </Badge>
              ))}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-white/22">
            {sentiment.explanation_short}
          </p>
        </div>
      ) : (
        <p className="text-[11px] text-white/10 text-center py-8">
          等待对话开始...
        </p>
      )}
    </Card>
  );
}
