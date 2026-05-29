"use client";

import { useState, useRef } from "react";
import { api } from "@/lib/api";
import { MessageSquare, Send, User, Headphones, Play, Loader2, Check, Link, Wifi, WifiOff, Phone, Clock } from "lucide-react";

interface DialogueLine { speaker: "sales" | "customer"; text: string; }
interface TranscriptItem { speaker: "sales" | "customer"; text: string; time: string; }

const presets: { label: string; lines: DialogueLine[] }[] = [
  {
    label: "外观咨询",
    lines: [
      { speaker: "customer", text: "这车外观怎么样？有什么颜色可以选？" },
      { speaker: "sales", text: "MONA M03 外观非常时尚动感，有星瀚紫、星耀蓝、暗夜黑、极光银、星云白五种颜色可选。" },
      { speaker: "customer", text: "紫色那个好看吗？适合年轻人开吗？" },
      { speaker: "sales", text: "星瀚紫是我们最受欢迎的颜色之一，很有科技感和个性，特别适合年轻消费群体。" },
      { speaker: "customer", text: "那续航呢？我经常要跑长途。" },
      { speaker: "sales", text: "MONA M03 最高续航可达 620 公里，完全满足您长途出行的需求。" },
      { speaker: "customer", text: "620 公里确实不错，价格方面呢？" },
    ],
  },
  {
    label: "价格谈判",
    lines: [
      { speaker: "customer", text: "这车太贵了，隔壁品牌同级别的便宜两万" },
      { speaker: "sales", text: "我理解您对价格的关注，不过我们这款车在智能驾驶和续航方面都是同级领先的。" },
      { speaker: "customer", text: "但两万的差价还是太大了，有没有什么优惠？" },
      { speaker: "sales", text: "目前我们有免息金融方案和置换补贴，综合下来其实很划算。" },
      { speaker: "customer", text: "那你帮我算算，首付多少，月供多少？" },
    ],
  },
  {
    label: "竞品对比",
    lines: [
      { speaker: "customer", text: "我在看你们的 G6 和比亚迪的宋 PLUS，哪个更好？" },
      { speaker: "sales", text: "G6 在智能驾驶和充电速度上有明显优势，标配 XNGP 高阶智驾，充电 10 分钟续航 300 公里。" },
      { speaker: "customer", text: "但是比亚迪品牌更大，售后网点更多吧？" },
      { speaker: "sales", text: "您说得对，比亚迪售后网络确实更多。不过小鹏现在全国有 400 多家服务中心，而且我们提供上门取送车服务。" },
      { speaker: "customer", text: "那安全性呢？我比较看重这个。" },
    ],
  },
  {
    label: "购车意向",
    lines: [
      { speaker: "customer", text: "我看了你们的 P7+ 很久了，今天想了解一下具体的购车流程" },
      { speaker: "sales", text: "太好了！P7+ 是我们的 AI 轿跑旗舰，您很有眼光。我给您详细介绍一下。" },
      { speaker: "customer", text: "我想试驾一下，什么时候可以安排？" },
      { speaker: "sales", text: "明天上午或后天下午都可以，您哪个时间方便？我们提供上门试驾服务。" },
      { speaker: "customer", text: "明天上午吧，如果试驾满意的话，最快什么时候能提车？" },
      { speaker: "sales", text: "现车的话一周内就能提车，个性化配置需要 2-4 周。" },
      { speaker: "customer", text: "好的，那我明天试驾完了就定下来" },
    ],
  },
  {
    label: "远程视频看车全流程",
    lines: [
      { speaker: "customer", text: "我现在方便，可以直接看看车吗？" },
      { speaker: "sales", text: "可以的，我现在就在展厅，直接给你实时看车。你是想先看外观，还是直接看内饰？" },
      { speaker: "customer", text: "先看看外观吧。" },
      { speaker: "sales", text: "好，我把镜头给你切到车头。你现在看到的是M03的前脸，它是一个比较简洁的设计，这个贯穿灯带晚上点亮效果会很好看。我往侧面走一下，你看一下整体车身比例。" },
      { speaker: "customer", text: "看起来挺流畅的。" },
      { speaker: "sales", text: "对，它整体是偏运动一点的线条。我给你看一下侧面：车身不大，日常停车会很方便。轮毂是这种偏年轻的设计，整体看起来会比较干净利落。我现在走到车尾，你看一下尾部设计。" },
      { speaker: "customer", text: "后面也挺简单的。" },
      { speaker: "sales", text: "对，它就是走一个简约耐看的风格。我现在给你打开后备箱，你看一下空间。这个空间日常放行李、买东西是完全够用的，如果你平时不拉大件，其实已经很实用了。" },
      { speaker: "customer", text: "可以看看里面吗？" },
      { speaker: "sales", text: "可以，我现在上车给你看内饰。你现在看到的是中控这一块：一个大屏为主，基本没有实体按键，整体比较简洁。方向盘这边我给你拉近一点。" },
      { speaker: "customer", text: "屏幕看着还可以。" },
      { speaker: "sales", text: "对，这也是它的一个卖点。我给你演示一下语音控制，比如：打开空调。日常很多操作可以直接用语音完成，不用手动去点。" },
      { speaker: "customer", text: "座椅怎么样？" },
      { speaker: "sales", text: "我给你拍近一点。它这个座椅是偏舒适的，不是那种很硬的运动座椅。日常通勤坐久一点也不会太累。我现在给你看一下后排空间。像你平时自己用或者偶尔带人，这个空间是够用的。" },
      { speaker: "customer", text: "感觉还行。" },
      { speaker: "sales", text: "对，这台车整体就是够用加舒服加省钱。我这边可以再带你看细一点，比如：车机系统、储物空间、细节做工。你还有没有特别想看的地方？" },
      { speaker: "customer", text: "可以讲一下价格吗？" },
      { speaker: "sales", text: "可以。这台车现在主要就是10万级这个区间，具体要看你选的版本。我这边可以根据你刚刚的需求，帮你配一套最合适的版本给你算一下。" },
      { speaker: "customer", text: "可以。" },
      { speaker: "sales", text: "好。我等会把配置和价格详细整理一版发你，你看完如果OK，我们也可以帮你安排线下试驾或者直接下订。要不要我先加你联系方式，方便发给你？" },
    ],
  },
];

