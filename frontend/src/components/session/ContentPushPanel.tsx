"use client";

import { useState } from "react";
import { Send, Check, ExternalLink, Loader2, ChevronDown } from "lucide-react";
import type { ContentTopic, VehicleContent } from "@/hooks/useContentPush";
import { topicIcons } from "@/hooks/useContentPush";

interface ContentPushPanelProps {
  topics: ContentTopic[];
  generatedContent: VehicleContent | null;
  isGenerating: boolean;
  onGenerate: (id: string, label: string) => void;
  onPush: (content: VehicleContent) => void;
  pushedContents: VehicleContent[];
}

export function ContentPushPanel({
  topics,
  generatedContent,
  isGenerating,
  onGenerate,
  onPush,
  pushedContents,
}: ContentPushPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pushedIds, setPushedIds] = useState<Set<string>>(new Set());

  const handlePush = (content: VehicleContent) => {
    onPush(content);
    setPushedIds((prev) => new Set(prev).add(content.id));
  };

  const IconFor = (iconName: string) => topicIcons[iconName] || ExternalLink;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.04]">
        <h3 className="text-xs font-semibold text-white/55 uppercase tracking-wider">
          推送内容给客户
        </h3>
        <p className="text-[10px] text-white/18 mt-0.5">
          AI 生成车辆数据，选择后推送
        </p>
      </div>

      {/* Topic selector */}
      <div className="px-3 py-3 border-b border-white/[0.04]">
        <p className="text-[10px] text-white/18 mb-2 px-1 uppercase tracking-widest font-semibold">
          选择话题
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {topics.map((topic) => {
            const Icon = IconFor(topic.icon);
            return (
              <button
                key={topic.id}
                onClick={() => onGenerate(topic.id, topic.label)}
                disabled={isGenerating}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs border border-white/[0.04] hover:border-amber-500/15 hover:bg-amber-500/[0.03] transition-all duration-200 disabled:opacity-40 text-left font-medium"
              >
                <Icon size={13} className="text-white/25 shrink-0" />
                <span className="text-white/45">{topic.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {isGenerating && (
          <div className="flex items-center gap-3 px-3 py-6 text-center justify-center">
            <Loader2 size={16} className="text-amber-400 animate-spin" />
            <span className="text-xs text-white/25 font-medium">AI 正在生成内容...</span>
          </div>
        )}

        {!isGenerating && generatedContent && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[10px] text-white/18 uppercase tracking-widest font-semibold">
                生成预览
              </p>
              {!pushedIds.has(generatedContent.id) ? (
                <button
                  onClick={() => handlePush(generatedContent)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] bg-amber-500/12 hover:bg-amber-500/20 text-amber-400 border border-amber-500/15 transition-all duration-200 font-semibold"
                >
                  <Send size={10} />
                  推送给客户
                </button>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-semibold">
                  <Check size={11} />
                  已推送
                </span>
              )}
            </div>

            <div
              className="rounded-xl p-3 border border-white/[0.05] space-y-3"
              style={{ background: "rgba(255,255,255,0.015)" }}
            >
              <h4 className="text-sm font-semibold text-white/75">
                {generatedContent.title}
              </h4>

              {generatedContent.key_specs?.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5">
                  {generatedContent.key_specs.map((spec, i) => (
                    <div
                      key={i}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.015] border border-white/[0.03]"
                    >
                      <p className="text-[9px] text-white/20 font-semibold tracking-wider uppercase">{spec.label}</p>
                      <p className="text-xs text-white/55 mt-0.5">{spec.value}</p>
                    </div>
                  ))}
                </div>
              )}

              {generatedContent.sections?.map((section, i) => (
                <div key={i} className="space-y-1">
                  <p className="text-[11px] font-semibold text-amber-400/60">
                    {section.heading}
                  </p>
                  <p className="text-xs text-white/35 leading-relaxed">
                    {section.body}
                  </p>
                </div>
              ))}

              {generatedContent.summary && (
                <p className="text-xs text-white/25 italic border-t border-white/[0.04] pt-2.5">
                  {generatedContent.summary}
                </p>
              )}
            </div>
          </div>
        )}

        {!isGenerating && !generatedContent && (
          <div className="py-8 text-center">
            <ExternalLink size={22} className="text-white/6 mx-auto mb-2" />
            <p className="text-[11px] text-white/12">
              点击上方话题
              <br />
              AI 将自动生成车辆内容
            </p>
          </div>
        )}

        {pushedContents.length > 0 && (
          <div className="mt-4 pt-3 border-t border-white/[0.04]">
            <p className="text-[10px] text-white/18 uppercase tracking-widest font-semibold mb-2">
              已推送记录
            </p>
            <div className="space-y-1">
              {pushedContents.map((content) => (
                <button
                  key={content.id}
                  onClick={() =>
                    setExpandedId(
                      expandedId === content.id ? null : content.id
                    )
                  }
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs hover:bg-white/[0.015] transition-all duration-200 text-left"
                >
                  <Check size={11} className="text-emerald-400/50 shrink-0" />
                  <span className="text-white/35 truncate font-medium">
                    {content.title}
                  </span>
                  <ChevronDown
                    size={11}
                    className={`text-white/15 ml-auto shrink-0 transition-transform duration-200 ${expandedId === content.id ? "rotate-180" : ""}`}
                  />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
