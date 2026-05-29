"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Search, BookOpen, Car, Sparkles, ArrowRight, Database, FileText } from "lucide-react";
import type { KnowledgeResult } from "@/types";

export default function KnowledgePage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<KnowledgeResult[]>([]);
  const [brands, setBrands] = useState<
    { id: string; name: string; type: string }[]
  >([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .get<{ id: string; name: string; type: string }[]>(
        "/api/knowledge/brands"
      )
      .then(setBrands)
      .catch(() => {});
  }, []);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await api.post<KnowledgeResult[]>(
        "/api/knowledge/search",
        { query, top_k: 5 }
      );
      setResults(res);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container space-y-4 animate-slide-up">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center"
          style={{
            background:
              "linear-gradient(135deg, rgba(91,141,239,0.12), rgba(91,141,239,0.03))",
            border: "1px solid rgba(91,141,239,0.08)",
          }}
        >
          <Database size={17} className="text-steel/60" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-white/85 tracking-tight">
            知识库
          </h1>
          <p className="text-[10px] text-white/18 tracking-wider">
            车型参数 · 卖点话术 · 竞品对比
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/12"
          />
          <input
            className="input-premium pl-10"
            placeholder="搜索车辆知识，如：宝马X5油耗、奥迪A6L配置..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
        </div>
        <Button onClick={handleSearch} disabled={loading} className="self-stretch sm:self-auto">
          {loading ? (
            <>
              <span className="w-3.5 h-3.5 rounded-full border-2 border-surface-200/30 border-t-surface animate-spin" />
              <span className="hidden sm:inline ml-1">搜索中</span>
            </>
          ) : (
            <>
              <Search size={14} /> <span className="hidden sm:inline">搜索</span>
            </>
          )}
        </Button>
      </div>

      {/* Brands */}
      <Card title="品牌库">
        {brands.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {brands.map((b) => (
              <button
                key={b.id}
                onClick={() => {
                  setQuery(b.name);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-medium transition-all duration-200 border"
                style={{
                  background: "rgba(255,255,255,0.015)",
                  borderColor: "rgba(255,255,255,0.04)",
                  color: "rgba(255,255,255,0.4)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "rgba(255,255,255,0.03)";
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)";
                  e.currentTarget.style.color = "rgba(255,255,255,0.65)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "rgba(255,255,255,0.015)";
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.04)";
                  e.currentTarget.style.color = "rgba(255,255,255,0.4)";
                }}
              >
                <Car size={11} />
                {b.name}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 justify-center py-6">
            <span className="w-3.5 h-3.5 rounded-full border-2 border-white/[0.04] border-t-white/12 animate-spin" />
            <span className="text-[11px] text-white/12">加载品牌数据...</span>
          </div>
        )}
      </Card>

      {/* Results */}
      {results.length > 0 && (
        <Card title="搜索结果">
          <div className="space-y-2.5">
            {results.map((r, i) => (
              <div
                key={i}
                className="rounded-xl p-4 transition-all duration-300 hover:bg-white/[0.02] animate-slide-up group"
                style={{
                  background: "rgba(255,255,255,0.012)",
                  border: "1px solid rgba(255,255,255,0.035)",
                  animationDelay: `${i * 60}ms`,
                }}
              >
                <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                  <FileText size={13} className="text-white/12 shrink-0" />
                  <h4 className="text-sm font-semibold text-white/70">
                    {r.title}
                  </h4>
                  <Badge variant="amber">{r.category}</Badge>
                  {r.relevance_score && (
                    <div className="flex items-center gap-1.5 sm:ml-auto">
                      <div className="w-12 sm:w-16 h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.05)" }}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${(r.relevance_score * 100).toFixed(0)}%`,
                            background: r.relevance_score > 0.7
                              ? "linear-gradient(90deg, #10b981, #34d399)"
                              : r.relevance_score > 0.4
                                ? "linear-gradient(90deg, #f0a500, #fbbf24)"
                                : "linear-gradient(90deg, #5b8def, #93c5fd)",
                          }}
                        />
                      </div>
                      <span className="text-[10px] text-white/18 tabular-nums font-medium">
                        {(r.relevance_score * 100).toFixed(0)}%
                      </span>
                    </div>
                  )}
                </div>
                <p className="text-xs text-white/35 leading-relaxed">
                  {r.content}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Empty state */}
      {results.length === 0 && !loading && (
        <Card>
          <div className="text-center py-12">
            <div
              className="w-16 h-16 rounded-2xl mx-auto mb-5 flex items-center justify-center"
              style={{
                background:
                  "linear-gradient(135deg, rgba(91,141,239,0.06), transparent)",
                border: "1px solid rgba(91,141,239,0.06)",
              }}
            >
              <BookOpen size={28} className="text-steel/25" />
            </div>
            <p className="text-sm text-white/15 font-medium mb-1">
              输入关键词搜索车辆知识
            </p>
            <p className="text-[11px] text-white/8">
              支持车型参数、卖点话术、竞品对比等查询
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
