-- SalesCopilot CN 数据库初始化
-- PostgreSQL + pgvector

-- 启用 pgvector 扩展
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 用户与门店
-- ============================================

CREATE TABLE IF NOT EXISTS dealerships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT '4s',          -- 4s, direct_sale, used_car
    address TEXT,
    contact_phone VARCHAR(20),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    dealership_id UUID REFERENCES dealerships(id) ON DELETE SET NULL,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100),
    role VARCHAR(20) NOT NULL DEFAULT 'sales',        -- admin, manager, sales
    phone VARCHAR(20),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 客户管理
-- ============================================

CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    wechat_id VARCHAR(100),
    source VARCHAR(50) DEFAULT 'online',              -- walk_in, online, referral, exhibition
    status VARCHAR(30) NOT NULL DEFAULT 'new',         -- new, contacted, interested, test_drive,
                                                       -- negotiating, purchased, lost
    intent_vehicle VARCHAR(255),                       -- 意向车型
    budget_range VARCHAR(100),                         -- 预算范围
    purchase_timeframe VARCHAR(50),                    -- 购车时间：urgent, 1month, 3months, 6months
    decision_stage VARCHAR(50),                        -- 决策阶段：need_aware, researching, comparing, deciding
    customer_type VARCHAR(50),                         -- 客户类型：rational, emotional, cautious, impulsive
    tags JSONB DEFAULT '[]',
    notes TEXT,
    created_by UUID REFERENCES users(id),
    assigned_to UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 销售会话
-- ============================================

CREATE TABLE IF NOT EXISTS sales_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sales_id UUID NOT NULL REFERENCES users(id),
    customer_id UUID NOT NULL REFERENCES customers(id),
    status VARCHAR(20) NOT NULL DEFAULT 'created',     -- created, active, completed, cancelled
    session_type VARCHAR(20) NOT NULL DEFAULT 'video',  -- video, voice, text
    livekit_room_name VARCHAR(255),
    livekit_token TEXT,
    customer_join_url TEXT,
    customer_link_sent BOOLEAN DEFAULT FALSE,
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    duration_seconds INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 实时转写记录
-- ============================================

CREATE TABLE IF NOT EXISTS transcript_segments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sales_sessions(id) ON DELETE CASCADE,
    speaker VARCHAR(20) NOT NULL DEFAULT 'customer',   -- sales, customer
    text TEXT NOT NULL,
    start_time_seconds FLOAT,
    end_time_seconds FLOAT,
    confidence FLOAT DEFAULT 0.0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 完整转写文本（存档用）
CREATE TABLE IF NOT EXISTS full_transcripts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sales_sessions(id) ON DELETE CASCADE,
    full_text TEXT NOT NULL,
    word_count INTEGER DEFAULT 0,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- AI 分析结果
-- ============================================

