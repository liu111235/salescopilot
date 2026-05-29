"use client";

import { Card } from "@/components/ui/Card";
import type { PurchaseScoreResult } from "@/types";

const LEVEL_META: Record<
  string,
  { label: string; color: string; glow: string }
> = {
  high: { label: "高意向", color: "#10b981", glow: "rgba(16,185,129,0.45)" },
  medium: {
    label: "中等意向",
    color: "#f0a500",
    glow: "rgba(240,165,0,0.45)",
  },
  low: { label: "低意向", color: "#ef4444", glow: "rgba(239,68,68,0.35)" },
};

interface Props {
  purchaseScore: PurchaseScoreResult | null;
  history: { timestamp: number; score: number }[];
}

export function PurchaseScore({ purchaseScore, history }: Props) {
  const level = purchaseScore?.level || "medium";
  const score = purchaseScore?.score ?? 50;
  const meta = LEVEL_META[level];

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <Card title="购买意向">
      <div className="space-y-4">
        {/* Score ring */}
        <div className="flex flex-col items-center">
          <div className="relative w-[124px] h-[124px]">
            <svg
              className="w-full h-full -rotate-90 score-ring"
              viewBox="0 0 120 120"
            >
              {/* Background ring */}
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.03)"
                strokeWidth="5"
              />
              {/* Score arc */}
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={meta.color}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                style={{
                  transition: "stroke-dashoffset 1s cubic-bezier(0.16, 1, 0.3, 1)",
                  filter: `drop-shadow(0 0 10px ${meta.glow})`,
                }}
              />
            </svg>
            {/* Center text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className="text-[32px] font-bold tabular-nums tracking-tight leading-none"
                style={{ color: meta.color }}
              >
                {Math.round(score)}
              </span>
              <span className="text-[9px] text-white/12 mt-1 font-medium">/ 100</span>
            </div>
          </div>

          {/* Level label */}
          <div
            className="text-xs font-bold mt-2 tracking-widest uppercase"
            style={{ color: meta.color }}
          >
            {meta.label}
          </div>
        </div>

        {/* Trend */}
        {purchaseScore && (
          <div className="text-center text-[10px] text-white/18 tracking-wider font-medium">
            {purchaseScore.trend === "rising"
              ? "↑ 意向上升中"
              : purchaseScore.trend === "falling"
                ? "↓ 意向下降中"
                : "→ 意向平稳"}
          </div>
        )}

        {/* Signals */}
        {purchaseScore?.positive_signals &&
          purchaseScore.positive_signals.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-emerald-400/50 uppercase tracking-widest">
                正面信号
              </div>
              {purchaseScore.positive_signals.map((s, i) => (
                <div
                  key={i}
                  className="text-[11px] leading-relaxed rounded-xl px-3 py-2"
                  style={{
                    background: "rgba(16,185,129,0.04)",
                    border: "1px solid rgba(16,185,129,0.06)",
                    color: "rgba(16,185,129,0.65)",
                  }}
                >
                  {s}
                </div>
              ))}
            </div>
          )}

        {purchaseScore?.warning_signals &&
          purchaseScore.warning_signals.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-ruby/45 uppercase tracking-widest">
                需注意
              </div>
              {purchaseScore.warning_signals.map((s, i) => (
                <div
                  key={i}
                  className="text-[11px] leading-relaxed rounded-xl px-3 py-2"
                  style={{
                    background: "rgba(239,68,68,0.04)",
                    border: "1px solid rgba(239,68,68,0.06)",
                    color: "rgba(239,68,68,0.65)",
                  }}
                >
                  {s}
                </div>
              ))}
            </div>
          )}
      </div>
    </Card>
  );
}
