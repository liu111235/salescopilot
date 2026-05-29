"use client";

import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import type { Customer, CustomerProfile as Profile } from "@/types";

interface Props {
  customer: Customer;
  profile: Profile | null;
}

const probColor = (p?: string) => {
  if (p === "high") return "#10b981";
  if (p === "low") return "#ef4444";
  return "#f0a500";
};

export function CustomerProfileView({ customer, profile }: Props) {
  return (
    <div className="space-y-4">
      <Card title="客户信息">
        <div className="space-y-3">
          {[
            { label: "姓名", value: customer.name },
            { label: "电话", value: customer.phone },
          ].map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between"
            >
              <span className="text-xs text-white/22 font-medium">{row.label}</span>
              <span className="text-sm text-white/55 font-medium">
                {row.value}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between">
            <span className="text-xs text-white/22 font-medium">来源</span>
            <Badge variant="info">{customer.source}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-white/22 font-medium">状态</span>
            <Badge
              variant={
                customer.status === "purchased"
                  ? "success"
                  : customer.status === "lost"
                    ? "danger"
                    : "amber"
              }
            >
              {customer.status === "purchased"
                ? "已成交"
                : customer.status === "lost"
                  ? "已流失"
                  : customer.status}
            </Badge>
          </div>
          {customer.intent_vehicle && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/22 font-medium">意向车型</span>
              <span className="text-sm text-white/55 font-medium">
                {customer.intent_vehicle}
              </span>
            </div>
          )}
        </div>
      </Card>

      {profile && (
        <Card title="AI 客户画像">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {profile.decision_stage && (
                <Badge variant="info">{profile.decision_stage}</Badge>
              )}
              {profile.core_need && (
                <Badge variant="success">{profile.core_need}</Badge>
              )}
              {profile.customer_type && (
                <Badge variant="amber">{profile.customer_type}</Badge>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-white/22 font-medium">成交概率</span>
              <span
                className="text-xl font-bold tabular-nums"
                style={{
                  color: probColor(profile.purchase_probability),
                }}
              >
                {Math.round(profile.purchase_score)}分
              </span>
              <span
                className="text-xs font-bold"
                style={{
                  color: probColor(profile.purchase_probability),
                }}
              >
                {profile.purchase_probability === "high"
                  ? "高意向"
                  : profile.purchase_probability === "low"
                    ? "低意向"
                    : "中等"}
              </span>
            </div>

            {profile.interests.length > 0 && (
              <div>
                <div className="text-[10px] text-white/18 mb-1.5 uppercase tracking-widest font-semibold">
                  关注点
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.interests.map((item, i) => (
                    <Badge key={i} variant="default">
                      {item}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {profile.follow_suggestions && (
              <div>
                <div className="text-[10px] text-white/18 mb-1.5 uppercase tracking-widest font-semibold">
                  跟进建议
                </div>
                <p
                  className="text-xs leading-relaxed rounded-xl p-3"
                  style={{
                    background: "rgba(240,165,0,0.04)",
                    border: "1px solid rgba(240,165,0,0.06)",
                    color: "rgba(240,165,0,0.55)",
                  }}
                >
                  {profile.follow_suggestions}
                </p>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
