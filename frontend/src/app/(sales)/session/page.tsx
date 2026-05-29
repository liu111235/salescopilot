"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useSessionWebSocket } from "@/hooks/useWebSocket";
import { useRealtimeAI } from "@/hooks/useRealtimeAI";
import { useLiveKit } from "@/hooks/useLiveKit";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { VideoPanel } from "@/components/session/VideoPanel";
import { TranscriptPanel } from "@/components/session/TranscriptPanel";
import { EmotionChart } from "@/components/session/EmotionChart";
import { IntentIndicator } from "@/components/session/IntentIndicator";
import { PurchaseScore } from "@/components/session/PurchaseScore";
import { ScriptRecommend } from "@/components/session/ScriptRecommend";
import { StageGuide } from "@/components/session/StageGuide";
import { Video, PhoneOff, Copy, Check, Link2, MessageSquare, Car, Brain } from "lucide-react";
import { Suspense } from "react";
import { useContentPush, type VehicleContent } from "@/hooks/useContentPush";
import { ContentPushPanel } from "@/components/session/ContentPushPanel";
import { useASR } from "@/hooks/useASR";
import PostCallSummary from "@/components/session/PostCallSummary";

interface TranscriptLine {
  speaker: "sales" | "customer";
  text: string;
  time: string;
}

type MobileTab = "ai" | "script" | "push";

const LEVEL_META: Record<string, { label: string; color: string; glow: string }> = {
  high: { label: "高意向", color: "#10b981", glow: "rgba(16,185,129,0.45)" },
  medium: { label: "中等意向", color: "#f0a500", glow: "rgba(240,165,0,0.45)" },
  low: { label: "低意向", color: "#ef4444", glow: "rgba(239,68,68,0.35)" },
};

function CompactScore({ purchaseScore }: { purchaseScore: import("@/types").PurchaseScoreResult | null }) {
  const level = purchaseScore?.level || "medium";
  const score = purchaseScore?.score ?? 50;
  const meta = LEVEL_META[level];
  const radius = 32;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex items-center gap-3">
      <div className="relative w-[80px] h-[80px] flex-shrink-0">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 76 76">
          <circle cx="38" cy="38" r={radius} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="4" />
          <circle
            cx="38" cy="38" r={radius} fill="none" stroke={meta.color} strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - (score / 100) * circumference}
            style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.16, 1, 0.3, 1)", filter: `drop-shadow(0 0 6px ${meta.glow})` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold tabular-nums leading-none" style={{ color: meta.color }}>{Math.round(score)}</span>
          <span className="text-[9px] text-white/20">/100</span>
        </div>
      </div>
      <div>
        <div className="text-xs font-bold tracking-widest uppercase" style={{ color: meta.color }}>{meta.label}</div>
        {purchaseScore && (
          <div className="text-[10px] text-white/25 mt-0.5 font-medium">
            {purchaseScore.trend === "rising" ? "↑ 上升" : purchaseScore.trend === "falling" ? "↓ 下降" : "→ 平稳"}
          </div>
        )}
      </div>
    </div>
  );
}

function SessionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resumedSessionId = searchParams.get("id");
  const preselectCustomerId = searchParams.get("customerId");
  const preselectCustomerName = searchParams.get("customerName");
  const preselectCustomerPhone = searchParams.get("customerPhone");
  const { isAuthenticated } = useAuth();
  const { aiState, handleAnalysisEvent, clearState } = useRealtimeAI();
  const { videoEnabled, audioEnabled, toggleVideo, toggleAudio, connectToRoom, disconnect: disconnectLiveKit, isConnected, remoteTracks, localVideoTrack } = useLiveKit();

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [customerPhone, setCustomerPhone] = useState(preselectCustomerPhone || "");
  const [customerName, setCustomerName] = useState(preselectCustomerName || "");
  const [isCallActive, setIsCallActive] = useState(false);
  const [showPostCall, setShowPostCall] = useState(false);
  const [recordingPath, setRecordingPath] = useState<string | null>(null);
  const callStartRef = useRef<number>(0);
  const [callDuration, setCallDuration] = useState(0);
  const [transcripts, setTranscripts] = useState<TranscriptLine[]>([]);
  const [joinUrl, setJoinUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [resumeError, setResumeError] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>("ai");
  const [asrStatus, setAsrStatus] = useState<{ status: string; speaker: string }>({ status: "idle", speaker: "" });

  const salesASR = useASR({
    sessionId: sessionId || "",
    speaker: "sales",
    onTranscript: useCallback((text: string, speaker: string, _lang: string) => {
      const time = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setTranscripts((prev) => [...prev, { speaker: speaker as "sales" | "customer", text, time }]);
    }, []),
    onVAD: useCallback((isSpeech: boolean) => {
      setAsrStatus({ status: isSpeech ? "detecting" : "listening", speaker: "sales" });
    }, []),
    onStatus: useCallback((status: string, speaker: string) => {
      setAsrStatus({ status, speaker });
    }, []),
  });

  // Coordinate LiveKit mute with ASR — when muted, also stop sending mic audio to ASR
  const handleToggleAudio = useCallback(async () => {
    toggleAudio();
    // audioEnabled is the CURRENT value, next state is !audioEnabled
    salesASR.setPaused(audioEnabled); // if currently on → about to mute → pause ASR
  }, [toggleAudio, audioEnabled, salesASR]);

  const { endSession, on, connected, send } = useSessionWebSocket(
    sessionId,
    "sales"
  );

  const {
    topics,
    generatedContent,
    setGeneratedContent,
    pushedContents,
    addPushedContent,
    isGenerating,
    setIsGenerating,
  } = useContentPush();

  // Resume existing session
  useEffect(() => {
    if (!resumedSessionId || !isAuthenticated) return;
    (async () => {
      try {
        const s = await api.get<{
          id: string;
          status: string;
          customer_join_url: string;
          recording_path: string | null;
        }>(`/api/sessions/${resumedSessionId}`);
        setSessionId(s.id);
        setRecordingPath(s.recording_path ?? null);
        setJoinUrl(
          s.customer_join_url.startsWith("http")
            ? s.customer_join_url
            : `${window.location.origin}${s.customer_join_url}`
        );
        if (s.status === "active") {
          setIsCallActive(true);
          const start = await api.post<{
            livekit_room_name: string;
            livekit_token: string;
            livekit_url: string;
          }>(`/api/sessions/${s.id}/start`, {});
          await connectToRoom(
            start.livekit_room_name,
            start.livekit_token,
            start.livekit_url
          );
          salesASR.start();
          callStartRef.current = Date.now();
        }
      } catch {
        setResumeError(true);
      }
    })();
  }, [resumedSessionId, isAuthenticated, router, connectToRoom]);

  // WebSocket listener
  useEffect(() => {
    if (!on) return;
    const unsubs = [
      on("*", (msg: unknown) => {
        const m = msg as { type: string; data: Record<string, unknown> };
        if (
          m.type !== "connected" &&
          m.type !== "disconnected" &&
          m.type !== "*"
        ) {
          handleAnalysisEvent(m.type, m.data);
        }
      }),
      on("vehicle_content_generated", (msg: unknown) => {
        setGeneratedContent(msg as VehicleContent);
        setIsGenerating(false);
      }),
      on("vehicle_content_error", (msg: unknown) => {
        const m = msg as { error: string };
        console.error("Vehicle content generation failed:", m.error);
        setIsGenerating(false);
      }),
      on("push_content_ack", (msg: unknown) => {
        const m = msg as { status: string; content_id?: string };
        console.log("Push content ack:", m.status);
      }),
    ];
    return () => unsubs.forEach((u) => u?.());
  }, [on, handleAnalysisEvent, sessionId, setGeneratedContent, setIsGenerating]);

  const handleCreateSession = async () => {
    if (!customerPhone) return;
    try {
      let customerId = preselectCustomerId;
      if (!customerId) {
        let customer: { id: string };
        try {
          customer = await api.get<{ id: string }>(
            `/api/customers/by-phone/${encodeURIComponent(customerPhone)}`
          );
        } catch {
          customer = await api.post<{ id: string }>("/api/customers", {
            name: customerName || "新客户",
            phone: customerPhone,
          });
        }
        customerId = customer.id;
      }
      const session = await api.post<{
        id: string;
        customer_join_url: string;
      }>("/api/sessions", {
        customer_id: customerId,
        session_type: "video",
      });
      setSessionId(session.id);
      setJoinUrl(
        session.customer_join_url.startsWith("http")
          ? session.customer_join_url
          : `${window.location.origin}${session.customer_join_url}`
      );
    } catch (err) {
      alert(
        "创建会话失败：" + (err instanceof Error ? err.message : "未知错误")
      );
    }
  };

  const handleStartCall = async () => {
    if (!sessionId) return;
    try {
      const result = await api.post<{
        status: string;
        livekit_room_name: string;
        livekit_token: string;
        livekit_url: string;
      }>(`/api/sessions/${sessionId}/start`, {});
      setIsCallActive(true);
      callStartRef.current = Date.now();
      if (result.livekit_token) {
        await connectToRoom(
          result.livekit_room_name,
          result.livekit_token,
          result.livekit_url
        );
        salesASR.start();
      }
    } catch {
      alert("开始通话失败");
    }
  };

  const handleEndCall = async () => {
    if (!sessionId) return;
    try {
      await api.post(`/api/sessions/${sessionId}/end`, {});
      salesASR.stop();
      disconnectLiveKit();
      endSession();
      setIsCallActive(false);
      setCallDuration(callStartRef.current ? Math.floor((Date.now() - callStartRef.current) / 1000) : 0);
      setShowPostCall(true);
    } catch {
      alert("结束通话失败");
    }
  };

  const handleCopyLink = async () => {
    if (!joinUrl) return;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(joinUrl);
      } else {
        const ta = document.createElement("textarea");
        ta.value = joinUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
    } catch {
      // clipboard unavailable
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!isAuthenticated) {
    return (
      <p className="text-center py-12 text-white/30">请先登录</p>
    );
  }

  // Post-call summary view
  if (showPostCall && sessionId) {
    return (
      <PostCallSummary
        sessionId={sessionId}
        transcripts={transcripts}
        durationSeconds={callDuration}
        recordingPath={recordingPath}
        onNewSession={() => {
          setShowPostCall(false);
          setSessionId(null);
          setRecordingPath(null);
          setTranscripts([]);
          clearState();
        }}
      />
    );
  }

  // Create session view
  if (!sessionId) {
    const isResumeFailure = resumedSessionId && resumeError;
    return (
      <div className="page-container max-w-lg mx-auto">
        {isResumeFailure ? (
          <Card title="无法恢复通话">
            <div className="space-y-4">
              <p className="text-sm text-white/40 leading-relaxed">
                会话可能已结束或不存在，无法恢复之前的通话。
              </p>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setResumeError(false);
                    router.push("/dashboard");
                  }}
                >
                  返回工作台
                </Button>
                <Button
                  onClick={() => {
                    setResumeError(false);
                  }}
                >
                  创建新会话
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <Card title={preselectCustomerId ? `与 ${customerName} 远程看车` : "发起远程看车"}>
          <div className="space-y-4">
            {preselectCustomerId ? (
              <div
                className="rounded-xl p-4 space-y-2"
                style={{
                  background: "rgba(240,165,0,0.03)",
                  border: "1px solid rgba(240,165,0,0.06)",
                }}
              >
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-white/25">客户：</span>
                  <span className="text-white/65 font-medium">{customerName}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-white/25">手机：</span>
                  <span className="text-white/65">{customerPhone}</span>
                </div>
              </div>
            ) : (
              <>
                <p className="text-xs text-white/25 leading-relaxed">
                  填写客户信息，系统将自动生成视频看车链接发送给客户
                </p>
                <Input
                  label="客户姓名"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="请输入客户姓名"
                />
                <Input
                  label="客户手机号"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="请输入客户手机号（必填）"
                  required
                />
              </>
            )}
            <Button
              className="w-full"
              size="lg"
              onClick={handleCreateSession}
              disabled={!customerPhone}
            >
              <Video size={15} />
              创建会话
            </Button>
          </div>
        </Card>
        )}
      </div>
    );
  }

  // ── Mobile bottom tab bar ──
  const mobileTabs: { key: MobileTab; label: string; icon: React.ElementType }[] = [
    { key: "ai", label: "AI分析", icon: Brain },
    { key: "script", label: "话术", icon: MessageSquare },
    { key: "push", label: "推送", icon: Car },
  ];

  const aiContent = (
    <div className="space-y-2 lg:space-y-3 overflow-y-auto pb-4 px-0.5">
      <TranscriptPanel transcripts={transcripts} asrStatus={asrStatus} isRecording={salesASR.isRecording} />
      <EmotionChart sentiment={aiState.sentiment} />
      <IntentIndicator intent={aiState.intent} />
      <StageGuide stage={aiState.stage} />
    </div>
  );

  const scriptContent = (
    <div className="flex-1 overflow-hidden">
      <ScriptRecommend scripts={aiState.scriptRecommendations} className="h-full flex flex-col" />
    </div>
  );

  const pushContent = (
    <div
      className="flex-1 overflow-hidden rounded-xl border border-white/[0.04]"
      style={{ background: "rgba(255,255,255,0.005)" }}
    >
      <ContentPushPanel
        topics={topics}
        generatedContent={generatedContent}
        isGenerating={isGenerating}
        onGenerate={async (id, label) => {
          setIsGenerating(true);
          try {
            const result = await api.post<{status: string; data: VehicleContent}>(`/api/sessions/${sessionId}/content/generate`, { topic: label, vehicle: "" });
            setGeneratedContent(result.data);
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "生成失败";
            alert("内容生成失败: " + msg);
          } finally {
            setIsGenerating(false);
          }
        }}
        onPush={(content) => {
          if (content) {
            addPushedContent(content);
            api.post(`/api/sessions/${sessionId}/content/push`, { data: content });
          }
        }}
        pushedContents={pushedContents}
      />
    </div>
  );

  // Active call view - responsive cockpit layout
  return (
    <div className="flex flex-col lg:flex-row gap-1.5 lg:gap-3" style={{ height: "calc(100dvh - 64px)", maxHeight: "calc(100dvh - 64px)" }}>
      {/* Left: Video + Controls */}
      <div className="lg:flex-1 flex flex-col gap-1 lg:gap-3 min-w-0 max-lg:flex-shrink-0 max-lg:flex-[0_0_auto]">
        {/* Top bar: link + controls — compact on mobile */}
        <div className="rounded-xl lg:rounded-2xl px-2 lg:px-4 py-1.5 lg:py-3 flex items-center justify-between gap-1"
          style={{ background: "linear-gradient(160deg, rgba(24,29,40,0.7) 0%, rgba(18,23,34,0.9) 100%)", border: "1px solid rgba(255,255,255,0.04)" }}>
          <div className="flex items-center gap-1 lg:gap-3 min-w-0 flex-1">
            <code className="text-[9px] lg:text-[11px] truncate cursor-pointer hover:text-amber-400/60 transition-colors select-all" style={{ color: "rgba(255,255,255,0.18)" }} onClick={handleCopyLink} title="点击复制链接">
              {joinUrl ? joinUrl.replace(/^https?:\/\//, "").replace(/:8080/, "") : ""}
            </code>
            <button onClick={handleCopyLink} className="flex-shrink-0 p-1 rounded-lg hover:bg-white/[0.04]">
              {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} className="text-white/12" />}
            </button>
          </div>
          <div className="flex gap-1 lg:gap-2 flex-shrink-0">
            {!isCallActive ? (
              <Button size="sm" onClick={handleStartCall}><Video size={13} /><span className="hidden sm:inline ml-1">开始通话</span></Button>
            ) : (
              <Button size="sm" variant="danger" onClick={handleEndCall}><PhoneOff size={13} /><span className="hidden sm:inline ml-1">结束通话</span></Button>
            )}
          </div>
        </div>

        {/* Video area — height adapts to content */}
        <div className={`relative min-h-0 flex flex-col transition-all duration-300 ${
          isCallActive
            ? "flex-1 lg:flex-1 max-lg:h-[36dvh] max-lg:min-h-[180px] max-lg:max-h-[40dvh]"
            : "max-lg:h-auto max-lg:min-h-[120px]"
        }`}>
          <VideoPanel
            videoEnabled={videoEnabled} audioEnabled={audioEnabled}
            onToggleVideo={toggleVideo} onToggleAudio={handleToggleAudio}
            onEndCall={handleEndCall} isCallActive={isCallActive}
            isConnected={isConnected} remoteTracks={remoteTracks}
            localVideoTrack={localVideoTrack} className="max-lg:min-h-0"
          />

          {/* Floating Purchase Score overlay */}
          <div className="absolute top-2 left-2 sm:top-3 sm:left-3 z-20">
            <div
              className="rounded-xl sm:rounded-2xl px-2.5 py-2 sm:px-4 sm:py-3 backdrop-blur-xl"
              style={{
                background: "rgba(13,17,23,0.85)",
                border: "1px solid rgba(255,255,255,0.06)",
                boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
              }}
            >
              <div className="scale-90 sm:scale-100 origin-top-left">
                <CompactScore
                  purchaseScore={aiState.purchaseScore}
                />
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Middle: Script / Push — desktop sidebar */}
      <div className="hidden lg:flex w-80 flex-shrink-0 flex-col">
        <div className="flex rounded-xl mx-3 mb-2 p-0.5" style={{ background: "rgba(255,255,255,0.02)" }}>
          <button onClick={() => setMobileTab("script")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all ${
              mobileTab === "script" ? "bg-white/[0.05] text-white/65 shadow-sm" : "text-white/20 hover:text-white/35"}`}>
            <MessageSquare size={13} />话术推荐
          </button>
          <button onClick={() => setMobileTab("push")}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all ${
              mobileTab === "push" ? "bg-white/[0.05] text-white/65 shadow-sm" : "text-white/20 hover:text-white/35"}`}>
            <Car size={13} />推送内容
          </button>
        </div>
        {mobileTab === "script" ? scriptContent : pushContent}
      </div>

      {/* Right: AI Analysis — desktop sidebar */}
      <div className="hidden lg:block w-80 flex-shrink-0 overflow-y-auto">
        {aiContent}
      </div>

      {/* Mobile: tab content area */}
      <div className="flex-1 lg:hidden flex flex-col min-h-0 mt-0.5">
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {mobileTab === "ai" && aiContent}
          {mobileTab === "script" && scriptContent}
          {mobileTab === "push" && pushContent}
        </div>
      </div>

      {/* Mobile: bottom tab bar */}
      <div className="lg:hidden flex-shrink-0 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <div className="flex rounded-xl mx-0.5 p-0.5"
          style={{ background: "rgba(13,17,23,0.92)", backdropFilter: "blur(14px)", border: "1px solid rgba(255,255,255,0.04)" }}>
          {mobileTabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setMobileTab(tab.key)}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-medium transition-all duration-200 ${
                mobileTab === tab.key
                  ? "text-amber-300/90"
                  : "text-white/25"
              }`}
              style={
                mobileTab === tab.key
                  ? {
                      background: "linear-gradient(135deg, rgba(240,165,0,0.08) 0%, rgba(240,165,0,0.02) 100%)",
                      boxShadow: "inset 0 1px 0 rgba(240,165,0,0.05)",
                    }
                  : undefined
              }
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SessionPage() {
  return (
    <Suspense
      fallback={
        <div className="page-container">
          <p className="text-center py-12 text-white/30">加载中...</p>
        </div>
      }
    >
      <SessionContent />
    </Suspense>
  );
}
