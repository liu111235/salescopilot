"use client";

import { useEffect, useState, useRef } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Phone,
  Clock,
  MessageSquare,
  BarChart3,
  AlertCircle,
  CheckCircle2,
  Target,
} from "lucide-react";

interface TranscriptLine {
  speaker: "sales" | "customer";
  text: string;
  time: string;
}

interface PostCallSummaryProps {
  sessionId: string;
  transcripts: TranscriptLine[];
  durationSeconds: number;
  recordingPath: string | null;
  onNewSession: () => void;
}

interface CustomerProfile {
  decision_stage?: string;
  core_need?: string;
  customer_type?: string;
  purchase_probability?: string;
  purchase_score?: number;
  score_reason?: Record<string, unknown>;
  interests?: string[];
  concerns?: string[];
  objections?: string[];
  follow_suggestions?: string;
}

interface ReportContent {
  customer_profile?: CustomerProfile;
  overall_assessment?: string;
  sentiment_summary?: string;
  key_intents?: string[];
  objections_handled?: Array<{
    objection: string;
    handled: boolean;
    response_quality: string;
  }>;
  purchase_likelihood?: {
    score: number;
    level: string;
    reason: string;
  };
  conversation_highlights?: string[];
  areas_for_improvement?: string[];
  follow_up_recommendations?: string;
}

interface ReportData {
  report: ReportContent | null;
  generated_at: string | null;
  transcript_segment_count: number;
  analysis_event_count: number;
}

