"use client";

import { Card } from "@/components/ui/Card";

interface Score {
  id: string;
  session_id: string;
  sales_id: string;
  rapport_score: number;
  professionalism_score: number;
  guidance_score: number;
  objection_handling_score: number;
  overall_score: number;
  improvements: string[];
  evaluated_at: string;
}

interface Props {
  scores: Score[];
}

function scoreColor(v: number): string {
  if (v >= 8) return "#10b981";
  if (v >= 6) return "#f0a500";
  return "#ef4444";
}

export function QualityMonitor({ scores }: Props) {
  return (
    <Card title="话术质量监控">
      {scores.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr
                className="text-left text-[10px] uppercase tracking-widest font-semibold"
                style={{ color: "rgba(255,255,255,0.18)" }}
              >
                <th className="pb-3 font-semibold">会话</th>
                <th className="pb-3 font-semibold">亲和力</th>
                <th className="pb-3 font-semibold">专业度</th>
                <th className="pb-3 font-semibold">引导力</th>
                <th className="pb-3 font-semibold">异议处理</th>
                <th className="pb-3 font-semibold text-right">综合</th>
              </tr>
            </thead>
            <tbody>
              {scores.slice(0, 10).map((s) => (
                <tr
                  key={s.id}
                  className="border-b transition-colors hover:bg-white/[0.01]"
                  style={{ borderColor: "rgba(255,255,255,0.025)" }}
                >
                  <td className="py-2.5 text-xs text-white/20 font-mono tabular-nums">
                    {s.session_id.slice(0, 8)}...
                  </td>
                  <td className="py-2.5 text-xs text-white/35 tabular-nums font-medium">
                    {s.rapport_score.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-xs text-white/35 tabular-nums font-medium">
                    {s.professionalism_score.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-xs text-white/35 tabular-nums font-medium">
                    {s.guidance_score.toFixed(1)}
                  </td>
                  <td className="py-2.5 text-xs text-white/35 tabular-nums font-medium">
                    {s.objection_handling_score.toFixed(1)}
                  </td>
                  <td
                    className="py-2.5 text-xs font-bold text-right tabular-nums"
                    style={{ color: scoreColor(s.overall_score) }}
                  >
                    {s.overall_score.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-[11px] text-white/10 text-center py-10">
          暂无评估数据
        </p>
      )}
    </Card>
  );
}
