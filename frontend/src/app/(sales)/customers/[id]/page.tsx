"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/utils";
import {
  ArrowLeft, Phone, User, Clock, Tag,
  MessageSquare, Download, Loader2, Video, Eye,
  FileText, ChevronRight, Target, AlertCircle, CheckCircle2,
} from "lucide-react";

const statusVariant: Record<string, "success" | "danger" | "amber" | "default" | "info"> = {
  purchased: "success", lost: "danger", negotiating: "amber",
  interested: "info", test_drive: "info", new: "default",
};
const statusLabel: Record<string, string> = {
  purchased: "已成交", lost: "已流失", negotiating: "谈判中",
  interested: "有兴趣", test_drive: "已试驾", new: "新客户",
  active: "通话中", completed: "已完成", created: "未开始",
};

interface CustomerInfo {
  id: string; name: string; phone: string; source: string; status: string;
  intent_vehicle: string; budget_range: string; purchase_timeframe: string;
  decision_stage: string; customer_type: string; tags: string[]; notes: string;
  created_at: string;
}
interface SessionInfo {
  id: string; status: string; session_type: string; duration_seconds: number;
  started_at: string; ended_at: string; created_at: string;
  report_json: Record<string, unknown> | null; report_generated_at: string | null;
  recording_path: string | null;
}

function getStr(obj: Record<string, unknown> | undefined, key: string): string {
  const v = obj?.[key];
  return typeof v === "string" ? v : "";
}
function getArr(obj: Record<string, unknown> | undefined, key: string): string[] {
  const v = obj?.[key];
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}
function getNum(obj: Record<string, unknown> | undefined, key: string): number {
  const v = obj?.[key];
  return typeof v === "number" ? v : 0;
}

