"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { Card, StatCard } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/utils";
import { TeamOverview } from "@/components/admin/TeamOverview";
import {
  Video,
  Users,
  ArrowRight,
  Clock,
  Activity,
  Plus,
  Zap,
} from "lucide-react";

interface DashboardData {
  recent_sessions: {
    id: string;
    status: string;
    created_at: string;
    customer_name: string;
  }[];
  active_sessions: number;
  total_customers: number;
  total_sessions: number;
  conversion_rate: number;
}

export default function DashboardPage() {
  const { user, isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [adminData, setAdminData] = useState<any>(null);
  const isAdmin = user?.role === "admin" || user?.role === "manager";

  useEffect(() => {
    if (loading) return;
    if (!isAuthenticated) {
      router.push("/");
      return;
    }

    async function load() {
      try {
        const [sessions, customers] = await Promise.all([
          api.get<DashboardData["recent_sessions"]>("/api/sessions?limit=20"),
          api.get<DashboardData["recent_sessions"]>("/api/customers?limit=100"),
        ]);
        const sessList = Array.isArray(sessions) ? sessions : [];
        const anySess = sessList as any[];
        const active = anySess.filter((s: any) => s.status === "active").length;
        const completed = anySess.filter((s: any) => s.status === "completed").length;
        const total = sessList.length;
        const rate = total > 0 ? Math.round(completed / total * 100) : 0;
        setData({
          recent_sessions: sessList.slice(0, 5),
          active_sessions: active,
          total_customers: Array.isArray(customers) ? customers.length : 0,
          total_sessions: total,
          conversion_rate: rate,
        });
      } catch {
        setData({
          recent_sessions: [],
          active_sessions: 0,
          total_customers: 0,
          total_sessions: 0,
          conversion_rate: 0,
        });
      }

      if (isAdmin) {
        try {
          const ad = await api.get("/api/admin/dashboard");
          setAdminData(ad);
        } catch {
          /* ignore */
        }
      }
    }
    load();
  }, [isAuthenticated, loading, router, isAdmin]);

  const activeSessions = data?.recent_sessions.filter(
    (s) => s.status === "active"
  ).length ?? 0;

  return (
    <div className="page-container space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1
            className="text-lg sm:text-xl font-bold tracking-tight"
            style={{ color: "#e8dccf" }}
          >
            工作台
            {isAdmin && (
              <span className="text-[10px] text-amber-500/50 font-normal ml-2 tracking-widest uppercase">
                管理视图
              </span>
            )}
          </h1>
          <p className="text-[11px] text-white/20 mt-1 flex items-center gap-1.5">
            <Activity size={11} />
            系统就绪
          </p>
        </div>
        <Button onClick={() => router.push("/session")} className="self-start sm:self-auto">
          <Video size={15} />
          发起远程看车
        </Button>
      </div>

      {/* Admin view */}
      {isAdmin && adminData && <TeamOverview data={adminData} />}

      {/* Stat gauges */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4">
        <StatCard
          label="总会话"
          value={data?.total_sessions ?? "--"}
          trend="累计会话"
          color="amber"
        />
        <StatCard
          label="进行中"
          value={activeSessions}
          trend={activeSessions > 0 ? "通话中" : "暂无"}
          color="emerald"
        />
        <StatCard
          label="客户总数"
          value={data?.total_customers ?? "--"}
          trend="全部客户"
          color="steel"
        />
        <StatCard
          label="成交率"
          value={(data?.conversion_rate ?? 0) > 0 ? `${data?.conversion_rate}%` : "--"}
          trend={(data?.conversion_rate ?? 0) > 0 ? undefined : "需要更多数据"}
          color="ruby"
        />
      </div>

      {/* Recent sessions */}
      <Card
        title="最近会话"
        action={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => router.push("/customers")}
          >
            <Plus size={12} /> 新建客户
          </Button>
        }
      >
        {data?.recent_sessions && data.recent_sessions.length > 0 ? (
          <div className="divide-y divide-white/[0.03]">
            {data.recent_sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between py-3.5 px-1 transition-colors hover:bg-white/[0.015] group rounded-lg gap-2"
              >
                <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                  {/* Status beacon */}
                  <div className="relative flex-shrink-0">
                    <span
                      className="block w-2.5 h-2.5 rounded-full"
                      style={{
                        background:
                          s.status === "active"
                            ? "#10b981"
                            : s.status === "completed"
                              ? "#5b8def"
                              : "#f0a500",
                        boxShadow:
                          s.status === "active"
                            ? "0 0 8px rgba(16,185,129,0.5)"
                            : s.status === "completed"
                              ? "0 0 6px rgba(91,141,239,0.3)"
                              : "0 0 5px rgba(240,165,0,0.3)",
                      }}
                    />
                    {s.status === "active" && (
                      <span
                        className="absolute inset-0 w-2.5 h-2.5 rounded-full animate-pulse-ring"
                        style={{
                          background: "rgba(16,185,129,0.2)",
                        }}
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-white/70 truncate block">
                      {s.customer_name || "未命名"}
                    </span>
                    <span className="text-[10px] text-white/18 hidden sm:inline-flex items-center gap-1">
                      <Clock size={10} />
                      {formatDateTime(s.created_at)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-3 ml-7 sm:ml-0">
                  <Badge
                    variant={
                      s.status === "active"
                        ? "success"
                        : s.status === "completed"
                          ? "info"
                          : "amber"
                    }
                  >
                    {s.status === "active"
                      ? "通话中"
                      : s.status === "completed"
                        ? "已完成"
                        : "待开始"}
                  </Badge>
                  {s.status !== "completed" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => router.push(`/session?id=${s.id}`)}
                    >
                      <ArrowRight size={12} />
                      <span className="hidden sm:inline ml-1">
                        {s.status === "active" ? "继续" : "开始"}
                      </span>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-10">
            <div
              className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
              style={{
                background:
                  "linear-gradient(135deg, rgba(255,255,255,0.02), transparent)",
                border: "1px solid rgba(255,255,255,0.03)",
              }}
            >
              <Users size={28} className="text-white/6" />
            </div>
            <p className="text-sm text-white/15 mb-4 font-medium">还没有会话记录</p>
            <Button size="sm" onClick={() => router.push("/session")}>
              <Video size={14} /> 开始第一个远程看车
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
