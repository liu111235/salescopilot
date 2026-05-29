"use client";

import { useState, useCallback } from "react";
import {
  Car,
  Zap,
  Battery,
  Sofa,
  Cpu,
  Shield,
  Tag,
  GitCompare,
  type LucideIcon,
} from "lucide-react";

export interface ContentTopic {
  id: string;
  label: string;
  icon: string;
}

export interface VehicleContent {
  id: string;
  title: string;
  sections: { heading: string; body: string }[];
  key_specs: { label: string; value: string }[];
  summary: string;
  vehicle?: string;
  topic?: string;
  timestamp?: string;
}

export const contentTopics: ContentTopic[] = [
  { id: "exterior", label: "外观设计", icon: "car" },
  { id: "performance", label: "动力性能", icon: "zap" },
  { id: "range", label: "续航与能耗", icon: "battery" },
  { id: "interior", label: "内饰空间", icon: "sofa" },
  { id: "intelligence", label: "智能驾驶", icon: "cpu" },
  { id: "safety", label: "安全配置", icon: "shield" },
  { id: "price", label: "价格与权益", icon: "tag" },
  { id: "comparison", label: "竞品对比", icon: "git-compare" },
];

export const topicIcons: Record<string, LucideIcon> = {
  car: Car,
  zap: Zap,
  battery: Battery,
  sofa: Sofa,
  cpu: Cpu,
  shield: Shield,
  tag: Tag,
  "git-compare": GitCompare,
};

export function useContentPush() {
  const [generatedContent, setGeneratedContent] = useState<VehicleContent | null>(null);
  const [pushedContents, setPushedContents] = useState<VehicleContent[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const addPushedContent = useCallback((content: VehicleContent) => {
    setPushedContents((prev) =>
      prev.find((c) => c.id === content.id) ? prev : [...prev, content]
    );
  }, []);

  return {
    topics: contentTopics,
    generatedContent,
    setGeneratedContent,
    pushedContents,
    addPushedContent,
    isGenerating,
    setIsGenerating,
  };
}
