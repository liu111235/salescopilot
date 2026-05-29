"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/utils";
import {
  Plus,
  Search,
  Phone,
  User,
  Pencil,
  Trash2,
  CheckSquare,
  Square,
  X,
  MessageSquare,
  Users,
  ChevronRight,
} from "lucide-react";
import type { Customer } from "@/types";

const statusVariant: Record<string, "success" | "danger" | "amber" | "default"> =
  {
    purchased: "success",
    lost: "danger",
    negotiating: "amber",
    new: "default",
  };

const statusLabel: Record<string, string> = {
  purchased: "已成交",
  lost: "已流失",
  negotiating: "谈判中",
  new: "新客户",
};

const ALL_STATUSES = ["new", "negotiating", "purchased", "lost"];

export default function CustomersPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    intent_vehicle: "",
  });

  const isEditMode = editingId !== null;

  useEffect(() => {
    if (!isAuthenticated) return;
    loadCustomers();
  }, [isAuthenticated]);

  const loadCustomers = () => {
    api
      .get<Customer[]>("/api/customers?limit=200")
      .then(setCustomers)
      .catch(() => {});
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ name: "", phone: "", intent_vehicle: "" });
    setShowForm(true);
  };

  const openEdit = (c: Customer) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      phone: c.phone,
      intent_vehicle: c.intent_vehicle || "",
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    try {
      if (isEditMode && editingId) {
        const updated = await api.patch<Customer>(
          `/api/customers/${editingId}`,
          form
        );
        setCustomers((prev) =>
          prev.map((c) => (c.id === editingId ? updated : c))
        );
        setShowForm(false);
        setEditingId(null);
      } else {
        try {
          const existing = await api.get<Customer>(
            `/api/customers/by-phone/${encodeURIComponent(form.phone)}`
          );
          alert(`手机号 ${form.phone} 已存在客户"${existing.name}"，自动关联到已有客户`);
          setCustomers((prev) => {
            const idx = prev.findIndex((x) => x.id === existing.id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = existing;
              return copy;
            }
            return [existing, ...prev];
          });
        } catch {
          const c = await api.post<Customer>("/api/customers", form);
          setCustomers((prev) => [c, ...prev]);
        }
        setShowForm(false);
        setEditingId(null);
      }
    } catch (err) {
      alert("保存失败：" + (err instanceof Error ? err.message : "未知错误"));
    }
  };

  const handleDelete = async (c: Customer) => {
    if (!confirm(`确定要删除客户"${c.name}"吗？此操作不可撤销。`)) return;
    setDeleting(true);
    try {
      await api.delete(`/api/customers/${c.id}`);
      setCustomers((prev) => prev.filter((x) => x.id !== c.id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(c.id);
        return next;
      });
    } catch (err) {
      alert("删除失败：" + (err instanceof Error ? err.message : "未知错误"));
    } finally {
      setDeleting(false);
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    if (
      !confirm(
        `确定要删除选中的 ${selectedIds.size} 个客户吗？此操作不可撤销。`
      )
    )
      return;
    setDeleting(true);
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.delete(`/api/customers/${id}`);
      } catch {
        failed++;
      }
    }
    if (failed > 0) {
      alert(`${selectedIds.size - failed} 个删除成功，${failed} 个失败`);
    }
    setSelectedIds(new Set());
    loadCustomers();
    setDeleting(false);
  };

  const handleBatchStatus = async (status: string) => {
    if (selectedIds.size === 0) return;
    setDeleting(true);
    let failed = 0;
    for (const id of selectedIds) {
      try {
        await api.patch(`/api/customers/${id}`, { status });
      } catch {
        failed++;
      }
    }
    if (failed > 0) {
      alert(`${selectedIds.size - failed} 个更新成功，${failed} 个失败`);
    }
    setSelectedIds(new Set());
    loadCustomers();
    setDeleting(false);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    const filtered = customers.filter(filterFn);
    if (selectedIds.size === filtered.length && filtered.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((c) => c.id)));
    }
  };

  const handleStartSession = (c: Customer) => {
    const params = new URLSearchParams();
    params.set("customerId", c.id);
    params.set("customerName", c.name);
    params.set("customerPhone", c.phone);
    router.push(`/session?${params.toString()}`);
  };

  const filterFn = (c: Customer) => {
    if (!search) return true;
    return c.name.includes(search) || c.phone.includes(search);
  };

  const filtered = customers.filter(filterFn);
  const allSelected =
    filtered.length > 0 && selectedIds.size === filtered.length;

  const stats = {
    total: customers.length,
    newCount: customers.filter((c) => c.status === "new").length,
    negotiating: customers.filter((c) => c.status === "negotiating").length,
    purchased: customers.filter((c) => c.status === "purchased").length,
  };

  return (
    <div className="page-container space-y-4 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{
              background:
                "linear-gradient(135deg, rgba(240,165,0,0.12), rgba(240,165,0,0.03))",
              border: "1px solid rgba(240,165,0,0.08)",
            }}
          >
            <Users size={17} className="text-amber-400/60" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-white/85 tracking-tight">
              客户管理
            </h1>
            <p className="text-[10px] text-white/18 tracking-wider">
              {stats.total} 位客户 · {stats.purchased} 成交 · {stats.negotiating} 跟进中
            </p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selectedIds.size > 0 && (
            <>
              <Button size="sm" variant="danger" onClick={handleBatchDelete}>
                <Trash2 size={13} /> <span className="hidden sm:inline">删除 ({selectedIds.size})</span>
              </Button>
              <select
                onChange={(e) => {
                  if (e.target.value) handleBatchStatus(e.target.value);
                }}
                value=""
                className="h-8 px-2.5 rounded-lg text-[11px] font-medium transition-all duration-200 focus:outline-none"
                style={{
                  background: "rgba(255,255,255,0.025)",
                  border: "1px solid rgba(255,255,255,0.08)",
                  color: "rgba(255,255,255,0.5)",
                }}
              >
                <option value="" disabled>
                  批量改状态...
                </option>
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel[s] || s}
                  </option>
                ))}
              </select>
            </>
          )}
          <Button size="sm" onClick={openCreate}>
            <Plus size={14} /> <span className="hidden sm:inline">添加客户</span>
          </Button>
        </div>
      </div>

      {/* Form */}
      {showForm && (
        <div className="animate-scale-in">
          <Card title={isEditMode ? "编辑客户" : "新建客户"}>
            <div className="space-y-3">
              <Input
                label="姓名"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
              <Input
                label="手机号"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <Input
                label="意向车型"
                value={form.intent_vehicle}
                onChange={(e) =>
                  setForm({ ...form, intent_vehicle: e.target.value })
                }
              />
              <div className="flex gap-2 pt-1">
                <Button onClick={handleSave} disabled={deleting}>
                  {isEditMode ? "更新" : "保存"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    setEditingId(null);
                  }}
                >
                  取消
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Search & toolbar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/12"
          />
          <input
            className="input-premium pl-10"
            placeholder="搜索姓名或手机号..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {selectedIds.size > 0 && (
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs animate-scale-in"
            style={{
              background: "rgba(240,165,0,0.06)",
              border: "1px solid rgba(240,165,0,0.12)",
            }}
          >
            <button
              onClick={() => setSelectedIds(new Set())}
              className="p-0.5 rounded hover:bg-ruby/10 transition-colors"
            >
              <X size={13} className="text-white/30" />
            </button>
            <span className="text-white/35 text-[11px] font-medium">
              已选{" "}
              <span className="text-amber-400/80">{selectedIds.size}</span> 项
            </span>
          </div>
        )}
      </div>

      {/* Status quick filters */}
      <div className="flex items-center gap-1.5">
        {[
          { key: "", label: "全部", count: stats.total },
          { key: "new", label: "新客户", count: stats.newCount },
          { key: "negotiating", label: "谈判中", count: stats.negotiating },
          { key: "purchased", label: "已成交", count: stats.purchased },
          { key: "lost", label: "已流失", count: customers.filter((c) => c.status === "lost").length },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setSearch(f.key ? "" : "")}
            className="px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all duration-200 border border-transparent hover:border-white/[0.05] hover:bg-white/[0.02]"
            style={{ color: "rgba(255,255,255,0.35)" }}
          >
            {f.label}
            <span className="ml-1.5 text-white/12 tabular-nums">{f.count}</span>
          </button>
        ))}
      </div>

      {/* Customer list */}
      <Card>
        {customers.length > 0 ? (
          <div>
            {/* Select-all header */}
            <button
              onClick={toggleSelectAll}
              className="flex items-center gap-3 w-full pb-2.5 mb-1 border-b transition-colors hover:bg-transparent"
              style={{ borderColor: "rgba(255,255,255,0.025)" }}
            >
              <div className="p-0.5 ml-1">
                {allSelected ? (
                  <CheckSquare size={15} className="text-amber-400/60" />
                ) : (
                  <Square size={15} className="text-white/8" />
                )}
              </div>
              <span className="text-[10px] text-white/15 font-medium tracking-wider uppercase">
                {allSelected ? "取消全选" : "全选"}
              </span>
            </button>

            {filtered.map((c, i) => (
              <div
                key={c.id}
                className="group flex items-center justify-between py-3 px-1 rounded-xl transition-all duration-200 hover:bg-white/[0.015] cursor-pointer animate-slide-up"
                style={{ animationDelay: `${i * 30}ms` }}
                onClick={() => router.push(`/customers/${c.id}`)}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelect(c.id);
                    }}
                    className="p-0.5 rounded flex-shrink-0 transition-colors hover:bg-white/[0.03]"
                  >
                    {selectedIds.has(c.id) ? (
                      <CheckSquare size={15} className="text-amber-400/60" />
                    ) : (
                      <Square size={15} className="text-white/8 group-hover:text-white/14 transition-colors" />
                    )}
                  </button>
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-105"
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(240,165,0,0.1), rgba(240,165,0,0.02))",
                      border: "1px solid rgba(240,165,0,0.06)",
                    }}
                  >
                    <User size={15} className="text-amber-400/35" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white/70 truncate">
                        {c.name}
                      </span>
                      <Badge
                        variant={
                          statusVariant[c.status || "new"] || "default"
                        }
                      >
                        {statusLabel[c.status || "new"] || c.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-x-3 gap-y-0.5 mt-1 text-[11px] text-white/15 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Phone size={10} />
                        {c.phone}
                      </span>
                      {c.intent_vehicle && (
                        <span className="flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-amber-500/30" />
                          意向：{c.intent_vehicle}
                        </span>
                      )}
                      <span className="hidden sm:inline">{formatDateTime(c.updated_at)}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-0.5 flex-shrink-0 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity duration-200">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStartSession(c);
                    }}
                    className="p-1.5 rounded-lg transition-all duration-200 hover:bg-amber-400/10"
                    title="发起会话"
                  >
                    <MessageSquare size={13} className="text-amber-400/50" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openEdit(c);
                    }}
                    className="p-1.5 rounded-lg transition-all duration-200 hover:bg-white/[0.05]"
                    title="编辑"
                  >
                    <Pencil size={13} className="text-white/20" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(c);
                    }}
                    disabled={deleting}
                    className="p-1.5 rounded-lg transition-all duration-200 hover:bg-ruby/10 disabled:opacity-30"
                    title="删除"
                  >
                    <Trash2 size={13} className="text-ruby/35" />
                  </button>
                  <ChevronRight size={13} className="text-white/6 ml-1 hidden sm:block" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <div
              className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
              style={{
                background:
                  "linear-gradient(135deg, rgba(255,255,255,0.015), transparent)",
                border: "1px solid rgba(255,255,255,0.03)",
              }}
            >
              <Users size={24} className="text-white/6" />
            </div>
            <p className="text-sm text-white/12 font-medium">暂无客户数据</p>
            <p className="text-[11px] text-white/6 mt-1">
              点击右上角"添加客户"开始
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