export default function PostCallSummary({
  sessionId,
  transcripts,
  durationSeconds,
  recordingPath,
  onNewSession,
}: PostCallSummaryProps) {
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pollCount, setPollCount] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [hasRecording, setHasRecording] = useState(!!recordingPath);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const MAX_POLLS = 30; // 30 * 5s = 2.5 minutes

  useEffect(() => {
    const fetchReport = async () => {
      try {
        const data = await api.getReport(sessionId);
        if (data.report) {
          setReport(data);
          setLoading(false);
          if (pollRef.current) {
            clearInterval(pollRef.current);
            pollRef.current = null;
          }
        } else {
          setPollCount((c) => {
            if (c + 1 >= MAX_POLLS) {
              setLoading(false);
              if (pollRef.current) {
                clearInterval(pollRef.current);
                pollRef.current = null;
              }
            }
            return c + 1;
          });
        }
      } catch {
        // keep polling
      }
    };

    // Also poll for recording availability (may be saved async after call ends)
    const checkRecording = async () => {
      if (hasRecording) return;
      try {
        const s = await api.get<{ recording_path: string | null }>(
          `/api/sessions/${sessionId}`
        );
        if (s.recording_path) {
          setHasRecording(true);
        }
      } catch {
        // ignore
      }
    };

    fetchReport();
    checkRecording();
    pollRef.current = setInterval(() => {
      fetchReport();
      checkRecording();
    }, 5000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [sessionId, hasRecording]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await api.downloadRecording(sessionId);
    } catch {
      alert("录音下载失败，请稍后重试");
    } finally {
      setDownloading(false);
    }
  };

  const durationMin = Math.floor(durationSeconds / 60);
  const durationSec = durationSeconds % 60;

  const r = report?.report;

  return (
    <div className="min-h-[calc(100vh-86px)] bg-[#0d1117] flex flex-col">
      {/* Header */}
      <div className="flex-shrink-0 px-4 py-6 border-b border-white/[0.06]">
        <div className="flex items-center justify-between max-w-4xl mx-auto">
          <div>
            <h1 className="text-xl font-bold text-[#f0e6d3] tracking-tight">
              通话已结束
            </h1>
            <p className="text-white/30 text-sm mt-1">
              录音与分析报告已自动生成
            </p>
          </div>
          <Button onClick={onNewSession}>
            <Phone size={16} />
            开始新会话
          </Button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div
              className="rounded-xl p-4 border border-white/[0.06]"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <Clock size={18} className="text-amber-400/60 mb-2" />
              <p className="text-2xl font-semibold text-white/80">
                {durationMin}:{String(durationSec).padStart(2, "0")}
              </p>
              <p className="text-xs text-white/25 mt-1">通话时长</p>
            </div>
            <div
              className="rounded-xl p-4 border border-white/[0.06]"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <MessageSquare size={18} className="text-blue-400/60 mb-2" />
              <p className="text-2xl font-semibold text-white/80">
                {transcripts.length}
              </p>
              <p className="text-xs text-white/25 mt-1">转写条数</p>
            </div>
            <div
              className="rounded-xl p-4 border border-white/[0.06]"
              style={{ background: "rgba(255,255,255,0.02)" }}
            >
              <BarChart3 size={18} className="text-emerald-400/60 mb-2" />
              <p className="text-2xl font-semibold text-white/80">
                {report?.analysis_event_count ?? "-"}
              </p>
              <p className="text-xs text-white/25 mt-1">分析事件</p>
            </div>
          </div>

          {/* Download button — only show when recording is available */}
          {hasRecording ? (
            <Button
              onClick={handleDownload}
              disabled={downloading}
              size="lg"
              className="w-full"
            >
              {downloading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Download size={18} />
              )}
              {downloading ? "下载中..." : "下载通话录音"}
            </Button>
          ) : (
            <div
              className="rounded-xl p-4 text-center border border-white/[0.04]"
              style={{ background: "rgba(255,255,255,0.01)" }}
            >
              <p className="text-xs text-white/20">录音文件暂不可用</p>
              <p className="text-[10px] text-white/10 mt-1">
                录音将在通话正常结束后自动保存
              </p>
            </div>
          )}

          {/* Report section */}
          <div>
            <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wider mb-3">
              分析报告
            </h2>

            {loading ? (
              <div
                className="rounded-xl p-8 text-center border border-white/[0.06]"
                style={{ background: "rgba(255,255,255,0.02)" }}
              >
                <Loader2
                  size={32}
                  className="text-amber-400/60 mx-auto mb-3 animate-spin"
                />
                <p className="text-white/30 text-sm">
                  正在生成分析报告...
                </p>
                <p className="text-white/15 text-xs mt-1">
                  AI 正在分析通话内容，请稍候
                </p>
              </div>
            ) : !r ? (
              <div
                className="rounded-xl p-8 text-center border border-white/[0.06]"
                style={{ background: "rgba(255,255,255,0.02)" }}
              >
                <AlertCircle size={32} className="text-amber-400/40 mx-auto mb-3" />
                <p className="text-white/30 text-sm">
                  报告生成超时
                </p>
                <p className="text-white/15 text-xs mt-1 mb-4">
                  AI 分析可能需要更长时间，请稍后刷新
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setLoading(true);
                    setPollCount(0);
                    api.getReport(sessionId).then((data) => {
                      setReport(data);
                      setLoading(false);
                    }).catch(() => setLoading(false));
                  }}
                >
                  <RefreshCw size={14} />
                  重新加载
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Customer Profile */}
                {r.customer_profile && (
                  <Card title="客户画像">
                    <div className="grid grid-cols-2 gap-2">
                      {r.customer_profile.decision_stage && (
                        <div className="px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                          <p className="text-[10px] text-white/25">决策阶段</p>
                          <p className="text-xs text-white/55">{r.customer_profile.decision_stage}</p>
                        </div>
                      )}
                      {r.customer_profile.core_need && (
                        <div className="px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                          <p className="text-[10px] text-white/25">核心需求</p>
                          <p className="text-xs text-white/55">{r.customer_profile.core_need}</p>
                        </div>
                      )}
                      {r.customer_profile.customer_type && (
                        <div className="px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                          <p className="text-[10px] text-white/25">客户类型</p>
                          <p className="text-xs text-white/55">{r.customer_profile.customer_type}</p>
                        </div>
                      )}
                      {r.customer_profile.purchase_probability && (
                        <div className="px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.04]">
                          <p className="text-[10px] text-white/25">购买概率</p>
                          <p className="text-xs text-white/55">{r.customer_profile.purchase_probability}</p>
                        </div>
                      )}
                    </div>
                    {r.customer_profile.interests && r.customer_profile.interests.length > 0 && (
                      <div className="mt-2">
                        <p className="text-[10px] text-white/20 mb-1">关注点</p>
                        <div className="flex flex-wrap gap-1">
                          {r.customer_profile.interests.map((item, i) => (
                            <span key={i} className="px-2 py-0.5 rounded text-[10px] bg-blue-500/[0.06] text-blue-400/70 border border-blue-500/10">{item}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {r.customer_profile.concerns && r.customer_profile.concerns.length > 0 && (
                      <div className="mt-2">
                        <p className="text-[10px] text-white/20 mb-1">顾虑点</p>
                        <div className="flex flex-wrap gap-1">
                          {r.customer_profile.concerns.map((item, i) => (
                            <span key={i} className="px-2 py-0.5 rounded text-[10px] bg-amber-500/[0.06] text-amber-400/70 border border-amber-500/10">{item}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {r.customer_profile.follow_suggestions && (
                      <div className="mt-2 px-3 py-2 rounded-lg bg-amber-500/[0.03] border border-amber-500/10">
                        <p className="text-[10px] text-amber-400/50 mb-0.5">跟进建议</p>
                        <p className="text-xs text-white/50 leading-relaxed">{r.customer_profile.follow_suggestions}</p>
                      </div>
                    )}
                  </Card>
                )}

                {/* Overall assessment */}
                {r.overall_assessment && (
                  <Card title="总体评估">
                    <p className="text-sm text-white/60 leading-relaxed">
                      {r.overall_assessment}
                    </p>
                  </Card>
                )}

                {/* Purchase likelihood */}
                {r.purchase_likelihood && (
                  <Card title="购买意向评估">
                    <div className="flex items-center gap-4">
                      <div
                        className="w-16 h-16 rounded-full border-4 flex items-center justify-center"
                        style={{
                          borderColor:
                            r.purchase_likelihood.level === "high"
                              ? "#34d399"
                              : r.purchase_likelihood.level === "medium"
                              ? "#f59e0b"
                              : "#ef4444",
                        }}
                      >
                        <span className="text-lg font-bold text-white/80">
                          {r.purchase_likelihood.score}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm text-white/60">
                          {r.purchase_likelihood.level === "high"
                            ? "高意向"
                            : r.purchase_likelihood.level === "medium"
                            ? "中等意向"
                            : "低意向"}
                        </p>
                        <p className="text-xs text-white/30 mt-0.5">
                          {r.purchase_likelihood.reason}
                        </p>
                      </div>
                    </div>
                  </Card>
                )}

                {/* Sentiment summary */}
                {r.sentiment_summary && (
                  <Card title="情绪分析">
                    <p className="text-sm text-white/60 leading-relaxed">
                      {r.sentiment_summary}
                    </p>
                  </Card>
                )}

                {/* Key intents */}
                {r.key_intents && r.key_intents.length > 0 && (
                  <Card title="关键意图">
                    <div className="flex flex-wrap gap-2">
                      {r.key_intents.map((intent, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg text-xs bg-white/[0.04] border border-white/[0.06] text-white/55"
                        >
                          {intent}
                        </span>
                      ))}
                    </div>
                  </Card>
                )}

                {/* Objections */}
                {r.objections_handled && r.objections_handled.length > 0 && (
                    <Card title="异议处理">
                      <div className="space-y-2">
                        {r.objections_handled.map((obj, i) => (
                          <div
                            key={i}
                            className="flex items-start gap-2 text-sm"
                          >
                            {obj.handled ? (
                              <CheckCircle2 size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
                            ) : (
                              <AlertCircle size={16} className="text-amber-400 mt-0.5 flex-shrink-0" />
                            )}
                            <div>
                              <p className="text-white/55">{obj.objection}</p>
                              <p className="text-xs text-white/25">
                                处理: {obj.response_quality}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}

                {/* Highlights */}
                {r.conversation_highlights && r.conversation_highlights.length > 0 && (
                    <Card title="通话亮点">
                      <ul className="space-y-1.5">
                        {r.conversation_highlights.map((h, i) => (
                          <li key={i} className="text-sm text-white/55 flex items-start gap-2">
                            <Target size={14} className="text-emerald-400/60 mt-0.5 flex-shrink-0" />
                            {h}
                          </li>
                        ))}
                      </ul>
                    </Card>
                  )}

                {/* Areas for improvement */}
                {r.areas_for_improvement && r.areas_for_improvement.length > 0 && (
                    <Card title="改进建议">
                      <ul className="space-y-1.5">
                        {r.areas_for_improvement.map((a, i) => (
                          <li key={i} className="text-sm text-amber-400/55 flex items-start gap-2">
                            <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
                            {a}
                          </li>
                        ))}
                      </ul>
                    </Card>
                  )}

                {/* Follow-up */}
                {r.follow_up_recommendations && (
                  <Card title="跟进建议">
                    <p className="text-sm text-white/60 leading-relaxed">
                      {r.follow_up_recommendations}
                    </p>
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
