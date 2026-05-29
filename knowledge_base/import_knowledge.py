"""
SalesCopilot CN - 车辆知识库导入脚本
用法: python import_knowledge.py
功能:
  1. 从 seed_vehicles.sql 导入基础数据
  2. （可选）为 knowledge_entries 生成 embedding 向量
  3. 导入话术模板
"""

import os
import sys
import asyncio
from pathlib import Path

# 添加 backend 到 Python 路径
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.database import async_session


async def import_seed_data():
    """导入种子 SQL 数据"""
    seed_file = Path(__file__).parent / "seed_vehicles.sql"
    if not seed_file.exists():
        print(f"种子文件不存在: {seed_file}")
        return

    sql_content = seed_file.read_text(encoding="utf-8")

    async with async_session() as db:
        try:
            # 分割 SQL 语句并逐条执行
            statements = [s.strip() for s in sql_content.split(";") if s.strip() and not s.strip().startswith("--")]
            for stmt in statements:
                clean_stmt = stmt.strip()
                if clean_stmt:
                    await db.execute(text(clean_stmt + ";"))
            await db.commit()
            print(f"种子数据导入成功！共执行 {len(statements)} 条语句")
        except Exception as e:
            await db.rollback()
            print(f"导入失败: {e}")


async def generate_embeddings():
    """为知识条目生成 embedding 向量（需要 LLM API）"""
    print("Embedding 生成功能需要在 LLM API 可用时启用")
    # TODO: 调用 embedding API 为 knowledge_entries 生成向量
    # 示例：
    # from openai import AsyncOpenAI
    # client = AsyncOpenAI(api_key=..., base_url=...)
    # async with async_session() as db:
    #     result = await db.execute(select(KnowledgeEntry))
    #     entries = result.scalars().all()
    #     for entry in entries:
    #         resp = await client.embeddings.create(input=entry.content, model="text-embedding-ada-002")
    #         entry.embedding = resp.data[0].embedding
    #     await db.commit()


async def import_script_templates():
    """导入话术模板"""
    templates = [
        {
            "category": "opening",
            "title": "远程看车开场",
            "template": "您好，我是{dealer}的销售顾问{name}。感谢您关注{model}，今天花15分钟左右带您线上看一下这款车，过程中有什么问题随时问我。",
            "usage_stage": "opening",
            "tags": ["开场", "远程", "视频"],
        },
        {
            "category": "feature_intro",
            "title": "续航介绍话术",
            "template": "这款车的综合续航达到{range}公里，相当于从{from}开到{to}都不用充电。日常通勤的话，一周充一次就够了。",
            "usage_stage": "performance",
            "tags": ["续航", "充电"],
        },
        {
            "category": "objection_handling",
            "objection_type": "price",
            "title": "价格异议-价值法",
            "template": "我完全理解价格是重要考虑因素。不过买车不能只看车价，更要看综合用车成本。这款车五年下来，电费比油费能省大概{amount}万，加上保养也便宜很多，综合算下来其实更划算。",
            "usage_stage": "negotiation",
            "tags": ["价格", "异议", "价值"],
        },
        {
            "category": "closing",
            "title": "试驾邀约",
            "template": "参数聊了这么多，最重要的还是您亲自开一圈的感受。我们这周末有个试驾活动，您方便过来体验一下吗？我帮您预约个时间。",
            "usage_stage": "test_drive",
            "tags": ["试驾", "促单", "邀约"],
        },
    ]

    async with async_session() as db:
        try:
            from app.models.knowledge import ScriptTemplate
            for t in templates:
                template = ScriptTemplate(
                    category=t["category"],
                    objection_type=t.get("objection_type"),
                    title=t["title"],
                    template=t["template"],
                    usage_stage=t.get("usage_stage"),
                    tags=t.get("tags", []),
                )
                db.add(template)
            await db.commit()
            print(f"话术模板导入成功！共导入 {len(templates)} 条")
        except Exception as e:
            await db.rollback()
            print(f"话术导入失败: {e}")


async def main():
    print("=== SalesCopilot CN 知识库导入工具 ===")
    print()

    await import_seed_data()
    await import_script_templates()

    # 如果设置了 LLM API Key，生成 embedding
    # await generate_embeddings()

    print()
    print("导入完成！")


if __name__ == "__main__":
    asyncio.run(main())