CREATE TABLE IF NOT EXISTS analysis_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sales_sessions(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL,                   -- sentiment, intent, objection, script, score, stage
    payload JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    session_id UUID REFERENCES sales_sessions(id) ON DELETE SET NULL,
    decision_stage VARCHAR(50),                        -- need_aware, researching, comparing, deciding
    core_need VARCHAR(100),                            -- value, brand, performance, service
    customer_type VARCHAR(50),                         -- rational, emotional, cautious, impulsive
    purchase_probability VARCHAR(10),                  -- high, medium, low
    purchase_score FLOAT DEFAULT 0.0,                  -- 0-100
    score_reason JSONB DEFAULT '{}',                   -- 评分依据
    interests JSONB DEFAULT '[]',                      -- 关注点
    concerns JSONB DEFAULT '[]',                       -- 疑虑点
    objections JSONB DEFAULT '[]',                     -- 异议记录
    sentiment_timeline JSONB DEFAULT '[]',             -- 情感变化时间线
    next_contact_time TIMESTAMPTZ,                     -- 约定下次联系时间
    follow_suggestions TEXT,                           -- 跟进建议
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 话术质量评分
-- ============================================

CREATE TABLE IF NOT EXISTS script_quality_scores (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES sales_sessions(id) ON DELETE CASCADE,
    sales_id UUID NOT NULL REFERENCES users(id),
    rapport_score FLOAT DEFAULT 0.0,                   -- 亲和力
    professionalism_score FLOAT DEFAULT 0.0,            -- 专业度
    guidance_score FLOAT DEFAULT 0.0,                   -- 引导力
    objection_handling_score FLOAT DEFAULT 0.0,         -- 异议处理能力
    overall_score FLOAT DEFAULT 0.0,
    improvements JSONB DEFAULT '[]',                   -- 改进建议
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 车辆知识库 (pgvector)
-- ============================================

CREATE TABLE IF NOT EXISTS vehicle_brands (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,                  -- 品牌名称
    name_en VARCHAR(100),                               -- 英文名称
    country VARCHAR(50),                                -- 国家
    type VARCHAR(30) NOT NULL DEFAULT 'traditional',    -- traditional, new_energy
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vehicle_models (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    brand_id UUID NOT NULL REFERENCES vehicle_brands(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,                         -- 车型名称
    series VARCHAR(255),                                -- 车系
    year INTEGER,
    price_range VARCHAR(100),                           -- 价格区间
    vehicle_type VARCHAR(50),                           -- sedan, suv, mpv, pickup, coupe
    energy_type VARCHAR(30),                            -- ice, ev, phev, hev, fuel_cell
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 车辆知识条目（向量化存储）
CREATE TABLE IF NOT EXISTS knowledge_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    model_id UUID REFERENCES vehicle_models(id) ON DELETE CASCADE,
    category VARCHAR(50) NOT NULL,                      -- spec, feature, selling_point, comparison, faq
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    keywords TEXT[],
    embedding vector(1536),                             -- pgvector 嵌入向量
    source VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- HNSW 索引加速向量检索
CREATE INDEX IF NOT EXISTS knowledge_embedding_idx
    ON knowledge_entries
    USING hnsw (embedding vector_cosine_ops);

-- 全文检索索引
CREATE INDEX IF NOT EXISTS knowledge_content_idx
    ON knowledge_entries
    USING gin (to_tsvector('simple', content));

-- ============================================
-- 模板话术库
-- ============================================

CREATE TABLE IF NOT EXISTS script_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category VARCHAR(50) NOT NULL,                      -- opening, feature_intro, objection_handling, closing, follow_up
    objection_type VARCHAR(50),                         -- price, trust, need, competitor, time, product, service
    title VARCHAR(255) NOT NULL,
    template TEXT NOT NULL,
    usage_stage VARCHAR(50),                            -- applicable sales stage
    tags JSONB DEFAULT '[]',
    effectiveness_score FLOAT DEFAULT 0.0,
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================
-- 默认种子数据：示例用户
-- ============================================

INSERT INTO dealerships (name, type) VALUES
    ('示例新能源汽车直营店', 'direct_sale'),
    ('示例4S店', '4s');

-- 密码: admin123 (bcrypt hash)
INSERT INTO users (dealership_id, username, email, hashed_password, full_name, role) VALUES
    ((SELECT id FROM dealerships WHERE name = '示例新能源汽车直营店'),
     'admin', 'admin@salescopilot.cn',
     '$2b$12$LJ3m4ys3LkBCVxJGqOjPbuQx7vIhJhKkI5GgjHyvXwOQrPQzRlK5a',
     '系统管理员', 'admin'),
    ((SELECT id FROM dealerships WHERE name = '示例新能源汽车直营店'),
     'sales01', 'sales01@salescopilot.cn',
     '$2b$12$LJ3m4ys3LkBCVxJGqOjPbuQx7vIhJhKkI5GgjHyvXwOQrPQzRlK5a',
     '张销售', 'sales'),
    ((SELECT id FROM dealerships WHERE name = '示例4S店'),
     'manager01', 'manager01@salescopilot.cn',
     '$2b$12$LJ3m4ys3LkBCVxJGqOjPbuQx7vIhJhKkI5GgjHyvXwOQrPQzRlK5a',
     '李经理', 'manager');