function extractSessionId(input: string): string {
  const trimmed = input.trim();
  // UUID pattern: 8-4-4-4-12
  const uuidMatch = trimmed.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  if (uuidMatch) return uuidMatch[0];
  // Plain UUID without join prefix
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) return trimmed;
  return "";
}

export default function TestPage() {
  const [inviteInput, setInviteInput] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [sessionStatus, setSessionStatus] = useState<"idle" | "checking" | "valid" | "invalid">("idle");
  const [sessionInfo, setSessionInfo] = useState<{ status: string; type: string } | null>(null);
  const [text, setText] = useState("");
  const [speaker, setSpeaker] = useState<"customer" | "sales">("customer");
  const [sendStatus, setSendStatus] = useState<"idle" | "sending" | "error">("idle");
  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [activePreset, setActivePreset] = useState<DialogueLine[] | null>(null);
  const [presetIndex, setPresetIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const autoPlayRef = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const presetIndexRef = useRef(0);

  const handleExtractSession = async () => {
    const id = extractSessionId(inviteInput);
    if (!id) {
      setSessionStatus("invalid");
      setSessionInfo(null);
      return;
    }
    setSessionId(id);
    setSessionStatus("checking");
    try {
      const data = await api.get<{ id: string; status: string; session_type: string }>(`/api/sessions/join/${id}`);
      setSessionInfo({ status: data.status, type: data.session_type });
      setSessionStatus("valid");
    } catch {
      setSessionStatus("invalid");
      setSessionInfo(null);
    }
  };

  const sendText = async (inputText: string, spk: string) => {
    if (!sessionId || !inputText.trim()) return;
    setSendStatus("sending");
    try {
      await api.post(`/api/sessions/${sessionId}/simulate-speech`, {
        text: inputText,
        speaker: spk,
      });
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
      setTranscript((prev) => [...prev, { speaker: spk as "sales" | "customer", text: inputText, time }]);
      setSendStatus("idle");
    } catch (err) {
      setSendStatus("error");
      setTimeout(() => setSendStatus("idle"), 2000);
    }
  };

  const handleSend = () => {
    if (!text.trim()) return;
    sendText(text, speaker);
    setText("");
  };

  const handleLoadPreset = (preset: DialogueLine[]) => {
    setActivePreset(preset);
    setPresetIndex(0);
    presetIndexRef.current = 0;
    setTranscript([]);
    if (autoPlay) { setAutoPlay(false); autoPlayRef.current = false; }
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  };

  const handleSendPresetLine = async () => {
    if (!activePreset || presetIndexRef.current >= activePreset.length) return;
    const line = activePreset[presetIndexRef.current];
    presetIndexRef.current += 1;
    setPresetIndex(presetIndexRef.current);
    await sendText(line.text, line.speaker);
  };

  const handleAutoPlay = () => {
    if (autoPlay) {
      setAutoPlay(false);
      autoPlayRef.current = false;
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    } else {
      if (!activePreset || presetIndexRef.current >= activePreset.length) return;
      setAutoPlay(true);
      autoPlayRef.current = true;
      const advance = async () => {
        if (!autoPlayRef.current) return;
        const idx = presetIndexRef.current;
        const line = activePreset?.[idx];
        if (!line || !autoPlayRef.current) { setAutoPlay(false); autoPlayRef.current = false; return; }
        presetIndexRef.current = idx + 1;
        setPresetIndex(idx + 1);
        await sendText(line.text, line.speaker);
      };
      advance();
      intervalRef.current = setInterval(advance, 3000);
    }
  };

  return (
    <div className="min-h-screen flex" style={{ background: "#0b1120", color: "#e2e8f0" }}>
      {/* Left panel */}
      <div className="w-80 border-r border-white/[0.04] flex flex-col shrink-0" style={{ background: "rgba(255,255,255,0.01)" }}>
        <div className="px-4 py-3 border-b border-white/[0.04]">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Headphones size={16} className="text-amber-400" />
            模拟客户发言
          </h2>
        </div>

        {/* Invite Link */}
        <div className="px-4 py-3 border-b border-white/[0.04]">
          <label className="text-[10px] text-white/20 uppercase tracking-wider mb-1.5 block">邀请链接 / 会话 ID</label>
          <div className="flex gap-1.5">
            <input
              value={inviteInput}
              onChange={(e) => { setInviteInput(e.target.value); setSessionStatus("idle"); }}
              onKeyDown={(e) => e.key === "Enter" && handleExtractSession()}
              placeholder="粘贴邀请链接或会话ID..."
              className="flex-1 px-2.5 py-1.5 rounded-lg text-xs bg-white/[0.02] border border-white/[0.06] placeholder-white/8 focus:outline-none focus:border-amber-500/30 transition-all font-mono"
            />
            <button
              onClick={handleExtractSession}
              disabled={!inviteInput.trim()}
              className="px-3 py-1.5 rounded-lg text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/15 disabled:opacity-30 transition-all font-medium flex items-center gap-1"
            >
              <Link size={12} />解析
            </button>
          </div>

          {/* Session status */}
          {sessionStatus === "checking" && (
            <div className="mt-2 flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/[0.02] border border-white/[0.04]">
              <Loader2 size={12} className="text-amber-400 animate-spin" />
              <span className="text-[10px] text-white/25">验证中...</span>
            </div>
          )}
          {sessionStatus === "valid" && sessionInfo && (
            <div className="mt-2 px-2.5 py-2 rounded-lg bg-emerald-500/[0.04] border border-emerald-500/10">
              <div className="flex items-center gap-1.5 mb-1">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span className="text-[10px] font-bold text-emerald-400">已连接</span>
              </div>
              <p className="text-[10px] text-white/25">
                状态: <span className="text-white/45">{sessionInfo.status === "active" ? "通话中" : sessionInfo.status}</span>
                {" · "}{sessionInfo.type === "video" ? "视频" : "语音"}
              </p>
              <p className="text-[9px] text-white/10 mt-0.5 font-mono truncate">{sessionId}</p>
            </div>
          )}
          {sessionStatus === "invalid" && (
            <div className="mt-2 flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-rose-500/[0.04] border border-rose-500/10">
              <WifiOff size={12} className="text-rose-400/60" />
              <span className="text-[10px] text-rose-400/70">无效链接或会话不存在</span>
            </div>
          )}
        </div>

        {/* Presets */}
        <div className="px-4 py-3 border-b border-white/[0.04] flex-1 overflow-y-auto">
          <label className="text-[10px] text-white/20 uppercase tracking-wider mb-2 block">预设对话脚本</label>
          <div className="space-y-1.5">
            {presets.map((p, i) => (
              <button
                key={i}
                onClick={() => handleLoadPreset(p.lines)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs border transition-all ${
                  activePreset === p.lines
                    ? "border-amber-500/30 bg-amber-500/[0.05] text-amber-100"
                    : "border-white/[0.04] hover:border-white/[0.08] text-white/40"
                }`}
              >
                <div className="font-medium">{p.label}</div>
                <div className="text-[10px] text-white/15 mt-0.5">{p.lines.length} 句对话</div>
              </button>
            ))}
          </div>
        </div>

        {/* Controls */}
        {activePreset && sessionStatus === "valid" && (
          <div className="px-4 py-3 border-t border-white/[0.04]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-white/20">进度 {presetIndex}/{activePreset.length}</span>
              <span className="text-[10px] text-white/10">间隔 3s</span>
            </div>
            <div className="w-full h-1 rounded-full bg-white/[0.04] mb-3">
              <div className="h-full rounded-full bg-amber-500/40 transition-all duration-300" style={{ width: `${(presetIndex / activePreset.length) * 100}%` }} />
            </div>
            <div className="flex gap-2">
              <button onClick={handleSendPresetLine} disabled={presetIndex >= activePreset.length}
                className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/15 disabled:opacity-30 transition-all font-medium">
                <Play size={12} />单步发送
              </button>
              <button onClick={handleAutoPlay}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs border transition-all font-medium ${
                  autoPlay ? "bg-rose-500/10 border-rose-500/20 text-rose-400" : "bg-white/[0.02] border-white/[0.06] text-white/30 hover:text-white/50"
                }`}>
                {autoPlay ? "停止" : "自动"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main area — Transcript */}
      <div className="flex-1 flex flex-col">
        {/* Manual input bar */}
        {sessionStatus === "valid" && (
          <div className="px-4 py-2.5 border-b border-white/[0.04] flex gap-2">
            <select value={speaker} onChange={(e) => setSpeaker(e.target.value as "customer" | "sales")}
              className="px-2.5 py-1.5 rounded-lg text-xs bg-white/[0.02] border border-white/[0.06] focus:outline-none focus:border-amber-500/30">
              <option value="customer">客户</option>
              <option value="sales">销售</option>
            </select>
            <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSend()}
              placeholder="手动输入模拟发言..."
              className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-white/[0.02] border border-white/[0.06] placeholder-white/8 focus:outline-none focus:border-amber-500/30 transition-all" />
            <button onClick={handleSend} disabled={sendStatus === "sending" || !text.trim()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/15 disabled:opacity-30 transition-all font-medium">
              {sendStatus === "sending" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}发送
            </button>
          </div>
        )}

        {/* Transcript panel */}
        <div className="flex-1 overflow-y-auto">
          {sessionStatus === "idle" && (
            <div className="py-24 text-center px-8">
              <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.04)" }}>
                <Link size={22} className="text-white/10" />
              </div>
              <p className="text-sm text-white/20 font-medium">粘贴邀请链接开始测试</p>
              <p className="text-[11px] text-white/8 mt-1.5 leading-relaxed max-w-xs mx-auto">
                支持粘贴完整的邀请链接或直接输入会话 ID，系统会自动解析
              </p>
            </div>
          )}

          {sessionStatus !== "idle" && sessionStatus !== "valid" && (
            <div className="py-24 text-center px-8">
              {sessionStatus === "checking" ? (
                <>
                  <Loader2 size={28} className="text-amber-400 animate-spin mx-auto mb-4" />
                  <p className="text-xs text-white/15">正在验证会话...</p>
                </>
              ) : sessionStatus === "invalid" ? (
                <>
                  <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-5" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.1)" }}>
                    <WifiOff size={22} className="text-rose-400/50" />
                  </div>
                  <p className="text-sm text-white/20 font-medium">无法连接到会话</p>
                  <p className="text-[11px] text-white/8 mt-1.5">请检查邀请链接是否正确，或会话是否仍然有效</p>
                </>
              ) : null}
            </div>
          )}

          {sessionStatus === "valid" && transcript.length === 0 && (
            <div className="py-20 text-center px-8">
              <MessageSquare size={28} className="text-white/4 mx-auto mb-4" />
              <p className="text-xs text-white/12">选择预设脚本或手动输入开始模拟发言</p>
              <p className="text-[10px] text-white/6 mt-1">对话内容将实时显示在此处</p>
            </div>
          )}

          {sessionStatus === "valid" && transcript.length > 0 && (
            <div className="px-4 py-3 space-y-3">
              {transcript.map((item, i) => {
                const isCustomer = item.speaker === "customer";
                return (
                  <div key={i} className={`flex gap-3 ${isCustomer ? "justify-start" : "justify-end"}`}>
                    <div className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                      isCustomer
                        ? "bg-white/[0.03] border border-white/[0.05] rounded-tl-md"
                        : "bg-amber-500/[0.04] border border-amber-500/10 rounded-tr-md"
                    }`}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                          isCustomer ? "bg-blue-500/10" : "bg-amber-500/10"
                        }`}>
                          {isCustomer
                            ? <User size={10} className="text-blue-400/60" />
                            : <Phone size={10} className="text-amber-400/60" />
                          }
                        </div>
                        <span className="text-[10px] font-medium text-white/35">
                          {isCustomer ? "客户" : "销售"}
                        </span>
                        <span className="text-[9px] text-white/10 ml-auto flex items-center gap-1">
                          <Clock size={9} />{item.time}
                        </span>
                      </div>
                      <p className="text-xs text-white/65 leading-relaxed">{item.text}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={(el) => el?.scrollIntoView({ behavior: "smooth" })} />
            </div>
          )}
        </div>

        {/* Status bar */}
        <div className="px-4 py-2 border-t border-white/[0.04] flex items-center gap-3">
          <div className="flex items-center gap-2">
            {sessionStatus === "valid" ? (
              <>
                <Wifi size={12} className="text-emerald-400/70" />
                <span className="text-[10px] text-emerald-400/70 font-medium">已连接</span>
              </>
            ) : sessionStatus === "invalid" ? (
              <>
                <WifiOff size={12} className="text-rose-400/60" />
                <span className="text-[10px] text-rose-400/60">未连接</span>
              </>
            ) : sessionStatus === "checking" ? (
              <>
                <Loader2 size={12} className="text-amber-400 animate-spin" />
                <span className="text-[10px] text-white/25">验证中</span>
              </>
            ) : (
              <>
                <div className="w-1.5 h-1.5 rounded-full bg-white/10" />
                <span className="text-[10px] text-white/15">等待链接</span>
              </>
            )}
          </div>
          <span className="text-[10px] text-white/8 ml-auto">
            {transcript.length > 0 ? `${transcript.length} 条对话` : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
