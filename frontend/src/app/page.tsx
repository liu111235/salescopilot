"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Car, Sparkles, ArrowRight, Fingerprint } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.push("/dashboard");
    }
  }, [authLoading, isAuthenticated, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(username, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "登录失败");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="w-5 h-5 rounded-full border-2 border-amber-500/20 border-t-amber-400 animate-spin" />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden animate-fade-in"
      style={{
        background:
          "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(240,165,0,0.06), transparent 50%), radial-gradient(ellipse 50% 40% at 50% 100%, rgba(91,141,239,0.03), transparent 50%), #0d1117",
      }}
    >
      {/* Grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.012]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
        }}
      />

      {/* Animated ambient orbs */}
      <div
        className="absolute top-1/4 -left-32 w-[500px] h-[500px] rounded-full blur-[150px] pointer-events-none animate-ambient-drift"
        style={{ background: "rgba(240,165,0,0.03)" }}
      />
      <div
        className="absolute bottom-1/3 -right-32 w-[400px] h-[400px] rounded-full blur-[120px] pointer-events-none animate-ambient-drift"
        style={{
          background: "rgba(91,141,239,0.025)",
          animationDelay: "5s",
        }}
      />

      <div className="w-full max-w-md mx-4 relative z-10 animate-scale-in">
        {/* Brand mark */}
        <div className="text-center mb-10">
          <div
            className="inline-flex items-center justify-center w-[72px] h-[72px] rounded-2xl mb-6"
            style={{
              background:
                "linear-gradient(135deg, rgba(240,165,0,0.15) 0%, rgba(240,165,0,0.04) 100%)",
              boxShadow: "0 0 56px -16px rgba(240,165,0,0.3)",
              border: "1px solid rgba(240,165,0,0.1)",
            }}
          >
            <Car size={30} className="text-amber-400" />
          </div>
          <h1
            className="text-[28px] font-bold tracking-tight mb-2"
            style={{ color: "#ece4d5" }}
          >
            SalesCopilot
          </h1>
          <p className="text-white/20 text-xs tracking-widest uppercase">
            <Sparkles
              size={11}
              className="inline mr-2 text-amber-500/40"
            />
            AI 销售辅助系统
          </p>
        </div>

        {/* Login card */}
        <form
          onSubmit={handleLogin}
          className="rounded-2xl p-8 space-y-5 relative overflow-hidden"
          style={{
            background:
              "linear-gradient(160deg, rgba(24,29,40,0.85) 0%, rgba(16,20,30,0.95) 100%)",
            border: "1px solid rgba(255,255,255,0.06)",
            boxShadow:
              "0 4px 32px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.02)",
          }}
        >
          {/* Top accent */}
          <div
            className="absolute top-0 left-6 right-6 h-px"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(240,165,0,0.15) 30%, rgba(240,165,0,0.25) 50%, rgba(240,165,0,0.15) 70%, transparent)",
            }}
          />

          <div className="flex items-center gap-2.5 justify-center mb-2">
            <Fingerprint size={15} className="text-white/15" />
            <h2 className="text-xs font-semibold text-white/50 uppercase tracking-widest">
              身份验证
            </h2>
          </div>

          <div className="space-y-4">
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="输入用户名"
              required
              label="用户名"
            />

            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="输入密码"
              required
              label="密码"
            />
          </div>

          {error && (
            <div
              className="text-xs text-ruby/80 rounded-xl px-4 py-2.5"
              style={{
                background: "rgba(239,68,68,0.05)",
                border: "1px solid rgba(239,68,68,0.1)",
              }}
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full mt-2"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-surface/40 border-t-surface animate-spin" />
                验证中...
              </>
            ) : (
              <>
                进入系统
                <ArrowRight size={15} />
              </>
            )}
          </Button>

          <p className="text-[10px] text-white/12 text-center tracking-wider">
            演示账号：admin / sales01 · 密码：admin123
          </p>
        </form>

        <p className="text-center text-white/8 text-[10px] mt-8 tracking-widest uppercase">
          v1.0 · SalesCopilot CN
        </p>
      </div>
    </div>
  );
}
