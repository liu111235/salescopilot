import { cn } from "@/lib/utils";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  title?: string;
  action?: React.ReactNode;
}

export function Card({ children, className, contentClassName, title, action }: CardProps) {
  return (
    <div className={cn("glass-card", className)}>
      {title && (
        <div className="px-5 py-3.5 border-b border-white/[0.04] flex items-center justify-between ambient-strip">
          <h3 className="text-xs font-semibold text-white/55 uppercase tracking-wider">
            {title}
          </h3>
          {action}
        </div>
      )}
      <div className={cn("p-4 sm:p-5", contentClassName)}>{children}</div>
    </div>
  );
}

const statColors = {
  amber: {
    bg: "rgba(240,165,0,0.05)",
    border: "rgba(240,165,0,0.1)",
    glow: "rgba(240,165,0,0.18)",
    text: "#f0a500",
  },
  emerald: {
    bg: "rgba(16,185,129,0.05)",
    border: "rgba(16,185,129,0.1)",
    glow: "rgba(16,185,129,0.15)",
    text: "#10b981",
  },
  steel: {
    bg: "rgba(91,141,239,0.05)",
    border: "rgba(91,141,239,0.1)",
    glow: "rgba(91,141,239,0.15)",
    text: "#5b8def",
  },
  ruby: {
    bg: "rgba(239,68,68,0.05)",
    border: "rgba(239,68,68,0.1)",
    glow: "rgba(239,68,68,0.15)",
    text: "#ef4444",
  },
};

export function StatCard({
  label,
  value,
  trend,
  color = "amber",
}: {
  label: string;
  value: string | number;
  trend?: string;
  color?: "amber" | "emerald" | "steel" | "ruby";
}) {
  const c = statColors[color];

  return (
    <div
      className="rounded-2xl p-4 relative overflow-hidden transition-all duration-300 hover:scale-[1.02] group"
      style={{
        background: `linear-gradient(135deg, ${c.bg} 0%, transparent 100%)`,
        border: `1px solid ${c.border}`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.015)`,
      }}
    >
      {/* Top glow line */}
      <div
        className="absolute top-0 left-4 right-4 h-px transition-opacity duration-300 opacity-60 group-hover:opacity-100"
        style={{
          background: `linear-gradient(90deg, transparent, ${c.glow}, transparent)`,
        }}
      />
      <div className="text-[10px] font-semibold opacity-50 text-white/45 uppercase tracking-widest">
        {label}
      </div>
      <div
        className="text-3xl font-bold mt-2 tracking-tight tabular-nums"
        style={{ color: c.text }}
      >
        {value}
      </div>
      {trend && (
        <div className="text-[10px] mt-1.5 text-white/20 font-medium tracking-wide">
          {trend}
        </div>
      )}
    </div>
  );
}
