# SalesCopilot CN

面向中国汽车销售场景的实时 AI 辅助系统。通过 WebRTC 视频通话、实时语音转写、AI 情感与意图分析、智能话术推荐，帮助销售顾问提升成交转化率。

[Docker Hub](https://hub.docker.com/repositories/liuliu111222444) | [GitHub](https://github.com/liu111235/salescopilot)

---

## 核心功能

| 功能 | 说明 |
|---|---|
| 远程视频看车 | 基于 LiveKit WebRTC，客户扫码即加入，无需安装 App |
| 实时语音转写 | 讯飞星火云端 ASR，中英文混合识别，逐句输出 |
| 六维情感分析 | 实时分析客户情绪：感兴趣/犹豫/满意/疑惑/抵触/不关心 |
| 七类意图识别 | 识别：价格咨询/功能咨询/竞品对比/异议/兴趣信号/购买意向 |
| 购买意向评分 | 0-100 分实时计算，带趋势检测 |
| 七阶段销售漏斗 | 初次接触→需求分析→产品介绍→试驾→报价→谈判→成交 |
| 智能话术推荐 | RAG 知识库检索 + LLM 生成精准话术 |
| 3D 车模展示 | Three.js WebGL 3D 交互车模 |
| 客户画像 | 通话结束后 LLM 自动生成客户画像和跟进建议 |
| 话术质量评估 | 亲和力/专业度/引导力/异议处理 四维评分 |

---

## 技术栈

| 层 | 技术 |
|---|---|
| 前端 | Next.js 14 + TypeScript + Tailwind CSS + PWA |
| 后端 | FastAPI (Python 3.11) + SQLAlchemy Async |
| 数据库 | PostgreSQL 15 + pgvector (向量检索) |
| 缓存/队列 | Redis 7 + Celery |
| 视频通话 | LiveKit SFU (WebRTC) |
| 语音识别 | 讯飞星火云端 ASR / OpenAI Whisper |
| AI/LLM | DeepSeek / 通义千问 / 智谱 GLM / 讯飞星火 |
| 3D 渲染 | Three.js + React Three Fiber |
| 反向代理 | Nginx (SSL 终止 + WebSocket 代理) |

---

## 项目结构

```
salescopilot/
├── docker/                     Docker 编排（部署只需这个目录）
│   ├── docker-compose.yml     7 个服务编排
│   ├── nginx.conf             反向代理 + WebSocket + SSL
│   ├── livekit.yaml           LiveKit WebRTC SFU 配置
│   ├── init.sql               数据库初始化（建表 + 种子用户）
│   ├── certs/                 SSL 证书（自签名）
│   └── .env.example           环境变量模板
├── backend/                    FastAPI 后端
│   ├── app/
│   │   ├── api/               REST API 路由
│   │   ├── engine/            AI 分析引擎
│   │   ├── models/            数据模型
│   │   ├── services/          业务服务
│   │   └── workers/           Celery 异步任务
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/                   Next.js 前端
│   ├── src/
│   │   ├── app/              页面路由
│   │   ├── components/       UI 组件
│   │   ├── hooks/            React Hooks
│   │   └── lib/              工具库
│   └── Dockerfile
├── knowledge_base/             知识库数据
└── README.md
```

---

## 系统架构

```
                        互联网 / 局域网
                              │
                 ┌────────────▼────────────┐
                 │   Nginx (:80 / :443)     │
                 │   SSL + WS + 反向代理     │
                 └─┬──────┬────────┬───────┘
                   │      │        │
        ┌──────────┘      │        └──────────┐
        ▼                 ▼                   ▼
   ┌──────────┐    ┌──────────┐        ┌──────────┐
   │ Frontend │    │ Backend  │        │ LiveKit  │
   │ :3000    │    │ :8000    │        │ WebRTC   │
   └──────────┘    └────┬─────┘        └──────────┘
                        │
             ┌──────────┼──────────┐
             ▼          ▼          ▼
        ┌───────┐ ┌───────┐ ┌─────────┐
        │  DB   │ │ Redis │ │ Celery  │
        │ :5432 │ │ :6379 │ │ Worker  │
        └───────┘ └───────┘ └─────────┘
```

**Nginx 路由：`/` → Frontend · `/api/` → Backend · `/ws/` → Backend WS · `/livekit-ws` → LiveKit**

---

## Docker 部署

### 前置条件

- Docker Desktop 或 Docker Engine
- 至少一个 LLM API Key（推荐 [DeepSeek](https://platform.deepseek.com)）

### 一键部署

```bash
# 1. 拉取镜像
docker pull liuliu111222444/salescopilot-backend:latest
docker pull liuliu111222444/salescopilot-frontend:latest

# 或者在 docker-compose.yml 中已经配置了 image 字段，直接启动即可自动拉取

# 2. 进入 docker 目录
cd salescopilot/docker

# 3. 配置环境变量
cp .env.example .env
# 编辑 .env，至少填入一个 LLM API Key

# 4. 启动所有服务
docker compose up -d

# 5. 查看状态
docker compose ps
```

首次启动约 2 分钟。访问 **http://localhost**。

### 服务清单

| 服务 | 容器名 | 端口 | 健康检查 |
|---|---|---|---|
| PostgreSQL+pgvector | salescopilot-db | 5432 | pg_isready |
| Redis | salescopilot-redis | 6379 | PING |
| LiveKit SFU | salescopilot-livekit | 7880-7882 | - |
| FastAPI Backend | salescopilot-backend | 8000 | /health |
| Celery Worker | salescopilot-celery | - | - |
| Next.js Frontend | salescopilot-frontend | 3000 | HTTP |
| Nginx | salescopilot-nginx | 80, 443 | - |

### 环境变量

编辑 `docker/.env`：

```ini
# 必填：至少配置一个 LLM Provider
LLM_DEFAULT_PROVIDER=deepseek          # deepseek / qwen / glm / spark
LLM_DEFAULT_MODEL=deepseek-chat
DEEPSEEK_API_KEY=sk-你的key            # DeepSeek API Key（推荐）

# 局域网部署（其他设备访问）
PUBLIC_BASE_URL=http://你的IP:3000
LIVEKIT_NODE_IP=你的IP                 # WebRTC 需要的本机局域网 IP

# 调试模式（关闭可启用 CORS 白名单）
DEBUG=true
```

LLM 配置支持运行时热切换：数据库中的 `app_settings` 表会覆盖环境变量，可通过前端 Settings 页面修改。

---

## 账号信息

| 用户名 | 密码 | 角色 |
|---|---|---|
| admin | admin123 | 管理员 |
| sales01 | admin123 | 销售顾问 |
| manager01 | admin123 | 销售经理 |

---

## 使用流程

### 销售端

1. 登录 → 工作台仪表盘
2. **创建客户** → 录入客户信息（意向车型、预算等）
3. **发起会话** → 生成邀请链接，分享给客户
4. **开始通话** → 视频通话建立，实时 AI 分析同步显示
5. 销售面板：左侧视频 + 中间话术/推送 + 右侧 AI 分析面板
6. **结束通话** → 自动生成客户画像 + 会话报告 + 话术评分

### 客户端

1. 打开邀请链接 → 点击"加入视频看车"
2. 视频通话页面：视频看车 / 3D 车模 / 销售推送资料 三标签切换
3. 无需安装 App，浏览器即用

---

## 局域网共享

如果其他设备无法访问，参见以下步骤：

1. 打开 Windows 移动热点
2. 将 `.env` 中 `LIVEKIT_NODE_IP` 和 `PUBLIC_BASE_URL` 改为热点 IP（通常 `192.168.137.1`）
3. 启动 TCP 中继：`node proxy.js`（如有需要）
4. 客户端连热点后访问 `http://192.168.137.1:8080`

---

## 常用命令

```bash
# 查看日志
docker compose logs -f backend

# 重启单个服务
docker compose restart backend

# 重新构建
docker compose up -d --build

# 导入知识库
docker compose exec backend python knowledge_base/import_knowledge.py

# 测试 LLM 连通
docker compose exec backend python -c "
from app.engine.llm_client import get_llm_client
import asyncio
llm = get_llm_client()
print(asyncio.run(llm.chat('hi','test', max_tokens=10)))
"
```

---

## Docker Hub 镜像

| 镜像 | 地址 |
|---|---|
| Backend | [liuliu111222444/salescopilot-backend](https://hub.docker.com/repository/docker/liuliu111222444/salescopilot-backend) |
| Frontend | [liuliu111222444/salescopilot-frontend](https://hub.docker.com/repository/docker/liuliu111222444/salescopilot-frontend) |
| Config | [liuliu111222444/salescopilot-config](https://hub.docker.com/repository/docker/liuliu111222444/salescopilot-config) |

```bash
docker pull liuliu111222444/salescopilot-backend:latest
docker pull liuliu111222444/salescopilot-frontend:latest
docker pull liuliu111222444/salescopilot-config:latest
```

或直接使用 `docker compose up -d`（若 `docker-compose.yml` 中已配置 `image` 字段），Docker 会自动拉取。

---

## 许可证

内部项目，仅供团队使用。
