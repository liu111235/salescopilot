"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import {
  LayoutDashboard,
  Video,
  Users,
  BookOpen,
  Settings,
  LogOut,
  Car,
  Sparkles,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "工作台", icon: LayoutDashboard },
  { href: "/session", label: "远程看车", icon: Video },
  { href: "/customers", label: "客户管理", icon: Users },
  { href: "/knowledge", label: "知识库", icon: BookOpen },
  { href: "/settings", label: "设置", icon: Settings },
];

export default function SalesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, logout, loading, isAuthenticated } = useAuth();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close mobile sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface" />
    );
  }

  if (!isAuthenticated) {
    if (typeof window !== "undefined") window.location.href = "/";
    return null;
  }

  const handleLogout = () => {
    logout();
    window.location.href = "/";
  };

  const currentLabel =
    NAV_ITEMS.find(
      (n) => pathname === n.href || pathname.startsWith(n.href + "/")
    )?.label || "SalesCopilot";

  return (
    <div className="min-h-screen flex bg-surface">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 lg:hidden"
          style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed on desktop, overlay drawer on mobile */}
      <aside
        className={cn(
          "w-56 flex flex-col fixed inset-y-0 left-0 z-40 border-r border-white/[0.03]",
          "transition-transform duration-300 ease-out",
          "max-lg:-translate-x-full",
          sidebarOpen && "max-lg:translate-x-0"
        )}
        style={{
          background: "linear-gradient(180deg, #0f141e 0%, #0c1019 100%)",
          boxShadow: "1px 0 0 rgba(255,255,255,0.015), inset -1px 0 0 rgba(255,255,255,0.008)",
        }}
      >
        {/* Logo */}
        <div className="h-14 flex items-center gap-2.5 px-4 border-b border-white/[0.03]">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{
              background: "linear-gradient(135deg, rgba(240,165,0,0.18) 0%, rgba(240,165,0,0.06) 100%)",
              boxShadow: "0 0 14px -5px rgba(240,165,0,0.25)",
            }}
          >
            <Car size={16} className="text-amber-400" />
          </div>
          <div className="min-w-0">
            <span className="font-semibold text-[11px] text-white/75 tracking-wide">
              SalesCopilot
            </span>
            <span className="block text-[9px] text-white/20 leading-none">
              CN Edition
            </span>
          </div>
          {/* Close button on mobile */}
          <button
            className="lg:hidden ml-auto p-1.5 rounded-lg hover:bg-white/[0.04] text-white/20"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-5 px-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 group relative",
                  active
                    ? "text-amber-300/90"
                    : "text-white/30 hover:text-white/55"
                )}
                style={
                  active
                    ? {
                        background:
                          "linear-gradient(135deg, rgba(240,165,0,0.08) 0%, rgba(240,165,0,0.02) 100%)",
                        boxShadow:
                          "inset 0 1px 0 rgba(240,165,0,0.05), 0 0 14px -6px rgba(240,165,0,0.1)",
                      }
                    : undefined
                }
              >
                {active && (
                  <div
                    className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full"
                    style={{
                      background: "linear-gradient(180deg, #f0a500 0%, rgba(240,165,0,0.2) 100%)",
                      boxShadow: "0 0 8px rgba(240,165,0,0.4)",
                    }}
                  />
                )}
                <item.icon
                  size={17}
                  className={cn(
                    "transition-colors duration-200 flex-shrink-0",
                    active
                      ? "text-amber-400/90"
                      : "text-white/15 group-hover:text-white/40"
                  )}
                />
                <span className="font-medium truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="border-t border-white/[0.03] p-3">
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2.5 w-full px-2 py-2 rounded-xl transition-colors hover:bg-white/[0.02]"
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0"
                style={{
                  background: "linear-gradient(135deg, rgba(240,165,0,0.18), rgba(240,165,0,0.06))",
                  color: "#f0a500",
                }}
              >
                {user?.full_name?.[0] || user?.username?.[0] || "U"}
              </div>
              <span className="flex-1 text-left text-[11px] text-white/45 truncate font-medium">
                {user?.full_name || user?.username}
              </span>
            </button>

            {userMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setUserMenuOpen(false)}
                />
                <div
                  className="absolute bottom-full left-0 right-0 mb-1 rounded-xl overflow-hidden z-20"
                  style={{
                    background: "#151a24",
                    border: "1px solid rgba(255,255,255,0.05)",
                    boxShadow:
                      "0 12px 32px rgba(0,0,0,0.7), 0 4px 12px rgba(0,0,0,0.5)",
                  }}
                >
                  <div className="px-3 py-2 text-[10px] text-white/20 uppercase tracking-widest font-semibold">
                    {user?.role === "admin"
                      ? "系统管理员"
                      : user?.role === "manager"
                        ? "销售经理"
                        : "销售顾问"}
                  </div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full px-3 py-2 text-[11px] text-ruby/70 hover:bg-ruby/5 transition-colors font-medium"
                  >
                    <LogOut size={13} />
                    退出登录
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <main className="flex-1 lg:ml-56">
        {/* Top bar */}
        <header
          className="h-14 border-b border-white/[0.03] flex items-center px-4 sm:px-6 sticky top-0 z-20"
          style={{
            background: "rgba(13, 17, 23, 0.82)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
          }}
        >
          {/* Hamburger — mobile only */}
          <button
            className="lg:hidden mr-3 p-1.5 -ml-1 rounded-lg hover:bg-white/[0.04] text-white/30"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu size={18} />
          </button>

          <h2 className="text-[11px] font-semibold text-white/30 uppercase tracking-widest truncate">
            {currentLabel}
          </h2>
          <div className="ml-auto flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <Sparkles size={11} className="text-amber-500/40 hidden sm:block" />
            <span className="text-[9px] text-white/15 tracking-widest font-semibold hidden sm:inline">
              AI ACTIVE
            </span>
            <span className="accent-dot-active accent-dot" />
          </div>
        </header>

        {/* Page content */}
        <div className="p-3 sm:p-4 lg:p-6">{children}</div>
      </main>
    </div>
  );
}
