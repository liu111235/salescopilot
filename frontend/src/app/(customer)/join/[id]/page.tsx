"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import { api } from "@/lib/api";
import { useLiveKit } from "@/hooks/useLiveKit";
import { useSessionWebSocket } from "@/hooks/useWebSocket";
import { useASR } from "@/hooks/useASR";
import { Button } from "@/components/ui/Button";
import CarModelViewerWrapper from "@/components/customer/CarModelViewerWrapper";
import type { VehicleContent } from "@/hooks/useContentPush";
import {
  Video, VideoOff, Mic, MicOff, PhoneOff, Phone, Loader2,
  AlertCircle, Wifi, User, Car, FileText, ChevronRight, Sparkles,
} from "lucide-react";
import type { RemoteTrack, LocalVideoTrack } from "livekit-client";
import type { RemoteTrackInfo } from "@/hooks/useLiveKit";

/* ── Local PiP ── */
function LocalPipVideo({ track }: { track: LocalVideoTrack | null }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<LocalVideoTrack | null>(null);
  useEffect(() => {
    const el = videoRef.current; if (!el) return;
    if (trackRef.current !== track) { if (trackRef.current) trackRef.current.detach(el); trackRef.current = track; }
    if (track) track.attach(el);
    return () => { if (trackRef.current) { trackRef.current.detach(el); trackRef.current = null; } };
  }, [track]);
  return (
    <div className="w-full h-full rounded-2xl overflow-hidden bg-black/40 border border-white/[0.06]">
      {track ? <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" /> :
        <div className="w-full h-full flex items-center justify-center bg-white/[0.02]"><User size={18} className="text-white/10" /></div>}
    </div>
  );
}

