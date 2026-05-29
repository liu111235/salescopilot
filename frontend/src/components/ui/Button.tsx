import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "outline";
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/40 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.97]";

  const variants = {
    primary:
      "bg-amber-500/90 text-surface-50 hover:bg-amber-400 shadow-glow-sm hover:shadow-glow",
    secondary:
      "bg-white/[0.04] text-white/65 hover:bg-white/[0.08] hover:text-white/85 border border-white/[0.06] hover:border-white/[0.1]",
    danger:
      "bg-ruby/12 text-ruby/90 border border-ruby/15 hover:bg-ruby/20 hover:border-ruby/25 hover:text-ruby",
    ghost:
      "bg-transparent text-white/45 hover:text-white/75 hover:bg-white/[0.03]",
    outline:
      "bg-transparent text-amber-400/80 border border-amber-500/20 hover:bg-amber-500/6 hover:border-amber-500/35 hover:text-amber-300",
  };

  const sizes = {
    sm: "text-xs px-3 py-1.5 gap-1.5",
    md: "text-sm px-4 py-2.5 gap-2",
    lg: "text-sm px-6 py-3 gap-2.5",
  };

  return (
    <button
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </button>
  );
}
