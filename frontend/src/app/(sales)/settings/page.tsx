"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import {
  Settings,
  Cpu,
  Mic,
  Check,
  AlertCircle,
  Eye,
  EyeOff,
  Zap,
  Radio,
  Sparkles,
  Brain,
  Cloud,
  Orbit,
  ChevronDown,
} from "lucide-react";

interface LLMSettings {
  deepseek_api_key: string;
  deepseek_base_url: string;
  qwen_api_key: string;
  qwen_base_url: string;
  glm_api_key: string;
  glm_base_url: string;
  spark_api_key: string;
  spark_api_secret: string;
  spark_app_id: string;
  spark_base_url: string;
  llm_default_provider: string;
  llm_default_model: string;
  custom_api_key: string;
  custom_base_url: string;
  custom_model: string;
  provider_presets: Record<string, { base_url: string; model: string }>;
}

interface STTSettings {
  stt_default_provider: string;
  alibaba_stt_access_key_id: string;
  alibaba_stt_access_key_secret: string;
  alibaba_stt_app_key: string;
  openai_stt_api_key: string;
  openai_stt_base_url: string;
  openai_stt_model: string;
  custom_stt_api_key: string;
  custom_stt_base_url: string;
  custom_stt_model: string;
  provider_presets: Record<string, { base_url: string; model: string }>;
}

const LLM_LABELS: Record<string, string> = {
  deepseek: "DeepSeek",
  qwen: "通义千问",
  glm: "智谱 GLM",
  spark: "讯飞星火",
  custom: "自定义",
};

const LLM_ORDER = ["deepseek", "qwen", "glm", "spark", "custom"];

const STT_LABELS: Record<string, string> = {
  alibaba: "阿里云 NLS",
  openai: "OpenAI Whisper",
  custom: "自定义",
};

const STT_ORDER = ["alibaba", "openai", "custom"];

// Brand accent colors per provider — subtle glows in the dark cockpit
const LLM_BRAND: Record<string, { accent: string; glow: string; icon: typeof Cpu }> = {
  deepseek: { accent: "#06b6d4", glow: "rgba(6,182,212,0.15)", icon: Brain },
  qwen: { accent: "#a855f7", glow: "rgba(168,85,247,0.15)", icon: Cloud },
  glm: { accent: "#3b82f6", glow: "rgba(59,130,246,0.15)", icon: Orbit },
  spark: { accent: "#f97316", glow: "rgba(249,115,22,0.15)", icon: Zap },
  custom: { accent: "#94a3b8", glow: "rgba(148,163,184,0.12)", icon: Settings },
};

const STT_BRAND: Record<string, { accent: string; glow: string; icon: typeof Cpu }> = {
  alibaba: { accent: "#f0a500", glow: "rgba(240,165,0,0.15)", icon: Radio },
  openai: { accent: "#10b981", glow: "rgba(16,185,129,0.15)", icon: Sparkles },
  custom: { accent: "#94a3b8", glow: "rgba(148,163,184,0.12)", icon: Settings },
};