/* ── Remote Video ── */
function RemoteFullVideo({ tracks }: { tracks: RemoteTrackInfo[] }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const trackRef = useRef<RemoteTrack | null>(null);
  const aTRef = useRef<RemoteTrack | null>(null);
  useEffect(() => {
    const el = videoRef.current; if (!el) return;
    const vt = tracks.find((t) => t.track.kind === "video");
    if (trackRef.current !== (vt?.track ?? null)) {
      if (trackRef.current) trackRef.current.detach(el);
      trackRef.current = vt?.track ?? null;
      if (vt?.track) vt.track.attach(el);
    }
    return () => { if (trackRef.current) { trackRef.current.detach(el); trackRef.current = null; } };
  }, [tracks]);
  useEffect(() => {
    const el = audioRef.current; if (!el) return;
    const at = tracks.find((t) => t.track.kind === "audio");
    if (aTRef.current !== (at?.track ?? null)) {
      if (aTRef.current) aTRef.current.detach(el);
      aTRef.current = at?.track ?? null;
      if (at?.track) at.track.attach(el);
    }
    return () => { if (aTRef.current) { aTRef.current.detach(el); aTRef.current = null; } };
  }, [tracks]);
  return (<><video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 z-[1] w-full h-full object-cover" /><audio ref={audioRef} autoPlay style={{display:"none"}} /></>);
}

export default function CustomerJoinPage() {
  const { id: sessionId } = useParams<{ id: string }>();
  const [view, setView] = useState<"loading" | "ready" | "joined" | "error">("loading");
  const [error, setError] = useState("");
  const [sInfo, setSInfo] = useState<{ livekit_room_name: string; livekit_token: string; livekit_url: string } | null>(null);
  const [tab, setTab] = useState<"video" | "3d" | "info">("video");
  const [pushed, setPushed] = useState<VehicleContent[]>([]);

  const { connectToRoom, isConnected, remoteTracks, localVideoTrack, videoEnabled, audioEnabled, toggleVideo, toggleAudio, disconnect } = useLiveKit();
  const hasRemoteVideo = remoteTracks.some((t) => t.track.kind === "video");
  const customerASR = useASR({ sessionId, speaker: "customer", onTranscript: () => {} });
  const { on: wsOn, connected: wsConnected } = useSessionWebSocket(view === "joined" ? sessionId : null, "customer");

  // WebSocket push listener
  useEffect(() => {
    if (!wsOn || !wsConnected) return;
    const u = wsOn("push_content", (msg: unknown) => {
      const c = msg as VehicleContent;
      if (c?.id) setPushed((p) => p.find((x) => x.id === c.id) ? p : [...p, c]);
    });
    return () => { u?.(); };
  }, [wsOn, wsConnected]);

  // Load session + pushed content
  useEffect(() => {
    api.get<{ id: string; status: string; session_type: string; livekit_room_name: string; livekit_token: string; livekit_url: string }>(`/api/sessions/join/${sessionId}`)
      .then((d) => { setSInfo({ livekit_room_name: d.livekit_room_name, livekit_token: d.livekit_token, livekit_url: d.livekit_url }); setView("ready"); })
      .catch((e) => { setError(e instanceof Error ? e.message : "会话不存在或已结束"); setView("error"); });
    api.get<VehicleContent[]>(`/api/sessions/${sessionId}/content/pushed`).then((c) => { if (Array.isArray(c) && c.length) setPushed(c); }).catch(() => {});
  }, [sessionId]);

  const join = async () => {
    if (!sInfo) return;
    setView("joined");
    try { await connectToRoom(sInfo.livekit_room_name, sInfo.livekit_token, sInfo.livekit_url); customerASR.start(); } catch { /* handled by hook */ }
  };
  const hangup = () => { customerASR.stop(); disconnect(); setView("ready"); setTab("video"); setPushed([]); };

  /* ── Loading ── */
  if (view === "loading") return (
    <div className="h-[100dvh] flex items-center justify-center" style={{ background: "linear-gradient(180deg, #090d14 0%, #0d1117 50%, #0f151f 100%)" }}>
      <div className="text-center"><Loader2 size={40} className="text-amber-400/40 mx-auto mb-5 animate-spin" /><p className="text-sm text-white/25">正在加载...</p></div>
    </div>
  );

  /* ── Error ── */
  if (view === "error") return (
    <div className="h-[100dvh] flex items-center justify-center px-6" style={{ background: "linear-gradient(180deg, #090d14 0%, #0d1117 50%, #0f151f 100%)" }}>
      <div className="text-center max-w-xs">
        <div className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.1)" }}><AlertCircle size={28} className="text-rose-400/50" /></div>
        <h1 className="text-lg font-bold text-white/60 mb-1">无法加入</h1><p className="text-xs text-white/20 mb-6">{error || "会话不存在或已结束"}</p>
        <p className="text-[10px] text-white/8">请联系销售顾问获取新的链接</p>
      </div>
    </div>
  );

  /* ── Ready ── */
  if (view === "ready") return (
    <div className="h-[100dvh] flex flex-col relative overflow-hidden" style={{ background: "linear-gradient(180deg, #080c14 0%, #0c1019 40%, #0f141d 100%)" }}>
      {/* Ambient */}
      <div className="absolute top-0 left-0 right-0 h-px" style={{ background: "linear-gradient(90deg, transparent, rgba(240,165,0,0.12), transparent)" }} />
      <div className="absolute inset-0 pointer-events-none" style={{ background: "radial-gradient(ellipse 80% 60% at 50% 30%, rgba(240,165,0,0.04), transparent 60%)" }} />

      <div className="flex-1 flex flex-col items-center justify-center px-6 relative z-10">
        {/* Brand mark */}
        <div className="w-[72px] h-[72px] rounded-3xl mb-6 flex items-center justify-center relative"
          style={{ background: "linear-gradient(135deg, rgba(240,165,0,0.12), rgba(240,165,0,0.03))", border: "1px solid rgba(240,165,0,0.12)", boxShadow: "0 0 48px -12px rgba(240,165,0,0.15)" }}>
          <Video size={30} className="text-amber-400/80" />
          <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-400/20 border border-emerald-400/30 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
        </div>

        <h1 className="text-[26px] font-bold mb-2 tracking-tight" style={{ color: "#e8dccf" }}>远程看车</h1>
        <p className="text-white/15 text-sm mb-2">销售顾问邀请您进行视频看车</p>
        <p className="text-white/8 text-xs mb-8">无需安装应用，点击下方按钮即可加入</p>

        <button onClick={join}
          className="group relative px-10 py-4 rounded-2xl text-base font-bold transition-all duration-300 hover:scale-105 active:scale-95"
          style={{ background: "linear-gradient(135deg, #f0a500, #e89500)", color: "#0d1117", boxShadow: "0 8px 32px -8px rgba(240,165,0,0.35)" }}>
          <span className="flex items-center gap-2"><Phone size={18} />加入视频看车</span>
          <div className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.15), transparent)" }} />
        </button>

        <p className="text-[10px] text-white/8 mt-6 max-w-xs text-center leading-relaxed">加入即表示您同意本次通话可能被录音用于服务质量改进</p>
      </div>

      {/* Bottom hint */}
      <div className="pb-6 flex justify-center relative z-10">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.03)" }}>
          <Sparkles size={11} className="text-amber-400/30" />
          <span className="text-[10px] text-white/12">可查看 3D 车模 · 接收车辆资料</span>
        </div>
      </div>
    </div>
  );

  /* ── Joined ── */
  const tabs = [
    { id: "video" as const, label: "视频", icon: Video },
    { id: "3d" as const, label: "3D车模", icon: Car },
    { id: "info" as const, label: "资料", icon: FileText, badge: pushed.length },
  ];

  return (
    <div className="h-[100dvh] relative overflow-hidden bg-black select-none">
      {/* Remote video background */}
      {hasRemoteVideo && <RemoteFullVideo tracks={remoteTracks} />}
      {!hasRemoteVideo && (
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, #0a0e14 0%, #0d1117 40%, #111820 100%)" }} />
      )}

      {/* No-video overlay */}
      {!hasRemoteVideo && (
        <div className="absolute inset-0 z-[5] flex items-center justify-center pointer-events-none">
          <div className="text-center">
            <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.03)" }}>
              {isConnected ? <Wifi size={24} className="text-emerald-400/25" /> : <Loader2 size={24} className="text-amber-400 animate-spin" />}
            </div>
            <p className="text-white/15 text-xs tracking-wide">{isConnected ? "等待销售开启视频..." : "正在建立连接..."}</p>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="absolute top-0 left-0 right-0 z-20 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2" style={{ background: "linear-gradient(to bottom, rgba(0,0,0,0.5) 0%, transparent 100%)" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-full text-[10px] font-medium"
            style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.05)" }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: isConnected ? "#34d399" : "#f59e0b", boxShadow: isConnected ? "0 0 6px rgba(52,211,153,0.5)" : "0 0 6px rgba(245,158,11,0.5)" }} />
            <span className="text-white/40">{isConnected ? "通话中" : "连接中"}</span>
          </div>
          {remoteTracks[0] && (
            <div className="px-2.5 py-1.5 rounded-full text-[10px]" style={{ background: "rgba(0,0,0,0.4)", backdropFilter: "blur(12px)", border: "1px solid rgba(255,255,255,0.05)" }}>
              <span className="text-white/30">{remoteTracks[0].participantName}</span>
            </div>
          )}
        </div>
      </div>

      {/* Local PiP */}
      <div className="absolute top-[72px] right-3 z-20 w-[80px] h-[108px] sm:w-[100px] sm:h-[136px]">
        <LocalPipVideo track={localVideoTrack} />
        <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-medium" style={{ background: "rgba(0,0,0,0.55)", color: "rgba(255,255,255,0.4)" }}>我</div>
      </div>

      {/* Tab panels */}
      {tab === "3d" && (
        <div className="absolute inset-x-3 z-[15] rounded-2xl overflow-hidden" style={{ top: "4.5rem", bottom: "6.5rem", background: "rgba(0,0,0,0.45)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.04)" }}>
          <CarModelViewerWrapper />
        </div>
      )}
      {tab === "info" && (
        <div className="absolute inset-x-3 z-[15] rounded-2xl overflow-y-auto overscroll-contain" style={{ top: "4.5rem", bottom: "6.5rem", background: "rgba(0,0,0,0.5)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.04)" }}>
          <div className="p-4">
            <h3 className="text-xs font-semibold text-white/40 mb-3 flex items-center gap-1.5"><Sparkles size={12} className="text-amber-400/40" />销售推送的车辆资料</h3>
            {pushed.length === 0 ? (
              <div className="py-12 text-center"><FileText size={28} className="text-white/6 mx-auto mb-3" /><p className="text-[10px] text-white/10">销售顾问还未推送任何资料</p></div>
            ) : (
              <div className="space-y-3">
                {pushed.map((c) => (
                  <div key={c.id} className="rounded-xl p-3.5 border border-white/[0.04] space-y-2.5" style={{ background: "rgba(255,255,255,0.015)" }}>
                    <h4 className="text-sm font-semibold text-white/60">{c.title}</h4>
                    {c.key_specs?.length > 0 && (
                      <div className="grid grid-cols-2 gap-1.5">
                        {c.key_specs.map((s, i) => (
                          <div key={i} className="px-2.5 py-1.5 rounded-lg bg-white/[0.015] border border-white/[0.03]">
                            <p className="text-[9px] text-white/18 font-semibold uppercase tracking-wider">{s.label}</p>
                            <p className="text-[11px] text-white/45 mt-0.5">{s.value}</p>
                          </div>
                        ))}
                      </div>
                    )}
                    {c.sections?.map((s, i) => (
                      <div key={i} className="space-y-0.5">
                        <p className="text-[11px] font-semibold text-amber-400/50">{s.heading}</p>
                        <p className="text-[11px] text-white/30 leading-relaxed">{s.body}</p>
                      </div>
                    ))}
                    {c.summary && <p className="text-[10px] text-white/20 italic border-t border-white/[0.03] pt-2">{c.summary}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab selector */}
      <div className="absolute bottom-[5.5rem] left-4 right-4 z-20">
        <div className="flex rounded-2xl p-1 mx-auto max-w-[260px]" style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(16px)", border: "1px solid rgba(255,255,255,0.05)" }}>
          {tabs.map((t) => {
            const Icon = t.icon; const active = tab === t.id;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[11px] font-medium transition-all duration-200 relative ${active ? "text-white/80" : "text-white/25 hover:text-white/40"}`}
                style={active ? { background: "rgba(255,255,255,0.08)" } : undefined}>
                <Icon size={14} />{t.label}
                {t.badge ? <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 rounded-full bg-amber-400/80 text-[9px] font-bold text-black flex items-center justify-center px-1">{t.badge}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom controls */}
      <div className="absolute bottom-0 left-0 right-0 z-20" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
        <div className="absolute bottom-0 left-0 right-0 h-32 pointer-events-none" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.3) 50%, transparent 100%)" }} />
        <div className="relative flex items-center justify-center gap-4 pb-5">
          <button onClick={toggleAudio}
            className="w-[3rem] h-[3rem] rounded-full flex items-center justify-center transition-all active:scale-95"
            style={{ background: audioEnabled ? "rgba(255,255,255,0.06)" : "rgba(239,68,68,0.2)", backdropFilter: "blur(12px)", border: audioEnabled ? "1px solid rgba(255,255,255,0.06)" : "1px solid rgba(239,68,68,0.15)" }}>
            {audioEnabled ? <Mic size={18} className="text-white/55" /> : <MicOff size={18} className="text-red-400" />}
          </button>
          <button onClick={hangup}
            className="w-[3.5rem] h-[3.5rem] rounded-full flex items-center justify-center transition-all active:scale-95"
            style={{ background: "#ef4444", boxShadow: "0 4px 24px rgba(239,68,68,0.35)" }}>
            <PhoneOff size={20} className="text-white" />
          </button>
          <button onClick={toggleVideo}
            className="w-[3rem] h-[3rem] rounded-full flex items-center justify-center transition-all active:scale-95"
            style={{ background: videoEnabled ? "rgba(255,255,255,0.06)" : "rgba(239,68,68,0.2)", backdropFilter: "blur(12px)", border: videoEnabled ? "1px solid rgba(255,255,255,0.06)" : "1px solid rgba(239,68,68,0.15)" }}>
            {videoEnabled ? <Video size={18} className="text-white/55" /> : <VideoOff size={18} className="text-red-400" />}
          </button>
        </div>
      </div>
    </div>
  );
}
