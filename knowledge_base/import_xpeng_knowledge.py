"""
小鹏汽车知识库导入脚本
1. 导入 seed_vehicles.sql (品牌 + 车型基础数据)
2. 补充知识库中出现的新车型 (GX, P7+, G7, G9, MONA M03)
3. 将 markdown 文件导入为 knowledge_entries
"""
import os
import sys
import re
import asyncio
from pathlib import Path

# 容器中 backend 代码在 /app，本地在 ../backend
_backend_path = str(Path(__file__).parent.parent / "backend")
if not Path(_backend_path).exists():
    _backend_path = str(Path(__file__).parent.parent)  # 容器内路径
sys.path.insert(0, _backend_path)

from sqlalchemy import text, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.database import async_session
from app.models.knowledge import VehicleBrand, VehicleModel, KnowledgeEntry


XPENG_BRAND_ID = "a0000000-0000-0000-0000-000000000005"

# 小鹏新车型（不在 seed_vehicles.sql 中的）
NEW_XPENG_MODELS = [
    {"name": "GX", "series": "GX", "year": 2026, "price_range": "26.98-34.98万", "vehicle_type": "suv", "energy_type": "ev"},
    {"name": "P7+", "series": "P7", "year": 2026, "price_range": "18.68-19.88万", "vehicle_type": "sedan", "energy_type": "ev"},
    {"name": "G7", "series": "G7", "year": 2026, "price_range": "19.58-20.58万", "vehicle_type": "suv", "energy_type": "ev"},
    {"name": "G9", "series": "G9", "year": 2026, "price_range": "24.88-27.88万", "vehicle_type": "suv", "energy_type": "ev"},
    {"name": "MONA M03", "series": "MONA", "year": 2026, "price_range": "11.98-15.18万", "vehicle_type": "sedan", "energy_type": "ev"},
]

# Markdown 文件 → (category, model_id=None 表全局知识)
KNOWLEDGE_FILES = [
    # (文件名, category, 关联车型名或None)
    ("01_品牌概览.md", "brand_overview", None),
    ("02_全系车型总览.md", "lineup", None),
    ("03_车型详情_GX.md", "spec", "GX"),
    ("04_车型详情_P7+.md", "spec", "P7+"),
    ("05_车型详情_G7.md", "spec", "G7"),
    ("06_车型详情_G6.md", "spec", "G6"),
    ("07_车型详情_G9.md", "spec", "G9"),
    ("08_车型详情_MONA_M03.md", "spec", "MONA M03"),
    ("09_核心技术.md", "tech", None),
    ("10_竞品对比.md", "comparison", None),
    ("11_智能驾驶.md", "smart_driving", None),
    ("12_飞行汽车与机器人.md", "future_tech", None),
    ("13_销售与服务.md", "sales_service", None),
    ("14_常见问题FAQ.md", "faq", None),
    ("15_价格大全.md", "pricing", None),
]


def extract_title_and_keywords(content: str, filename: str):
    """从 markdown 提取标题和关键词"""
    lines = content.strip().split("\n")
    title = filename.replace(".md", "").replace("_", " ")
    # 找第一个 # 标题
    for line in lines:
        if line.startswith("# "):
            title = line[2:].strip()
            break

    # 从内容提取关键词
    keywords = set()
    kw_patterns = {
        "续航": ["续航", "电池", "充电", "能耗", "增程"],
        "智能驾驶": ["智驾", "XNGP", "NGP", "VLA", "辅助驾驶", "自动驾驶", "图灵"],
        "空间": ["空间", "座椅", "后备箱", "轴距", "尺寸"],
        "价格": ["价格", "万", "指导价", "售价", "性价比"],
        "性能": ["加速", "功率", "扭矩", "电机", "风阻", "零百"],
        "安全": ["安全", "碰撞", "气囊", "AEB"],
        "技术": ["架构", "平台", "SEPA", "800V", "碳化硅"],
        "竞品": ["竞品", "对比", "vs", "特斯拉", "蔚来", "理想", "比亚迪", "小米"],
        "服务": ["服务", "售后", "质保", "保养", "充电网络"],
        "品牌": ["小鹏", "XPeng", "何小鹏", "品牌"],
    }
    for cat, words in kw_patterns.items():
        for w in words:
            if w.lower() in content.lower():
                keywords.add(w)

    return title, list(keywords)[:10]


