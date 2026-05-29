"use client";

import { useState } from "react";
import { Video, Phone } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function CustomerJoinPage() {
  const [joined, setJoined] = useState(false);

  const handleJoin = () => {
    setJoined(true);
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(240,165,0,0.06), transparent), #0d1117",
      }}
    >
      {/* Ambient dots */}
      <div
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.5) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      <div className="text-center relative z-10">
        {!joined ? (
          <>
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
              style={{
                background:
                  "linear-gradient(135deg, rgba(240,165,0,0.15), rgba(240,165,0,0.04))",
                border: "1px solid rgba(240,165,0,0.15)",
                boxShadow: "0 0 32px -8px rgba(240,165,0,0.2)",
              }}
            >
              <Video size={36} className="text-amber-400" />
            </div>
            <h1
              className="text-2xl font-bold mb-2 tracking-tight"
              style={{ color: "#f0e6d3" }}
            >
              远程看车
            </h1>
            <p className="text-white/20 text-sm mb-8 leading-relaxed">
              销售顾问邀请您进行视频看车
              <br />
              点击下方按钮即可加入，无需安装任何应用
            </p>
            <Button size="lg" onClick={handleJoin}>
              <Phone size={18} />
              加入视频看车
            </Button>
            <p className="text-xs text-white/10 mt-6">
              加入即表示您同意本次通话可能被录音用于服务质量改进
            </p>
          </>
        ) : (
          <>
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
              style={{
                background:
                  "linear-gradient(135deg, rgba(16,185,129,0.15), rgba(16,185,129,0.04))",
                border: "1px solid rgba(16,185,129,0.15)",
              }}
            >
              <Video size={36} className="text-emerald-400" />
            </div>
            <h1
              className="text-2xl font-bold mb-2 tracking-tight"
              style={{ color: "#f0e6d3" }}
            >
              正在连接...
            </h1>
            <p className="text-white/20 text-sm">
              请稍候，正在建立视频连接
            </p>
          </>
        )}
      </div>
    </div>
  );
}