export default function SettingsPage() {
  const { isAuthenticated } = useAuth();
  const [llmSettings, setLlmSettings] = useState<LLMSettings | null>(null);
  const [sttSettings, setSttSettings] = useState<STTSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingLlm, setSavingLlm] = useState(false);
  const [savingStt, setSavingStt] = useState(false);
  const [llmMsg, setLlmMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [sttMsg, setSttMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [expandedLlm, setExpandedLlm] = useState<string | null>(null);
  const [expandedStt, setExpandedStt] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    Promise.all([
      api.get<LLMSettings>("/api/settings/llm"),
      api.get<STTSettings>("/api/settings/stt"),
    ])
      .then(([llm, stt]) => {
        setLlmSettings(llm);
        setSttSettings(stt);
      })
      .catch(() => setLlmMsg({ type: "err", text: "加载设置失败" }))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const updateLlm = (key: string, value: string) => {
    setLlmSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const updateStt = (key: string, value: string) => {
    setSttSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSaveLlm = async () => {
    if (!llmSettings) return;
    setSavingLlm(true);
    setLlmMsg(null);
    try {
      const payload: Record<string, string> = {};
      for (const key of [
        "deepseek_api_key", "deepseek_base_url",
        "qwen_api_key", "qwen_base_url",
        "glm_api_key", "glm_base_url",
        "spark_api_key", "spark_api_secret", "spark_app_id", "spark_base_url",
        "llm_default_provider", "llm_default_model",
        "custom_api_key", "custom_base_url", "custom_model",
      ]) {
        if ((llmSettings as any)[key] !== undefined) {
          payload[key] = (llmSettings as any)[key];
        }
      }
      await api.put("/api/settings/llm", payload);
      setLlmMsg({ type: "ok", text: "大模型设置已保存" });
    } catch (err) {
      setLlmMsg({ type: "err", text: "保存失败：" + (err instanceof Error ? err.message : "未知错误") });
    } finally {
      setSavingLlm(false);
    }
  };

  const handleSaveStt = async () => {
    if (!sttSettings) return;
    setSavingStt(true);
    setSttMsg(null);
    try {
      const payload: Record<string, string> = {};
      for (const key of [
        "stt_default_provider",
        "alibaba_stt_access_key_id", "alibaba_stt_access_key_secret", "alibaba_stt_app_key",
        "openai_stt_api_key", "openai_stt_base_url", "openai_stt_model",
        "custom_stt_api_key", "custom_stt_base_url", "custom_stt_model",
      ]) {
        if ((sttSettings as any)[key] !== undefined) {
          payload[key] = (sttSettings as any)[key];
        }
      }
      await api.put("/api/settings/stt", payload);
      setSttMsg({ type: "ok", text: "语音识别设置已保存" });
    } catch (err) {
      setSttMsg({ type: "err", text: "保存失败：" + (err instanceof Error ? err.message : "未知错误") });
    } finally {
      setSavingStt(false);
    }
  };

  const handleSelectLlmProvider = (provider: string) => {
    if (!llmSettings) return;
    const preset = llmSettings.provider_presets?.[provider];
    updateLlm("llm_default_provider", provider);
    if (preset) {
      updateLlm("llm_default_model", preset.model);
    }
  };

  const handleSelectSttProvider = (provider: string) => {
    if (!sttSettings) return;
    const preset = sttSettings.provider_presets?.[provider];
    updateStt("stt_default_provider", provider);
    if (preset) {
      updateStt("openai_stt_model", preset.model);
    }
  };

  const toggleShowKey = (key: string) => {
    setShowKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!isAuthenticated) {
    return <p className="text-center py-12 text-white/30">请先登录</p>;
  }

  if (loading) {
    return <p className="text-center py-12 text-white/30">加载中...</p>;
  }

  if (!llmSettings || !sttSettings) {
    return <p className="text-center py-12 text-white/30">无法加载设置</p>;
  }

  const activeLlmProvider = llmSettings.llm_default_provider || "deepseek";
  const activeSttProvider = sttSettings.stt_default_provider || "alibaba";

  return (
    <div className="max-w-3xl mx-auto space-y-8 sm:space-y-10 pb-12 px-1 sm:px-0">
      {/* ============ PAGE HEADER ============ */}
      <div className="relative">
        <div className="flex items-center gap-4">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center relative"
            style={{
              background: "linear-gradient(135deg, rgba(240,165,0,0.18) 0%, rgba(240,165,0,0.04) 100%)",
              border: "1px solid rgba(240,165,0,0.15)",
              boxShadow: "0 0 20px -8px rgba(240,165,0,0.25)",
            }}
          >
            <Settings size={19} className="text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white/85 tracking-tight">
              API 设置
            </h1>
            <p className="text-xs text-white/25 mt-0.5">
              配置 AI 大模型与语音识别服务接口
            </p>
          </div>
        </div>
        {/* Subtle ambient line below header */}
        <div
          className="mt-5 h-px w-full"
          style={{
            background: "linear-gradient(90deg, rgba(240,165,0,0.12) 0%, transparent 50%)",
          }}
        />
      </div>

      {/* ==================== LLM SECTION ==================== */}
      <section className="space-y-6">
        {/* Section header */}
        <div className="flex items-center gap-3">
          <div
            className="w-1 h-5 rounded-full"
            style={{
              background: "linear-gradient(180deg, #f0a500 0%, rgba(240,165,0,0.2) 100%)",
              boxShadow: "0 0 8px rgba(240,165,0,0.4)",
            }}
          />
          <Cpu size={16} className="text-amber-400/70" />
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider">
            大模型 API
          </h2>
          <span className="text-[10px] text-white/15">LLM</span>
        </div>

        {/* Feedback message */}
        {llmMsg && (
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm ${
              llmMsg.type === "ok"
                ? "bg-emerald-500/6 border border-emerald-500/12 text-emerald-400/90"
                : "bg-ruby/6 border border-ruby/12 text-ruby/80"
            }`}
          >
            {llmMsg.type === "ok" ? <Check size={15} /> : <AlertCircle size={15} />}
            {llmMsg.text}
          </div>
        )}

        {/* Provider selector chips */}
        <div
          className="rounded-2xl p-4"
          style={{
            background: "linear-gradient(135deg, rgba(28,34,48,0.5) 0%, rgba(22,27,36,0.6) 100%)",
            border: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          <p className="text-[10px] text-white/25 uppercase tracking-wider mb-3 px-1">
            默认模型
          </p>
          <div className="flex flex-wrap gap-2">
            {LLM_ORDER.map((pid) => {
              const brand = LLM_BRAND[pid];
              const isActive = activeLlmProvider === pid;
              const Icon = brand.icon;
              return (
                <button
                  key={pid}
                  onClick={() => handleSelectLlmProvider(pid)}
                  className="group relative flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all duration-300"
                  style={
                    isActive
                      ? {
                          background: `linear-gradient(135deg, ${brand.glow} 0%, transparent 100%)`,
                          border: `1px solid ${brand.accent}40`,
                          color: brand.accent,
                          boxShadow: `0 0 16px -6px ${brand.accent}40`,
                        }
                      : {
                          background: "transparent",
                          border: "1px solid rgba(255,255,255,0.04)",
                          color: "rgba(255,255,255,0.35)",
                        }
                  }
                >
                  {isActive && (
                    <div
                      className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                      style={{
                        background: `radial-gradient(ellipse at center, ${brand.glow} 0%, transparent 70%)`,
                      }}
                    />
                  )}
                  <Icon size={15} className="relative z-10" />
                  <span className="relative z-10">{LLM_LABELS[pid]}</span>
                  {isActive && (
                    <div
                      className="relative z-10 w-1.5 h-1.5 rounded-full"
                      style={{
                        background: brand.accent,
                        boxShadow: `0 0 6px ${brand.accent}`,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Default model name */}
          <div className="mt-4 px-1">
            <Input
              label="模型名称"
              value={llmSettings.llm_default_model}
              onChange={(e) => updateLlm("llm_default_model", e.target.value)}
              placeholder="例如: deepseek-chat, spark-x, gpt-4o"
            />
          </div>
        </div>

        {/* Provider detail cards */}
        <div className="space-y-3">
          {LLM_ORDER.map((pid) => {
            const label = LLM_LABELS[pid] || pid;
            const isActive = activeLlmProvider === pid;
            const brand = LLM_BRAND[pid];
            const baseUrlKey = pid === "custom" ? "custom_base_url" : `${pid}_base_url`;
            const apiKeyKey = pid === "custom" ? "custom_api_key" : `${pid}_api_key`;
            const baseUrl = (llmSettings as any)[baseUrlKey] || "";
            const apiKey = (llmSettings as any)[apiKeyKey] || "";
            const preset = llmSettings.provider_presets?.[pid];
            const presetUrl = preset?.base_url || "";
            const isConfigured = !!apiKey;
            const Icon = brand.icon;

            const isExpanded = expandedLlm === pid;

            return (
              <div
                key={pid}
                className="rounded-2xl relative overflow-hidden transition-all duration-300"
                style={{
                  background: "linear-gradient(135deg, rgba(28,34,48,0.5) 0%, rgba(22,27,36,0.7) 100%)",
                  border: isActive
                    ? `1px solid ${brand.accent}25`
                    : "1px solid rgba(255,255,255,0.04)",
                  boxShadow: isActive
                    ? `inset 0 1px 0 rgba(255,255,255,0.02), 0 0 24px -10px ${brand.accent}20`
                    : "inset 0 1px 0 rgba(255,255,255,0.01)",
                }}
              >
                {/* Top accent line */}
                <div
                  className="absolute top-0 left-5 right-5 h-px"
                  style={{
                    background: isActive
                      ? `linear-gradient(90deg, transparent, ${brand.accent}60, ${brand.accent}40, transparent)`
                      : "linear-gradient(90deg, transparent, rgba(255,255,255,0.03), transparent)",
                  }}
                />

                {/* Card header — clickable */}
                <button
                  onClick={() => setExpandedLlm(isExpanded ? null : pid)}
                  className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${brand.glow} 0%, transparent 100%)`,
                        border: `1px solid ${brand.accent}20`,
                      }}
                    >
                      <Icon size={15} style={{ color: brand.accent }} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white/75 text-left">{label}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            background: isConfigured ? "#10b981" : "rgba(255,255,255,0.15)",
                            boxShadow: isConfigured
                              ? "0 0 5px rgba(16,185,129,0.5)"
                              : "none",
                          }}
                        />
                        <span className="text-[10px] text-white/20">
                          {isConfigured ? "已配置" : "未配置密钥"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isActive && (
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                        style={{
                          background: `${brand.accent}18`,
                          border: `1px solid ${brand.accent}30`,
                          color: brand.accent,
                        }}
                      >
                        当前使用
                      </span>
                    )}
                    <ChevronDown
                      size={16}
                      className="text-white/20 transition-transform duration-300"
                      style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}
                    />
                  </div>
                </button>

                {isExpanded && (
                <div className="px-5 pb-5 space-y-3">
                  {/* API Key */}
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Input
                        label="API Key"
                        type={showKeys[apiKeyKey] ? "text" : "password"}
                        value={apiKey}
                        onChange={(e) => updateLlm(apiKeyKey, e.target.value)}
                        placeholder={
                          pid === "spark"
                            ? "API Key（Key:Secret 格式）"
                            : "sk-..."
                        }
                      />
                    </div>
                    <button
                      onClick={() => toggleShowKey(apiKeyKey)}
                      className="p-2.5 rounded-xl border border-white/[0.06] hover:bg-white/[0.04] transition-colors"
                      style={{
                        background: showKeys[apiKeyKey]
                          ? `${brand.accent}12`
                          : "transparent",
                      }}
                    >
                      {showKeys[apiKeyKey] ? (
                        <EyeOff size={14} className="text-white/30" />
                      ) : (
                        <Eye size={14} className="text-white/30" />
                      )}
                    </button>
                  </div>

                  {/* Base URL */}
                  <Input
                    label="Base URL"
                    value={baseUrl}
                    onChange={(e) => updateLlm(baseUrlKey, e.target.value)}
                    placeholder={presetUrl || "https://api.openai.com/v1"}
                  />
                  {presetUrl && (
                    <p className="text-[10px] text-white/15">
                      默认: {presetUrl} — 留空则使用默认地址
                    </p>
                  )}

                  {/* Spark extra fields */}
                  {pid === "spark" && (
                    <div className="space-y-3 pt-1">
                      <div
                        className="h-px"
                        style={{
                          background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.04), transparent)",
                        }}
                      />
                      <Input
                        label="API Secret"
                        type={showKeys["spark_api_secret"] ? "text" : "password"}
                        value={llmSettings.spark_api_secret}
                        onChange={(e) => updateLlm("spark_api_secret", e.target.value)}
                        placeholder="讯飞星火 API Secret"
                      />
                      <Input
                        label="App ID"
                        value={llmSettings.spark_app_id}
                        onChange={(e) => updateLlm("spark_app_id", e.target.value)}
                        placeholder="讯飞星火 App ID"
                      />
                      <Input
                        label="Spark Base URL"
                        value={llmSettings.spark_base_url}
                        onChange={(e) => updateLlm("spark_base_url", e.target.value)}
                        placeholder="https://spark-api-open.xf-yun.com/v1"
                      />
                    </div>
                  )}

                  {/* Custom model name */}
                  {pid === "custom" && (
                    <Input
                      label="模型名称"
                      value={llmSettings.custom_model}
                      onChange={(e) => updateLlm("custom_model", e.target.value)}
                      placeholder="例如: gpt-4o, claude-3-opus, qwen2.5"
                    />
                  )}
                </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <Button onClick={handleSaveLlm} disabled={savingLlm} size="md">
            <Check size={15} />
            {savingLlm ? "保存中..." : "保存大模型设置"}
          </Button>
        </div>
      </section>

      {/* ==================== STT SECTION ==================== */}
      <section className="space-y-6">
        {/* Section divider */}
        <div
          className="h-px w-full"
          style={{
            background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.04) 30%, rgba(255,255,255,0.04) 70%, transparent)",
          }}
        />

        {/* Section header */}
        <div className="flex items-center gap-3">
          <div
            className="w-1 h-5 rounded-full"
            style={{
              background: "linear-gradient(180deg, #10b981 0%, rgba(16,185,129,0.2) 100%)",
              boxShadow: "0 0 8px rgba(16,185,129,0.4)",
            }}
          />
          <Mic size={16} className="text-emerald-400/70" />
          <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wider">
            语音识别 API
          </h2>
          <span className="text-[10px] text-white/15">STT</span>
        </div>

        {/* Feedback message */}
        {sttMsg && (
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm ${
              sttMsg.type === "ok"
                ? "bg-emerald-500/6 border border-emerald-500/12 text-emerald-400/90"
                : "bg-ruby/6 border border-ruby/12 text-ruby/80"
            }`}
          >
            {sttMsg.type === "ok" ? <Check size={15} /> : <AlertCircle size={15} />}
            {sttMsg.text}
          </div>
        )}

        {/* Provider selector chips */}
        <div
          className="rounded-2xl p-4"
          style={{
            background: "linear-gradient(135deg, rgba(28,34,48,0.5) 0%, rgba(22,27,36,0.6) 100%)",
            border: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          <p className="text-[10px] text-white/25 uppercase tracking-wider mb-3 px-1">
            默认语音识别服务
          </p>
          <div className="flex flex-wrap gap-2">
            {STT_ORDER.map((pid) => {
              const brand = STT_BRAND[pid];
              const isActive = activeSttProvider === pid;
              const Icon = brand.icon;
              return (
                <button
                  key={pid}
                  onClick={() => handleSelectSttProvider(pid)}
                  className="group relative flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all duration-300"
                  style={
                    isActive
                      ? {
                          background: `linear-gradient(135deg, ${brand.glow} 0%, transparent 100%)`,
                          border: `1px solid ${brand.accent}40`,
                          color: brand.accent,
                          boxShadow: `0 0 16px -6px ${brand.accent}40`,
                        }
                      : {
                          background: "transparent",
                          border: "1px solid rgba(255,255,255,0.04)",
                          color: "rgba(255,255,255,0.35)",
                        }
                  }
                >
                  {isActive && (
                    <div
                      className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                      style={{
                        background: `radial-gradient(ellipse at center, ${brand.glow} 0%, transparent 70%)`,
                      }}
                    />
                  )}
                  <Icon size={15} className="relative z-10" />
                  <span className="relative z-10">{STT_LABELS[pid]}</span>
                  {isActive && (
                    <div
                      className="relative z-10 w-1.5 h-1.5 rounded-full"
                      style={{
                        background: brand.accent,
                        boxShadow: `0 0 6px ${brand.accent}`,
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* STT provider detail cards */}
        <div className="space-y-3">
          {/* Alibaba NLS */}
          {(() => {
            const pid = "alibaba";
            const label = "阿里云 NLS";
            const isActive = activeSttProvider === pid;
            const brand = STT_BRAND[pid];
            const isConfigured = !!sttSettings.alibaba_stt_access_key_id;
            const Icon = brand.icon;
            const isExpanded = expandedStt === pid;
            return (
              <div
                className="rounded-2xl relative overflow-hidden transition-all duration-300"
                style={{
                  background: "linear-gradient(135deg, rgba(28,34,48,0.5) 0%, rgba(22,27,36,0.7) 100%)",
                  border: isActive
                    ? `1px solid ${brand.accent}25`
                    : "1px solid rgba(255,255,255,0.04)",
                  boxShadow: isActive
                    ? `inset 0 1px 0 rgba(255,255,255,0.02), 0 0 24px -10px ${brand.accent}20`
                    : "inset 0 1px 0 rgba(255,255,255,0.01)",
                }}
              >
                <div
                  className="absolute top-0 left-5 right-5 h-px"
                  style={{
                    background: isActive
                      ? `linear-gradient(90deg, transparent, ${brand.accent}60, ${brand.accent}40, transparent)`
                      : "linear-gradient(90deg, transparent, rgba(255,255,255,0.03), transparent)",
                  }}
                />
                <button
                  onClick={() => setExpandedStt(isExpanded ? null : pid)}
                  className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${brand.glow} 0%, transparent 100%)`,
                        border: `1px solid ${brand.accent}20`,
                      }}
                    >
                      <Icon size={15} style={{ color: brand.accent }} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white/75 text-left">{label}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            background: isConfigured ? "#10b981" : "rgba(255,255,255,0.15)",
                            boxShadow: isConfigured
                              ? "0 0 5px rgba(16,185,129,0.5)"
                              : "none",
                          }}
                        />
                        <span className="text-[10px] text-white/20">
                          {isConfigured ? "已配置" : "未配置密钥"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isActive && (
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                        style={{
                          background: `${brand.accent}18`,
                          border: `1px solid ${brand.accent}30`,
                          color: brand.accent,
                        }}
                      >
                        当前使用
                      </span>
                    )}
                    <ChevronDown
                      size={16}
                      className="text-white/20 transition-transform duration-300"
                      style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}
                    />
                  </div>
                </button>
                {isExpanded && (
                <div className="px-5 pb-5 space-y-3">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Input
                        label="Access Key ID"
                        type={showKeys["alibaba_stt_access_key_id"] ? "text" : "password"}
                        value={sttSettings.alibaba_stt_access_key_id}
                        onChange={(e) => updateStt("alibaba_stt_access_key_id", e.target.value)}
                        placeholder="LTAI5t..."
                      />
                    </div>
                    <button
                      onClick={() => toggleShowKey("alibaba_stt_access_key_id")}
                      className="p-2.5 rounded-xl border border-white/[0.06] hover:bg-white/[0.04] transition-colors"
                    >
                      {showKeys["alibaba_stt_access_key_id"] ? (
                        <EyeOff size={14} className="text-white/30" />
                      ) : (
                        <Eye size={14} className="text-white/30" />
                      )}
                    </button>
                  </div>
                  <Input
                    label="Access Key Secret"
                    type={showKeys["alibaba_stt_access_key_secret"] ? "text" : "password"}
                    value={sttSettings.alibaba_stt_access_key_secret}
                    onChange={(e) => updateStt("alibaba_stt_access_key_secret", e.target.value)}
                    placeholder="阿里云 Access Key Secret"
                  />
                  <Input
                    label="App Key"
                    value={sttSettings.alibaba_stt_app_key}
                    onChange={(e) => updateStt("alibaba_stt_app_key", e.target.value)}
                    placeholder="NLS 项目 App Key"
                  />
                </div>
                )}
              </div>
            );
          })()}

          {/* OpenAI Whisper */}
          {(() => {
            const pid = "openai";
            const label = "OpenAI Whisper";
            const isActive = activeSttProvider === pid;
            const brand = STT_BRAND[pid];
            const isConfigured = !!sttSettings.openai_stt_api_key;
            const Icon = brand.icon;
            const isExpanded = expandedStt === pid;
            return (
              <div
                className="rounded-2xl relative overflow-hidden transition-all duration-300"
                style={{
                  background: "linear-gradient(135deg, rgba(28,34,48,0.5) 0%, rgba(22,27,36,0.7) 100%)",
                  border: isActive
                    ? `1px solid ${brand.accent}25`
                    : "1px solid rgba(255,255,255,0.04)",
                  boxShadow: isActive
                    ? `inset 0 1px 0 rgba(255,255,255,0.02), 0 0 24px -10px ${brand.accent}20`
                    : "inset 0 1px 0 rgba(255,255,255,0.01)",
                }}
              >
                <div
                  className="absolute top-0 left-5 right-5 h-px"
                  style={{
                    background: isActive
                      ? `linear-gradient(90deg, transparent, ${brand.accent}60, ${brand.accent}40, transparent)`
                      : "linear-gradient(90deg, transparent, rgba(255,255,255,0.03), transparent)",
                  }}
                />
                <button
                  onClick={() => setExpandedStt(isExpanded ? null : pid)}
                  className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${brand.glow} 0%, transparent 100%)`,
                        border: `1px solid ${brand.accent}20`,
                      }}
                    >
                      <Icon size={15} style={{ color: brand.accent }} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white/75 text-left">{label}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            background: isConfigured ? "#10b981" : "rgba(255,255,255,0.15)",
                            boxShadow: isConfigured
                              ? "0 0 5px rgba(16,185,129,0.5)"
                              : "none",
                          }}
                        />
                        <span className="text-[10px] text-white/20">
                          {isConfigured ? "已配置" : "未配置密钥"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isActive && (
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                        style={{
                          background: `${brand.accent}18`,
                          border: `1px solid ${brand.accent}30`,
                          color: brand.accent,
                        }}
                      >
                        当前使用
                      </span>
                    )}
                    <ChevronDown
                      size={16}
                      className="text-white/20 transition-transform duration-300"
                      style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}
                    />
                  </div>
                </button>
                {isExpanded && (
                <div className="px-5 pb-5 space-y-3">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Input
                        label="API Key"
                        type={showKeys["openai_stt_api_key"] ? "text" : "password"}
                        value={sttSettings.openai_stt_api_key}
                        onChange={(e) => updateStt("openai_stt_api_key", e.target.value)}
                        placeholder="sk-..."
                      />
                    </div>
                    <button
                      onClick={() => toggleShowKey("openai_stt_api_key")}
                      className="p-2.5 rounded-xl border border-white/[0.06] hover:bg-white/[0.04] transition-colors"
                    >
                      {showKeys["openai_stt_api_key"] ? (
                        <EyeOff size={14} className="text-white/30" />
                      ) : (
                        <Eye size={14} className="text-white/30" />
                      )}
                    </button>
                  </div>
                  <Input
                    label="Base URL"
                    value={sttSettings.openai_stt_base_url}
                    onChange={(e) => updateStt("openai_stt_base_url", e.target.value)}
                    placeholder="https://api.openai.com/v1"
                  />
                  <Input
                    label="模型名称"
                    value={sttSettings.openai_stt_model}
                    onChange={(e) => updateStt("openai_stt_model", e.target.value)}
                    placeholder="whisper-1"
                  />
                </div>
                )}
              </div>
            );
          })()}

          {/* Custom STT */}
          {(() => {
            const pid = "custom";
            const label = "自定义";
            const isActive = activeSttProvider === pid;
            const brand = STT_BRAND[pid];
            const isConfigured = !!sttSettings.custom_stt_api_key;
            const Icon = brand.icon;
            const isExpanded = expandedStt === pid;
            return (
              <div
                className="rounded-2xl relative overflow-hidden transition-all duration-300"
                style={{
                  background: "linear-gradient(135deg, rgba(28,34,48,0.5) 0%, rgba(22,27,36,0.7) 100%)",
                  border: isActive
                    ? `1px solid ${brand.accent}25`
                    : "1px solid rgba(255,255,255,0.04)",
                  boxShadow: isActive
                    ? `inset 0 1px 0 rgba(255,255,255,0.02), 0 0 24px -10px ${brand.accent}20`
                    : "inset 0 1px 0 rgba(255,255,255,0.01)",
                }}
              >
                <div
                  className="absolute top-0 left-5 right-5 h-px"
                  style={{
                    background: isActive
                      ? `linear-gradient(90deg, transparent, ${brand.accent}60, ${brand.accent}40, transparent)`
                      : "linear-gradient(90deg, transparent, rgba(255,255,255,0.03), transparent)",
                  }}
                />
                <button
                  onClick={() => setExpandedStt(isExpanded ? null : pid)}
                  className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${brand.glow} 0%, transparent 100%)`,
                        border: `1px solid ${brand.accent}20`,
                      }}
                    >
                      <Icon size={15} style={{ color: brand.accent }} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white/75 text-left">{label}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div
                          className="w-1.5 h-1.5 rounded-full"
                          style={{
                            background: isConfigured ? "#10b981" : "rgba(255,255,255,0.15)",
                            boxShadow: isConfigured
                              ? "0 0 5px rgba(16,185,129,0.5)"
                              : "none",
                          }}
                        />
                        <span className="text-[10px] text-white/20">
                          {isConfigured ? "已配置" : "未配置密钥"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isActive && (
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                        style={{
                          background: `${brand.accent}18`,
                          border: `1px solid ${brand.accent}30`,
                          color: brand.accent,
                        }}
                      >
                        当前使用
                      </span>
                    )}
                    <ChevronDown
                      size={16}
                      className="text-white/20 transition-transform duration-300"
                      style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}
                    />
                  </div>
                </button>
                {isExpanded && (
                <div className="px-5 pb-5 space-y-3">
                  <div className="flex gap-2 items-end">
                    <div className="flex-1">
                      <Input
                        label="API Key"
                        type={showKeys["custom_stt_api_key"] ? "text" : "password"}
                        value={sttSettings.custom_stt_api_key}
                        onChange={(e) => updateStt("custom_stt_api_key", e.target.value)}
                        placeholder="sk-..."
                      />
                    </div>
                    <button
                      onClick={() => toggleShowKey("custom_stt_api_key")}
                      className="p-2.5 rounded-xl border border-white/[0.06] hover:bg-white/[0.04] transition-colors"
                    >
                      {showKeys["custom_stt_api_key"] ? (
                        <EyeOff size={14} className="text-white/30" />
                      ) : (
                        <Eye size={14} className="text-white/30" />
                      )}
                    </button>
                  </div>
                  <Input
                    label="Base URL"
                    value={sttSettings.custom_stt_base_url}
                    onChange={(e) => updateStt("custom_stt_base_url", e.target.value)}
                    placeholder="https://api.openai.com/v1"
                  />
                  <Input
                    label="模型名称"
                    value={sttSettings.custom_stt_model}
                    onChange={(e) => updateStt("custom_stt_model", e.target.value)}
                    placeholder="例如: whisper-1, sensevoice"
                  />
                </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Save button */}
        <div className="flex justify-end">
          <Button onClick={handleSaveStt} disabled={savingStt} size="md">
            <Check size={15} />
            {savingStt ? "保存中..." : "保存语音识别设置"}
          </Button>
        </div>
      </section>
    </div>
  );
}
