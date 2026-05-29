from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.database import async_session
from app.schemas.knowledge import KnowledgeSearchResult


class RAGRetriever:
    """RAG 向量检索器 — 从知识库中检索最相关的车辆知识"""

    def __init__(self):
        self.cache: dict[str, list[dict]] = {}  # 简单内存缓存

    async def retrieve(self, query: str, top_k: int = 3, category: str | None = None) -> list[dict]:
        """基于关键词检索知识库"""
        cache_key = f"{query}:{top_k}:{category}"
        if cache_key in self.cache:
            return self.cache[cache_key]

        search_sql = """
            SELECT
                ke.id, ke.title, ke.content, ke.category,
                ts_rank(to_tsvector('simple', ke.content), plainto_tsquery('simple', :query)) AS relevance,
                vm.name AS model_name, vb.name AS brand_name
            FROM knowledge_entries ke
            LEFT JOIN vehicle_models vm ON ke.model_id = vm.id
            LEFT JOIN vehicle_brands vb ON vm.brand_id = vb.id
            WHERE to_tsvector('simple', ke.content) @@ plainto_tsquery('simple', :query)
        """
        params = {"query": query}
        if category:
            search_sql += " AND ke.category = :category"
            params["category"] = category
        search_sql += " ORDER BY relevance DESC LIMIT :limit"
        params["limit"] = top_k

        try:
            async with async_session() as db:
                result = await db.execute(text(search_sql), params)
                rows = result.fetchall()

                results = [
                    {
                        "id": str(row.id),
                        "title": row.title,
                        "content": row.content[:300],
                        "category": row.category,
                        "relevance_score": round(float(row.relevance), 4),
                        "model_name": row.model_name,
                        "brand_name": row.brand_name,
                    }
                    for row in rows
                ]
                self.cache[cache_key] = results
                return results
        except Exception:
            return []

    async def retrieve_by_embedding(self, embedding: list[float], top_k: int = 3) -> list[dict]:
        """基于向量相似度检索（需要 pgvector embedding）"""
        if not embedding:
            return []

        vector_str = f"[{','.join(str(e) for e in embedding)}]"
        sql = """
            SELECT
                ke.id, ke.title, ke.content, ke.category,
                1 - (embedding <=> :vector::vector) AS similarity,
                vm.name AS model_name, vb.name AS brand_name
            FROM knowledge_entries ke
            LEFT JOIN vehicle_models vm ON ke.model_id = vm.id
            LEFT JOIN vehicle_brands vb ON vm.brand_id = vb.id
            WHERE ke.embedding IS NOT NULL
            ORDER BY embedding <=> :vector::vector
            LIMIT :limit
        """

        try:
            async with async_session() as db:
                result = await db.execute(text(sql), {"vector": vector_str, "limit": top_k})
                rows = result.fetchall()
                return [
                    {
                        "id": str(row.id),
                        "title": row.title,
                        "content": row.content[:300],
                        "category": row.category,
                        "relevance_score": round(float(row.similarity), 4),
                        "model_name": row.model_name,
                        "brand_name": row.brand_name,
                    }
                    for row in rows
                ]
        except Exception:
            return []