export default function CustomerDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [customer, setCustomer] = useState<CustomerInfo | null>(null);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSession, setExpandedSession] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !id) return;
    (async () => {
      try {
        const [cust, sess] = await Promise.all([
          api.get<CustomerInfo>(`/api/customers/${id}`),
          api.get<SessionInfo[]>(`/api/sessions?customer_id=${id}&limit=20`),
        ]);
        setCustomer(cust);
        setSessions(Array.isArray(sess) ? sess : (sess as unknown as {sessions: SessionInfo[]}).sessions || []);
      } catch { /* ignore */ }
      setLoading(false);
    })();
  }, [isAuthenticated, id]);

  const handleDownload = async (sessionId: string) => {
    setDownloading(sessionId);
    try { await api.downloadRecording(sessionId); }
    catch { alert("下载失败"); }
    finally { setDownloading(null); }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0b1120" }}>
        <Loader2 size={32} className="text-amber-400 animate-spin" />
      </div>
    );
  }
  if (!customer) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0b1120" }}>
        <p className="text-white/30">客户不存在</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "#0b1120", color: "#e2e8f0" }}>
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <button onClick={() => router.back()} className="flex items-center gap-1.5 text-xs text-white/25 hover:text-white/50 transition-colors">
          <ArrowLeft size={14} /> 返回客户列表
        </button>

        {/* Customer header */}
        <div className="rounded-2xl p-5 border border-white/[0.06]" style={{ background: "rgba(255,255,255,0.015)" }}>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-lg font-bold">{customer.name}</h1>
                <Badge variant={statusVariant[customer.status] || "default"}>{statusLabel[customer.status] || customer.status}</Badge>
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-white/30">
                <span className="flex items-center gap-1"><Phone size={11} />{customer.phone}</span>
                <span className="flex items-center gap-1"><User size={11} />{customer.source}</span>
                {customer.intent_vehicle && <span className="flex items-center gap-1"><Tag size={11} />{customer.intent_vehicle}</span>}
                {customer.budget_range && <span className="flex items-center gap-1"><Target size={11} />{customer.budget_range}</span>}
              </div>
            </div>
            <Button size="sm" onClick={() => router.push(`/session?customer_id=${customer.id}`)}>
              <Video size={13} />新建会话
            </Button>
          </div>

          {(customer.decision_stage || customer.customer_type || customer.notes) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 pt-4 border-t border-white/[0.04]">
              {customer.decision_stage && (
                <div className="px-3 py-2 rounded-lg bg-white/[0.01] border border-white/[0.03]">
                  <p className="text-[10px] text-white/20">决策阶段</p>
                  <p className="text-xs text-white/50 mt-0.5">{customer.decision_stage}</p>
                </div>
              )}
              {customer.customer_type && (
                <div className="px-3 py-2 rounded-lg bg-white/[0.01] border border-white/[0.03]">
                  <p className="text-[10px] text-white/20">客户类型</p>
                  <p className="text-xs text-white/50 mt-0.5">{customer.customer_type}</p>
                </div>
              )}
              {customer.purchase_timeframe && (
                <div className="px-3 py-2 rounded-lg bg-white/[0.01] border border-white/[0.03]">
                  <p className="text-[10px] text-white/20">购车时间</p>
                  <p className="text-xs text-white/50 mt-0.5">{customer.purchase_timeframe}</p>
                </div>
              )}
              {customer.tags && customer.tags.length > 0 && (
                <div className="px-3 py-2 rounded-lg bg-white/[0.01] border border-white/[0.03]">
                  <p className="text-[10px] text-white/20">标签</p>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {customer.tags.slice(0, 3).map((t, i) => (
                      <span key={i} className="text-[10px] text-amber-400/60">{t}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          {customer.notes && <p className="mt-3 text-xs text-white/25 italic">备注: {customer.notes}</p>}
        </div>

        {/* Sessions */}
        <div>
          <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-3">
            历史会话 ({sessions.filter(s => s.status === "completed").length})
          </h2>
          {sessions.length === 0 ? (
            <div className="rounded-xl p-8 text-center border border-white/[0.04]" style={{ background: "rgba(255,255,255,0.01)" }}>
              <MessageSquare size={24} className="text-white/8 mx-auto mb-2" />
              <p className="text-xs text-white/15">暂无会话记录</p>
            </div>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => {
                const isExpanded = expandedSession === s.id;
                const r = s.report_json;
                const durMin = Math.floor((s.duration_seconds || 0) / 60);
                const durSec = (s.duration_seconds || 0) % 60;
                const cp = r?.customer_profile as Record<string, unknown> | undefined;
                const pl = r?.purchase_likelihood as Record<string, unknown> | undefined;
                const objs = r?.objections_handled as Array<Record<string, unknown>> | undefined;

                return (
                  <div key={s.id} className="rounded-xl border border-white/[0.05]" style={{ background: "rgba(255,255,255,0.01)" }}>
                    <button
                      onClick={() => setExpandedSession(isExpanded ? null : s.id)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-white/[0.01] transition-colors rounded-xl"
                    >
                      <div className={`w-2 h-2 rounded-full shrink-0 ${s.status === "completed" ? "bg-emerald-400" : s.status === "active" ? "bg-amber-400" : "bg-white/20"}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-white/55">
                            {s.session_type === "video" ? "视频通话" : "语音通话"}
                          </span>
                          <Badge variant={statusVariant[s.status] || "default"}>{statusLabel[s.status] || s.status}</Badge>
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 text-[10px] text-white/20">
                          <span className="flex items-center gap-1"><Clock size={10} />{durMin}:{String(durSec).padStart(2, "0")}</span>
                          {s.started_at && <span>{formatDateTime(s.started_at)}</span>}
                          {r && <span className="flex items-center gap-1"><FileText size={10} />有报告</span>}
                        </div>
                      </div>
                      <ChevronRight size={14} className={`text-white/15 transition-transform ${isExpanded ? "rotate-90" : ""}`} />
                    </button>

                    {isExpanded && s.status === "completed" && r && (
                      <div className="px-4 pb-4 border-t border-white/[0.03]">
                        <div className="space-y-3 pt-3">
                          {cp && (
                            <Card title="客户画像">
                              {getStr(cp, "purchase_probability") && (
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="text-[10px] text-white/20">购买概率:</span>
                                  <span className="text-xs font-bold text-white/60">{getStr(cp, "purchase_probability")}</span>
                                </div>
                              )}
                              {getArr(cp, "interests").length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {getArr(cp, "interests").map((item, i) => (
                                    <span key={i} className="px-2 py-0.5 rounded text-[10px] bg-blue-500/[0.06] text-blue-400/70 border border-blue-500/10">{item}</span>
                                  ))}
                                </div>
                              )}
                              {getArr(cp, "concerns").length > 0 && (
                                <div className="mt-2">
                                  <p className="text-[10px] text-white/20 mb-1">顾虑点</p>
                                  <div className="flex flex-wrap gap-1">
                                    {getArr(cp, "concerns").map((item, i) => (
                                      <span key={i} className="px-2 py-0.5 rounded text-[10px] bg-amber-500/[0.06] text-amber-400/70 border border-amber-500/10">{item}</span>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {getStr(cp, "follow_suggestions") && (
                                <div className="mt-2 px-3 py-2 rounded-lg bg-amber-500/[0.03] border border-amber-500/10">
                                  <p className="text-[10px] text-amber-400/50 mb-0.5">跟进建议</p>
                                  <p className="text-xs text-white/50 leading-relaxed">{getStr(cp, "follow_suggestions")}</p>
                                </div>
                              )}
                            </Card>
                          )}

                          {getStr(r as Record<string,unknown>, "overall_assessment") && (
                            <Card title="总体评估">
                              <p className="text-xs text-white/50 leading-relaxed">{getStr(r as Record<string,unknown>, "overall_assessment")}</p>
                            </Card>
                          )}

                          {pl && (
                            <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/[0.01] border border-white/[0.04]">
                              <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center ${
                                getStr(pl, "level") === "high" ? "border-emerald-400" : getStr(pl, "level") === "medium" ? "border-amber-400" : "border-rose-400"
                              }`}>
                                <span className="text-sm font-bold text-white/70">{getNum(pl, "score")}</span>
                              </div>
                              <div>
                                <p className="text-xs text-white/50">购买意向评分</p>
                                <p className="text-[10px] text-white/20">{getStr(pl, "reason")}</p>
                              </div>
                            </div>
                          )}

                          {objs && objs.length > 0 && (
                            <Card title="异议处理">
                              <div className="space-y-1.5">
                                {objs.map((obj, i) => (
                                  <div key={i} className="flex items-start gap-2 text-xs">
                                    {obj.handled ? <CheckCircle2 size={14} className="text-emerald-400 mt-0.5 shrink-0" /> : <AlertCircle size={14} className="text-amber-400 mt-0.5 shrink-0" />}
                                    <div>
                                      <span className="text-white/50">{getStr(obj, "objection")}</span>
                                      <span className="text-white/15 ml-1">- {getStr(obj, "response_quality")}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </Card>
                          )}

                          {getStr(r as Record<string,unknown>, "follow_up_recommendations") && (
                            <Card title="跟进建议">
                              <p className="text-xs text-white/50 leading-relaxed">{getStr(r as Record<string,unknown>, "follow_up_recommendations")}</p>
                            </Card>
                          )}

                          <div className="flex gap-2 pt-1">
                            <Button size="sm" variant="ghost" onClick={() => router.push(`/session?id=${s.id}`)}>
                              <Eye size={13} />查看完整报告
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => handleDownload(s.id)} disabled={downloading === s.id}>
                              {downloading === s.id ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                              {downloading === s.id ? "下载中..." : "下载录音"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                    {isExpanded && s.status !== "completed" && (
                      <div className="px-4 pb-4 text-center">
                        <p className="text-xs text-white/15">会话未完成，报告不可用</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
