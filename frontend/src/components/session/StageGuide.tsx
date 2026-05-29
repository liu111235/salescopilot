"use client";

import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { stageLabel } from "@/lib/utils";
import type { StageProgress } from "@/types";

const ALL_STAGES = [
  "opening",
  "exterior",
  "interior",
  "performance",
  "tech",
  "test_drive",
  "negotiation",
];

interface Props {
  stage: StageProgress | null;
}

export function StageGuide({ stage }: Props) {
  const currentIdx = stage ? ALL_STAGES.indexOf(stage.current_stage) : 0;

  return (
    <Card title="流程引导">
      <div className="space-y-4">
        {/* Stage dots */}
        <div className="flex items-center gap-0.5">
          {ALL_STAGES.map((s, i) => {
            const isCompleted = i < currentIdx;
            const isCurrent = i === currentIdx;

            return (
              <div key={s} className="flex-1 flex items-center">
                <div
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0 transition-all duration-500"
                  style={
                    isCompleted
                      ? {
                          background: "#10b981",
                          boxShadow: "0 0 6px rgba(16,185,129,0.35)",
                        }
                      : isCurrent
                        ? {
                            background: "#f0a500",
                            boxShadow: "0 0 8px rgba(240,165,0,0.45)",
                          }
                        : {
                            background: "rgba(255,255,255,0.06)",
                          }
                  }
                />
                {i < ALL_STAGES.length - 1 && (
                  <div
                    className="flex-1 h-px mx-0.5 transition-colors duration-500"
                    style={{
                      background:
                        i < currentIdx
                          ? "rgba(16,185,129,0.25)"
                          : "rgba(255,255,255,0.03)",
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {stage && (
          <>
            <div className="flex items-center gap-2.5">
              <Badge variant="amber">{stageLabel(stage.current_stage)}</Badge>
              <span className="text-[10px] text-white/18 tabular-nums tracking-wider font-semibold">
                {Math.round(stage.completion * 100)}%
              </span>
            </div>

            {/* Completion bar */}
            <div
              className="w-full rounded-full h-1"
              style={{ background: "rgba(255,255,255,0.04)" }}
            >
              <div
                className="h-1 rounded-full transition-all duration-700 ease-out-expo"
                style={{
                  width: `${stage.completion * 100}%`,
                  background:
                    "linear-gradient(90deg, rgba(240,165,0,0.25), rgba(240,165,0,0.6))",
                }}
              />
            </div>

            {stage.should_advance && stage.hint && (
              <div
                className="rounded-xl p-3"
                style={{
                  background: "rgba(240,165,0,0.04)",
                  border: "1px solid rgba(240,165,0,0.08)",
                }}
              >
                <p className="text-[10px] font-bold text-amber-400/50 mb-1 uppercase tracking-widest">
                  建议推进
                </p>
                <p className="text-[11px] leading-relaxed text-amber-300/45">
                  {stage.hint}
                </p>
              </div>
            )}
          </>
        )}

        {!stage && (
          <p className="text-[11px] text-white/10 text-center py-6">
            等待对话开始...
          </p>
        )}
      </div>
    </Card>
  );
}
