import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function emotionLabel(emotion: string): string {
  const labels: Record<string, string> = {
    interested: "感兴趣",
    hesitant: "犹豫",
    satisfied: "满意",
    confused: "疑惑",
    resistant: "抵触",
    indifferent: "不关心",
  };
  return labels[emotion] || emotion;
}

export function emotionColor(emotion: string): string {
  const colors: Record<string, string> = {
    interested: "text-emerald-400 bg-emerald-500/[0.08]",
    hesitant: "text-amber-400 bg-amber-500/[0.08]",
    satisfied: "text-steel-400 bg-steel-500/[0.08]",
    confused: "text-purple-400 bg-purple-500/[0.08]",
    resistant: "text-ruby-400 bg-ruby/[0.08]",
    indifferent: "text-white/30 bg-white/[0.04]",
  };
  return colors[emotion] || "text-white/30 bg-white/[0.04]";
}

export function purchaseLevelColor(level: string): string {
  const colors: Record<string, string> = {
    high: "text-emerald-400",
    medium: "text-amber-400",
    low: "text-ruby-400",
  };
  return colors[level] || "text-white/40";
}

export function stageLabel(stage: string): string {
  const labels: Record<string, string> = {
    opening: "开场暖场",
    exterior: "外观展示",
    interior: "内饰空间",
    performance: "动力性能",
    tech: "智能科技",
    test_drive: "试驾邀约",
    negotiation: "价格谈判",
  };
  return labels[stage] || stage;
}
