"use client";

import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { ScriptRecommendation } from "@/types";

const categoryMeta: Record<string, { label: string; variant: "amber" | "info" | "success" | "warning" }> = {
  feature_intro: { label: "卖点介绍", variant: "amber" },
  objection_handling: { label: "异议处理", variant: "warning" },
  closing: { label: "促单话术", variant: "success" },
  follow_up: { label: "跟进话术", variant: "info" },
};

interface Props {
  scripts: ScriptRecommendation[];
  className?: string;
}

export function ScriptRecommend({ scripts, className }: Props) {
  return (
    <Card title="推荐话术" className={cn("flex flex-col", className)} contentClassName="flex-1 min-h-0 overflow-y-auto">
      {scripts.length > 0 ? (
        <div className="space-y-2.5">
          {scripts.map((script, i) => {
            const meta = categoryMeta[script.category] || {
              label: script.category,
              variant: "default" as const,
            };
            return (
              <div
                key={i}
                className="rounded-xl p-3.5 animate-scale-in transition-colors hover:bg-white/[0.015]"
                style={{
                  background:
                    "linear-gradient(135deg, rgba(240,165,0,0.03), transparent)",
                  border: "1px solid rgba(240,165,0,0.05)",
                  animationDelay: `${i * 80}ms`,
                }}
              >
                <div className="flex items-center gap-2 mb-2.5">
                  <Badge variant={meta.variant}>{meta.label}</Badge>
                  <span className="text-xs font-semibold text-white/45">
                    {script.title}
                  </span>
                </div>
                <p className="text-[13px] text-white/60 leading-relaxed">
                  {script.content}
                </p>
                {script.based_on && (
                  <p className="text-[10px] text-white/12 mt-2">
                    依据：{script.based_on}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] text-white/10 text-center py-10 leading-relaxed">
          话术推荐
          <br />
          在对话中实时更新
        </p>
      )}
    </Card>
  );
}
