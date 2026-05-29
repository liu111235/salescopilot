# SalesCopilot — AI 汽车销售辅助系统 项目结构分析

## 技术栈

| 层 | 技术 |
|------|----------|
| 前端 | Next.js 14 + TypeScript + Tailwind CSS + PWA |
| 后端 | FastAPI (Python 3.11) + SQLAlchemy 异步 |
| 数据库 | PostgreSQL 15 + pgvector (向量检索) |
| 缓存/队列 | Redis + Celery |
| 视频通话 | LiveKit SFU (WebRTC) |
| AI/LLM | OpenAI SDK 兼容，支持 DeepSeek / 星火 / Qwen / GLM |
| 3D 渲染 | Three.js + React Three Fiber |
| 部署 | Docker Compose + Nginx 反向代理 |

---

## 目录总览

```
E:\VSCODE\XP\
├── frontend/                  Next.js 14 前端 (PWA)
│   ├── src/
│   │   ├── app/              页面路由 (App Router)
│   │   ├── components/       UI 组件
│   │   ├── hooks/            自定义 Hooks
│   │   ├── lib/              工具库
│   │   └── types/            TypeScript 类型定义
│   ├── public/models/        3D 车模资产
│   ├── Dockerfile
│   └── package.json
│
├── backend/                   FastAPI 后端
│   ├── app/
│   │   ├── api/              API 路由
│   │   ├── engine/           AI 分析引擎
│   │   ├── models/           数据模型 (12 张表)
│   │   ├── schemas/          Pydantic 校验
│   │   ├── services/         业务逻辑
│   │   └── workers/          Celery 异步任务
│   ├── alembic/              数据库迁移
│   ├── requirements.txt
│   └── Dockerfile
│
├── docker/                    Docker 编排与配置
│   ├── docker-compose.yml   6 个服务
│   ├── nginx.conf            反向代理 (SSL + WebSocket)
│   ├── livekit.yaml          WebRTC SFU 配置
│   └── init.sql              数据库初始化脚本
│
├── knowledge_base/            知识库
│   ├── 小鹏汽车知识库/       15 个 Markdown 文件
│   ├── seed_vehicles.sql     种子数据 (12 品牌 + 21 车型)
│   ├── import_knowledge.py   导入脚本
│   └── import_xpeng_knowledge.py
│
├── certs/                     SSL 证书
├── proxy.js                   WSL2 LAN TCP 中继
└── README.md
```

---

## 前端架构

### 路由与页面

| 路由 | 角色 | 功能描述 |
|------|------|---------|
| `/` | 通用 | 登录页 (品牌暗色主题) |
| `/(sales)/dashboard` | 销售 | 仪表盘：统计面板 + 最近会话 |
| `/(sales)/session` | 销售 | **核心操作台**：视频 + 话术/推送 + AI 分析 三栏布局 |
| `/(sales)/customers` | 销售 | 客户管理 (CRUD + 搜索 + 筛选 + 一键发起会话) |
| `/(sales)/knowledge` | 销售 | 知识库搜索 (品牌/车型/全文检索) |
| `/(sales)/settings` | 销售 | LLM 提供商 + STT 提供商配置 |
| `/(customer)/join/[id]` | 客户 | 加入视频看车：视频 + 3D 车模 + 推送资料 |

### 核心 Hooks

| Hook | 文件 | 功能 |
|------|------|---------|
| `useSessionWebSocket` | `useWebSocket.ts` | WebSocket 生命周期管理 (自动重连/心跳/事件收发) |
| `useRealtimeAI` | `useRealtimeAI.ts` | AI 分析状态 (情感/意图/异议/评分/阶段/话术 + 历史记录) |
| `useLiveKit` | `useLiveKit.ts` | WebRTC 房间管理 (连接/断开/本地远程轨道/摄像头麦克风切换) |
| `useContentPush` | `useContentPush.ts` | 内容推送状态 (8 个话题类别/生成内容/已推送历史) |
| `useAuth` | `useAuth.ts` | JWT 认证 (登录/登出/用户信息) |

### 工具库

| 文件 | 功能 |
|------|---------|
| `lib/api.ts` | ApiClient 类 (封装 fetch，自动 JWT 令牌管理，401 重定向) |
| `lib/ws.ts` | SessionWebSocket 类 (自动重连/心跳 ping/pong/事件分发) |
| `lib/utils.ts` | 辅助函数 (classnames 合并/格式化/情感标签和颜色/阶段标签) |

### 核心组件

**会话操作台 (`components/session/`)：**

