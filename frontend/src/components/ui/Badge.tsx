import { cn } from "@/lib/utils";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "success" | "warning" | "danger" | "info" | "amber";
  className?: string;
}

const variantStyles = {
  default: {
    bg: "rgba(255,255,255,0.05)",
    text: "text-white/45",
    border: "border-white/[0.05]",
  },
  success: {
    bg: "rgba(16,185,129,0.08)",
    text: "text-emerald-400/90",
    border: "border-emerald-500/12",
  },
  warning: {
    bg: "rgba(240,165,0,0.08)",
    text: "text-amber-400/90",
    border: "border-amber-500/12",
  },
  danger: {
    bg: "rgba(239,68,68,0.08)",
    text: "text-ruby/85",
    border: "border-ruby/12",
  },
  info: {
    bg: "rgba(91,141,239,0.08)",
    text: "text-steel-400/90",
    border: "border-steel-500/12",
  },
  amber: {
    bg: "rgba(240,165,0,0.1)",
    text: "text-amber-300/90",
    border: "border-amber-500/20",
  },
};

export function Badge({
  children,
  variant = "default",
  className,
}: BadgeProps) {
  const s = variantStyles[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border tracking-wide",
        className
      )}
      style={{
        background: s.bg,
        color: s.text,
        borderColor: s.border,
      }}
    >
      {children}
    </span>
  );
}
