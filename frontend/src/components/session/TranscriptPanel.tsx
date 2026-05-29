"use client";

import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/Card";

interface TranscriptLine {
  speaker: "sales" | "customer";
  text: string;
  time: string;
}

interface AsrStatus {
  status: string;
  speaker: string;
}

interface Props {
  transcripts: TranscriptLine[];
  asrStatus?: AsrStatus;
  isRecording?: boolean;
  className?: string;
}

const STATUS_META: Record<string, { label: string; color: string }> = {
  idle: { label: "等待麦克风", color: "rgba(255,255,255,0.2)" },
  listening: { label: "监听中...", color: "rgba(255,255,255,0.3)" },
  detecting: { label: "检测到语音", color: "#10b981" },
  transcribing: { label: "转写中...", color: "#f0a500" },
};

export function TranscriptPanel({ transcripts, asrStatus, isRecording, className }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const meta = STATUS_META[asrStatus?.status || "idle"] || STATUS_META.idle;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts]);

  return (
    <Card title="实时转写" className={className}>
      {isRecording && (
        <div className="flex items-center gap-1.5 mb-2">
          <span
            className="inline-block w-2 h-2 rounded-full flex-shrink-0"
            style={{
              background: meta.color,
              boxShadow: `0 0 6px ${meta.color}`,
              animation: asrStatus?.status === "detecting" || asrStatus?.status === "transcribing" ? "pulse 1s infinite" : "none",
            }}
          />
          <span className="text-[10px] font-medium" style={{ color: meta.color }}>
            {meta.label}
          </span>
        </div>
      )}
      <div
        ref={scrollRef}
        className="overflow-y-auto space-y-2 pr-1 max-h-[180px] sm:max-h-[240px]"
      >
        {transcripts.length > 0 ? (
          transcripts.map((item, i) => (
            <div
              key={i}
              className={`flex gap-2 text-sm animate-slide-up ${
                item.speaker === "sales" ? "justify-end" : "justify-start"
              }`}
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div
                className="max-w-[88%] rounded-2xl px-3.5 py-2.5"
                style={
                  item.speaker === "sales"
                    ? {
                        background:
                          "linear-gradient(135deg, rgba(240,165,0,0.1) 0%, rgba(240,165,0,0.03) 100%)",
                        border: "1px solid rgba(240,165,0,0.08)",
                      }
                    : {
                        background: "rgba(255,255,255,0.02)",
                        border: "1px solid rgba(255,255,255,0.03)",
                      }
                }
              >
                <div className="text-[9px] opacity-35 mb-1 font-semibold tracking-wider uppercase">
                  {item.speaker === "sales" ? "销售" : "客户"} · {item.time}
                </div>
                <p className="leading-relaxed text-sm text-white/70">
                  {item.text}
                </p>
              </div>
            </div>
          ))
        ) : (
          <div className="flex items-center justify-center h-full min-h-[120px]">
            {isRecording ? (
              <div className="text-center">
                <span
                  className="inline-block w-3 h-3 rounded-full mb-2"
                  style={{
                    background: meta.color,
                    boxShadow: `0 0 8px ${meta.color}`,
                    animation: asrStatus?.status === "detecting" || asrStatus?.status === "transcribing" ? "pulse 1s infinite" : "none",
                  }}
                />
                <p className="text-xs font-medium" style={{ color: meta.color }}>
                  {meta.label}
                </p>
                <p className="text-[10px] text-white/10 mt-1">
                  {asrStatus?.status === "idle" && "麦克风未启动"}
                  {asrStatus?.status === "listening" && "正在监听语音..."}
                  {asrStatus?.status === "detecting" && "正在捕捉语音片段..."}
                  {asrStatus?.status === "transcribing" && "Whisper 模型转写中..."}
                </p>
              </div>
            ) : (
              <p className="text-[11px] text-white/10 text-center leading-relaxed">
                对话内容
                <br />
                将实时显示在这里
              </p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