| 组件 | 功能 |
|------|---------|
| `VideoPanel` | 远程视频画面 + 通话控件 (摄像头/麦克风/挂断) |
| `TranscriptPanel` | 对话转写气泡 (区分销售/客户) |
| `EmotionChart` | 六维情感雷达 (感兴趣/犹豫/满意/疑惑/抵触/不关心) |
| `IntentIndicator` | 七类意图识别标签 |
| `PurchaseScore` | SVG 环形仪表盘 (0-100 购买意向评分) |
| `StageGuide` | 七阶段销售漏斗进度条 + 推进提示 |
| `ScriptRecommend` | 话术推荐卡片 (卖点/异议处理/促单/跟进) |
| `ContentPushPanel` | AI 生成内容预览 + 话题选择器 + 推送至客户 |

**客户端 (`components/customer/`)：**

| 组件 | 功能 |
|------|---------|
| `CarModelViewer` | WebGL 3D 车模查看器 (Three.js + 轨道控制) |
| `CarModelViewerWrapper` | 动态导入的 3D 查看器包装器 (带加载界面) |

**UI 组件 (`components/ui/`)：**

| 组件 | 变体 |
|------|---------|
| `Button` | primary / secondary / danger / ghost / outline，3 种尺寸 |
| `Card` | 通用卡片 + 统计卡片 (4 种颜色主题) |
| `Input` | 带标签和错误提示的输入框 |
| `Badge` | default / success / warning / danger / info / amber |

---

## 后端架构

### API 路由

| 路由 | 端点 | 功能 |
|------|------|---------|
| `auth.py` | `/api/auth/` | POST /login, POST /register, GET /me (JWT + bcrypt) |
| `sessions.py` | `/api/sessions/` | CRUD + /start, /end, /join/{id} (公开) |
| `customers.py` | `/api/customers/` | CRUD + 电话号码查重 + 级联删除 |
| `knowledge.py` | `/api/knowledge/` | 品牌/车型列表 + 全文搜索 |
| `ws.py` | `/ws/session/{id}` | WebSocket (转写/AI分析/内容推送/车辆内容生成) |
| `settings.py` | `/api/settings/` | LLM/STT 配置 (数据库持久化) |
| `admin.py` | `/api/admin/` | 仪表盘统计 + 质量评分 |

### AI 分析引擎 (`engine/`)

| 模块 | 功能 |
|------|---------|
| `pipeline.py` | **编排器** — 并行执行所有分析器，合并结果，持久化到数据库 |
| `sentiment.py` | **六维情感分析** — LLM + 规则兜底 |
| `intent.py` | **七类意图识别** — 价格/功能/对比/异议/兴趣/购买意向 |
| `objection.py` | **异议检测** — 价格/信任/需求/竞品/时间/产品/服务 |
| `purchase_score.py` | **购买意向评分** — 0-100 加权计算 + 趋势检测 |
| `stage_tracker.py` | **销售阶段追踪** — 七阶段漏斗 + 推进提示 |
| `script_gen.py` | **话术生成** — LLM 驱动推荐 + 异议处理 + 知识库兜底 |
| `rag.py` | **知识库 RAG** — pgvector 余弦相似度 + 全文检索 |
| `llm_client.py` | **多模型客户端** — DeepSeek/Qwen/GLM/Spark/Custom + 断路器 + 自动降级 |
| `prompts/` | 各任务的系统 + 用户提示词模板 |

**AI 分析数据流：**
```
转写输入 → WebSocket → pipeline.analyze()
  ├─ sentiment     → EmotionChart
  ├─ intent        → IntentIndicator
  ├─ objection     → (内部使用)
  ├─ purchase_score → PurchaseScore 环形仪表盘
  ├─ stage          → StageGuide 进度条
  └─ script_recommendations → ScriptRecommend 话术卡片
→ 实时推送回前端各面板
```

### 数据模型 (12 张表)

| 模型 | 表名 | 关键字段 |
|------|------|---------|
| `Dealership` | `dealerships` | 经销商 (4S/直营/二手车) |
| `User` | `users` | 用户 (admin/manager/sales) |
| `Customer` | `customers` | 客户 (意向车型/预算/决策阶段/标签 JSONB) |
| `CustomerProfile` | `customer_profiles` | 客户画像 (需求/顾虑/异议/情感时间线) |
| `SalesSession` | `sales_sessions` | 会话 (video/voice/text) |
| `TranscriptSegment` | `transcript_segments` | 实时转写片段 |
| `FullTranscript` | `full_transcripts` | 完整转写存档 |
| `AnalysisEvent` | `analysis_events` | AI 分析结果 (JSONB 载荷) |
| `ScriptQualityScore` | `script_quality_scores` | 四维度话术质量评分 |
| `VehicleBrand` | `vehicle_brands` | 品牌目录 |
| `VehicleModel` | `vehicle_models` | 车型目录 |
| `KnowledgeEntry` | `knowledge_entries` | 知识条目 (向量嵌入 + 全文检索索引) |
| `ScriptTemplate` | `script_templates` | 话术模板 |
| `AppSetting` | `app_settings` | 应用设置 (key-value) |