async def import_seed_sql():
    """Step 1: 导入 seed_vehicles.sql"""
    seed_file = Path(__file__).parent / "seed_vehicles.sql"
    if not seed_file.exists():
        print(f"[SKIP] 种子文件不存在: {seed_file}")
        return
    sql_content = seed_file.read_text(encoding="utf-8")
    async with async_session() as db:
        try:
            statements = [s.strip() for s in sql_content.split(";") if s.strip() and not s.strip().startswith("--")]
            count = 0
            for stmt in statements:
                clean = stmt.strip()
                if clean:
                    await db.execute(text(clean + ";"))
                    count += 1
            await db.commit()
            print(f"[OK] 种子数据导入完成 ({count} 条SQL)")
        except Exception as e:
            await db.rollback()
            print(f"[FAIL] 种子数据导入失败: {e}")
            raise


async def add_xpeng_models():
    """Step 2: 补充知识库中出现的新车型"""
    async with async_session() as db:
        # 确认小鹏品牌存在
        brand = await db.get(VehicleBrand, XPENG_BRAND_ID)
        if not brand:
            print("[FAIL] 小鹏品牌不存在，请先导入 seed_vehicles.sql")
            return

        # 获取已有车型名
        result = await db.execute(
            select(VehicleModel.name).where(VehicleModel.brand_id == XPENG_BRAND_ID)
        )
        existing = set(r[0] for r in result.all())
        added = 0
        for m in NEW_XPENG_MODELS:
            if m["name"] not in existing:
                model = VehicleModel(brand_id=XPENG_BRAND_ID, **m)
                db.add(model)
                added += 1
                print(f"  + 新增车型: {m['name']} ({m['price_range']})")
            else:
                print(f"  = 已存在: {m['name']}")
        await db.commit()
        print(f"[OK] 小鹏车型补充完成 (新增 {added})")


async def import_markdown_files():
    """Step 3: 导入 markdown 知识条目"""
    kb_dir = Path(__file__).parent / "小鹏汽车知识库"
    if not kb_dir.exists():
        print(f"[FAIL] 知识库目录不存在: {kb_dir}")
        return

    async with async_session() as db:
        # 获取小鹏车型名→ID 映射
        result = await db.execute(
            select(VehicleModel.id, VehicleModel.name).where(
                VehicleModel.brand_id == XPENG_BRAND_ID
            )
        )
        model_map = {r[1]: r[0] for r in result.all()}
        print(f"  车型映射: {list(model_map.keys())}")

        imported = 0
        for filename, category, model_name in KNOWLEDGE_FILES:
            filepath = kb_dir / filename
            if not filepath.exists():
                print(f"  [SKIP] 文件不存在: {filename}")
                continue

            content = filepath.read_text(encoding="utf-8")
            title, keywords = extract_title_and_keywords(content, filename)

            model_id = model_map.get(model_name) if model_name else None

            # 检查是否已存在
            check = await db.execute(
                select(KnowledgeEntry).where(
                    KnowledgeEntry.title == title,
                    KnowledgeEntry.source == f"小鹏汽车知识库/{filename}",
                )
            )
            if check.scalar_one_or_none():
                print(f"  = 已存在: {title}")
                continue

            entry = KnowledgeEntry(
                model_id=model_id,
                category=category,
                title=title,
                content=content,
                keywords=keywords,
                source=f"小鹏汽车知识库/{filename}",
            )
            db.add(entry)
            imported += 1
            model_label = f" → {model_name}" if model_name else ""
            print(f"  + {title} [{category}]{model_label}")

        await db.commit()
        print(f"[OK] 知识条目导入完成 (新增 {imported})")


async def main():
    print("=== 小鹏汽车知识库导入 ===\n")

    print("[1/3] 导入品牌与车型种子数据...")
    await import_seed_sql()

    print("\n[2/3] 补充小鹏新车型...")
    await add_xpeng_models()

    print("\n[3/3] 导入知识库 Markdown 文件...")
    await import_markdown_files()

    print("\n导入完成！")


if __name__ == "__main__":
    asyncio.run(main())
