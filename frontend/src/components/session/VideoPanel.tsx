"use client";

import { useRef, useEffect } from "react";
import { Video, VideoOff, Mic, MicOff, PhoneOff, Wifi, WifiOff } from "lucide-react";
import type { ConnectionState, RemoteTrack, LocalVideoTrack } from "livekit-client";
import type { RemoteTrackInfo } from "@/hooks/useLiveKit";

interface Props {
  videoEnabled: boolean;
  audioEnabled: boolean;
  onToggleVideo: () => void;
  onToggleAudio: () => void;
  onEndCall: () => void;
  isCallActive: boolean;
  isConnected?: boolean;
  connectionState?: ConnectionState;
  remoteTracks?: RemoteTrackInfo[];
  localVideoTrack?: LocalVideoTrack | null;
  className?: string;
}

const stateLabel: Record<string, string> = {
  disconnected: "未连接", connecting: "连接中...", connected: "已连接", reconnecting: "重连中...",
};

function RemoteVideoTile({ track, name }: { track: RemoteTrack; name: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = videoRef.current; if (!el) return;
    track.attach(el);
    return () => { track.detach(el); };
  }, [track]);
  return (
    <div className="relative w-full h-full bg-black/60 flex items-center justify-center overflow-hidden">
      <video ref={videoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg text-[10px] font-medium"
        style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(8px)", color: "rgba(255,255,255,0.6)" }}>{name}</div>
    </div>
  );
}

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
    <div className="w-full h-full rounded-xl overflow-hidden bg-black/50 border border-white/[0.06] shadow-xl">
      {track ? <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-x-[-1]" /> :
        <div className="w-full h-full flex items-center justify-center bg-white/[0.01]"><VideoOff size={12} className="text-white/12" /></div>}
    </div>
  );
}

function AudioTile({ track }: { track: RemoteTrack }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  useEffect(() => { const el = audioRef.current; if (!el) return; track.attach(el); return () => { track.detach(el); }; }, [track]);
  return <audio ref={audioRef} autoPlay />;
}

export function VideoPanel({
  videoEnabled, audioEnabled, onToggleVideo, onToggleAudio, onEndCall,
  isCallActive, isConnected, connectionState, remoteTracks = [],
  localVideoTrack, className,
}: Props) {
  const csStr = connectionState as unknown as string;
  const connLabel = stateLabel[csStr] || csStr || "未连接";
  const videoTracks = remoteTracks.filter((t) => t.track.kind === "video");
  const audioTracks = remoteTracks.filter((t) => t.track.kind === "audio");
  const hasRemoteVideo = videoTracks.length > 0;

  return (
    <div className={`relative rounded-2xl overflow-hidden flex items-center justify-center flex-1 ${className || ""}`}
      style={{ background: "linear-gradient(180deg, #0a0e15 0%, #0c101a 50%, #0f1520 100%)", border: "1px solid rgba(255,255,255,0.02)" }}>

      {isCallActive ? (
        <>
          {audioTracks.map((rt) => (<AudioTile key={`${rt.participantId}-audio`} track={rt.track} />))}

          {/* Remote video */}
          <div className="absolute inset-0">
            {hasRemoteVideo ? (
              videoTracks.map((rt) => (<RemoteVideoTile key={`${rt.participantId}-video`} track={rt.track} name={rt.participantName} />))
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                {isConnected ? (
                  <div className="text-center px-4">
                    <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center"
                      style={{ background: "rgba(16,185,129,0.06)", border: "1px solid rgba(16,185,129,0.08)" }}>
                      <Video size={26} className="text-emerald-400/40" />
                    </div>
                    <p className="text-emerald-400/35 text-xs font-medium tracking-wide mb-1">视频通话中</p>
                    <p className="text-white/6 text-[10px]">等待对方开启摄像头...</p>
                  </div>
                ) : (
                  <div className="text-center">
                    <WifiOff size={20} className="text-white/8 mx-auto mb-3" />
                    <p className="text-white/12 text-xs font-medium">{connLabel}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Local PiP */}
          {videoEnabled && (
            <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-[72px] h-[96px] sm:w-[96px] sm:h-[128px]">
              <LocalPipVideo track={localVideoTrack ?? null} />
              <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[8px] sm:text-[9px] font-medium"
                style={{ background: "rgba(0,0,0,0.5)", color: "rgba(255,255,255,0.35)" }}>我</div>
            </div>
          )}

          {/* Status badge */}
          <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-10 flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${isConnected ? "bg-emerald-400" : "bg-amber-400"} ${isConnected ? "shadow-[0_0_6px_rgba(52,211,153,0.5)]" : ""}`} />
            <span className="text-[9px] sm:text-[10px] text-white/20 font-medium uppercase tracking-wider">{isConnected ? "LIVE" : connLabel}</span>
          </div>

          {/* Control bar */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 sm:gap-3 rounded-full px-3 sm:px-4 py-2 z-10"
            style={{ background: "rgba(13,17,23,0.85)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.04)", boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}>
            <button onClick={onToggleVideo}
              className={`p-2 sm:p-2.5 rounded-full transition-all duration-200 hover:scale-105 ${
                videoEnabled ? "bg-white/[0.04] text-white/50 hover:bg-white/[0.08]" : "bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"}`}
              title={videoEnabled ? "关闭摄像头" : "开启摄像头"}>
              {videoEnabled ? <Video size={15} /> : <VideoOff size={15} />}
            </button>
            <button onClick={onToggleAudio}
              className={`p-2 sm:p-2.5 rounded-full transition-all duration-200 hover:scale-105 ${
                audioEnabled ? "bg-white/[0.04] text-white/50 hover:bg-white/[0.08]" : "bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"}`}
              title={audioEnabled ? "静音" : "取消静音"}>
              {audioEnabled ? <Mic size={15} /> : <MicOff size={15} />}
            </button>
            <div className="w-px h-5 mx-0.5" style={{ background: "rgba(255,255,255,0.06)" }} />
            <button onClick={onEndCall}
              className="p-2 sm:p-2.5 rounded-full bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 transition-all duration-200 hover:scale-105"
              title="结束通话">
              <PhoneOff size={15} />
            </button>
          </div>
        </>
      ) : (
        /* Idle state */
        <div className="text-center px-4">
          <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, rgba(255,255,255,0.015), transparent)", border: "1px solid rgba(255,255,255,0.02)" }}>
            <Video size={28} className="text-white/6" />
          </div>
          <p className="text-white/10 text-sm font-medium">等待通话开始</p>
          <p className="text-white/5 text-[11px] mt-1.5">创建会话后点击"开始通话"</p>
        </div>
      )}
    </div>
  );
}