### Worker 异步任务 (`workers/`)

| 任务 | 触发时机 | 功能 |
|------|------|---------|
| `post_session.py` | 会话结束 | 会后编排 (完整转写/客户画像/质量评估) |
| `quality.py` | 会后 | 四维度话术质量评分 |
| `transcription.py` | 会后 | 离线音频文件转写 |

---

## Docker 编排

### 6 个服务

| 服务 | 镜像 | 端口 | 用途 |
|------|------|------|------|
| `db` | pgvector/pgvector:pg15 | 5432 | PostgreSQL 15 + pgvector |
| `redis` | redis:7-alpine | 6379 | 缓存 / Celery 代理 / LiveKit |
| `livekit` | livekit/livekit-server:v1.9 | 7880-7882 | WebRTC SFU |
| `backend` | 自构建 (FastAPI) | 8000 | API + WebSocket |
| `celery-worker` | 复用 backend 镜像 | - | 异步任务处理 |
| `frontend` | 自构建 (Next.js) | 3000 | Web 前端 |
| `nginx` | nginx:alpine | 80, 443 | 反向代理 + SSL 终止 + WebSocket 代理 |

### Nginx 路由

| 路径 | 代理目标 | 特性 |
|------|------|------|
| `/` | frontend:3000 | WebSocket 升级支持 |
| `/api/` | backend:8000 | API 代理 |
| `/ws/` | backend:8000 | WebSocket 升级 |
| `/livekit-ws` | livekit:7880 | WebSocket 升级 + URL 重写 |

---

## 知识库

### 文件结构

```
knowledge_base/
├── seed_vehicles.sql            12 品牌 + 21 车型 种子数据
├── import_knowledge.py          批量导入脚本
├── import_xpeng_knowledge.py    小鹏知识库导入脚本
└── 小鹏汽车知识库/
    ├── 01-品牌概览.md
    ├── 02-全系车型总览.md
    ├── 03-车型详情GX.md
    ├── 04-车型详情P7+.md
    ├── 05-车型详情G7.md
    ├── 06-车型详情G6.md
    ├── 07-车型详情G9.md
    ├── 08-车型详情MONAM03.md
    ├── 09-核心技术.md
    ├── 10-竞品对比.md
    ├── 11-智能驾驶.md
    ├── 12-飞行汽车与机器人.md
    ├── 13-销售与服务.md
    ├── 14-常见问题FAQ.md
    └── 15-价格大全.md
```

### 覆盖的车型

| 车型 | 类型 | 价格区间 |
|------|------|---------|
| MONA M03 | 入门家轿 | 11.98 万起 |
| G6 | 纯电轿跑 SUV | 17.68 万起 |
| P7+ | AI 轿跑 | 18.68 万起 |
| G7 | 中大型 SUV | 19.58 万起 |
| G9 | AI 豪华 SUV | 24.88 万起 |
| GX | 全尺寸 AI 旗舰 SUV | 26.98 万起 |
| X9 | 纯电 MPV | 35.98 万起 |

---

## 系统架构总览

```
┌────────────────────────────────────────────────────────┐
│                        Nginx (:443)                      │
│         SSL 终止 + WebSocket 升级 + 反向代理              │
└────┬────────────┬──────────────┬──────────────┬─────────┘
     │            │              │              │
     ▼            ▼              ▼              ▼
┌─────────┐ ┌─────────┐  ┌──────────┐  ┌──────────┐
│Frontend │ │ Backend │  │ LiveKit  │  │  其他     │
│ :3000   │ │ :8000   │  │ :7880    │  │          │
│ Next.js │ │ FastAPI │  │ WebRTC   │  │          │
└─────────┘ └───┬─────┘  └──────────┘  └──────────┘
                │
    ┌───────────┼───────────┐
    ▼           ▼           ▼
┌───────┐  ┌───────┐  ┌─────────┐
│  DB   │  │ Redis │  │ Celery  │
│:5432  │  │:6379  │  │ Worker  │
│pgvec  │  │       │  │         │
└───────┘  └───────┘  └─────────┘
```

**核心业务流：**

1. 销售创建客户 → 创建会话 → 获得加入链接
2. 客户通过链接加入 WebRTC 视频通话 (LiveKit)
3. 转写文本通过 WebSocket 发送到后端
4. AI Pipeline 并行分析 → 结果实时推送销售端 UI
5. 销售端可请求 AI 生成车辆内容 → 推送至客户端
6. 会话结束 → Celery 异步生成完整转写 + 客户画像 + 质量评分

---

*分析日期：2026-05-27*
