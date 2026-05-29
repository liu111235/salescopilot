import { cn } from "@/lib/utils";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({
  label,
  error,
  className,
  id,
  ...props
}: InputProps) {
  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-[10px] font-semibold text-white/35 mb-1.5 uppercase tracking-widest"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={cn(
          "input-premium",
          error
            ? "border-ruby/30 focus:border-ruby/40 focus:shadow-[0_0_0_3px_rgba(239,68,68,0.06)]"
            : "",
          className
        )}
        {...props}
      />
      {error && <p className="mt-1.5 text-[10px] text-ruby/70 font-medium">{error}</p>}
    </div>
  );
}
