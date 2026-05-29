"use client";

import { Card, StatCard } from "@/components/ui/Card";

interface Props {
  data: {
    team_size: number;
    total_customers: number;
    total_sessions: number;
    active_today: number;
    completed_sessions: number;
    avg_conversion_rate: number;
    avg_quality_score: number;
    total_evaluations: number;
  } | null;
}

export function TeamOverview({ data }: Props) {
  if (!data)
    return (
      <p className="text-white/12 text-center py-8 text-sm">加载中...</p>
    );

  return (
    <Card title="团队概览">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="团队规模" value={`${data.team_size}人`} color="steel" />
        <StatCard label="客户总数" value={data.total_customers} color="emerald" />
        <StatCard label="总会话数" value={data.total_sessions} color="amber" />
        <StatCard label="今日活跃" value={data.active_today} color="steel" />
        <StatCard
          label="完成会话"
          value={data.completed_sessions}
          trend={`转化率 ${data.avg_conversion_rate}%`}
          color="emerald"
        />
        <StatCard
          label="话术质量分"
          value={data.avg_quality_score}
          trend={`${data.total_evaluations}次评估`}
          color="amber"
        />
      </div>
    </Card>
  );
}
