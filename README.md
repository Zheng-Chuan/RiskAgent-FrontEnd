# RiskAgent-FrontEnd

[使用与维护](docs/README.md) · [第十七轮变更和验证](docs/releases/v0.17.0.md) · [GitHub Release](https://github.com/Zheng-Chuan/RiskAgent-FrontEnd/releases/tag/v0.17.0)

**2027-01-01 维护**　[持仓交付与记忆面板验收](docs/architecture/unified-workbench.md#maintenance-20270101)。记忆分组各自保留折叠状态。打开任务详情后，在“产出物”查看已授权的持仓明细。

**v0.17.0**　一个工作台连接五个项目。数据与评测快照可以独立浏览，在线任务和问答使用各自的服务。

> 五个项目的网页代码统一由本仓维护。MultiAgent 负责任务执行，AgenticRAG 负责文档问答，MixedRAG 负责知识推理，RiskData 和 RiskEval 分别提供数据与评测输出。

运行 `npm run dev` 后打开 [评测中心](http://localhost:5173/eval)，可以切换三个项目，核对 12 月 23 日的 15 项核心指标和第十七轮基线。核心指标统一按 90% 逐项验收，原 44 项发布检查保留历史门槛。MixedRAG 以分级 nDCG@10 验收，文件级分数只作历史诊断。可展开第十六轮排名回放查看去重效果。原有 [任务工作区](http://localhost:5173/workspace) 仍作为默认入口。业务与模型接口需单独连接。语料和评测支持浏览冻结快照、导入只读报告，详见[五项目接入和演示](docs/architecture/unified-workbench.md)。

## 核心特性

- **多智能体编排** — 支持 Lead Agent 统一调度，多个专家角色（调研员、全栈工程师、QA、代码审查员、UI 操作者）协同工作
- **专家团画布** — 基于 React Flow 的可视化画布，直观展示智能体之间的依赖关系与任务流转
- **实时任务流** — 通过 SSE（Server-Sent Events）实现流式对话与任务状态实时推送
- **上下文隔离** — 每个智能体拥有独立的上下文空间，避免跨角色信息污染
- **产物流水线** — 智能体产出物（Artifact）的结构化管理和版本追踪
- **状态机驱动** — 基于 XState 建模专家工作流，确保任务状态转换的可靠性
- **类型安全** — 全栈 TypeScript，从数据模型到组件 Props 的端到端类型保障

## 技术栈

| 类别 | 技术 | 版本 | 说明 |
|------|------|------|------|
| 核心框架 | React | 19 | UI 构建基础框架 |
| 类型系统 | TypeScript | 6 | 静态类型检查 |
| 构建工具 | Vite | 8 | 极速开发服务器与构建 |
| 代码检查 | Oxlint | 1.71+ | 高性能 Linter |
| 状态管理 | Zustand | ^5.0.14 | `task-store` / `agent-store` 已接入工作台；`chat-store` / `canvas-store` 仍为骨架、迁移延期 |
| 画布可视化 | React Flow (`@xyflow/react`) | ^12.11.1 | 已接入 `WorkspaceCanvas` 展示 TaskGraph DAG |
| 状态机 | XState | ^5.32.4 | `src/machines/*` 仅骨架定义、尚未接入 `WorkspacePage`（迁移延期） |
| 路由 | React Router | ^7.18.1 | 任务执行、问答、推理、语料、评测五个页面 |
| HTTP 通信 | 原生 SSE + Fetch | - | `/api/stream` SSE 实时推送 + REST 轮询兜底 |
| 测试工具 | Vitest + Playwright | ^4.1.9 / ^1.61.1 | 34 项单元测试和 7 项本机浏览器测试通过，未连接在线 k3s |
| 包管理 | npm | 10+ | 依赖管理 |

## 项目架构

```mermaid
graph TB
    subgraph 前端应用
        A[页面路由层] --> B[布局组件层]
        B --> C[业务组件层]
        C --> D[基础组件层]
        C --> E[专家画布 React Flow]
        C --> F[对话面板 SSE]
        C --> G[任务列表]
    end

    subgraph 状态与通信
        C --> H[Zustand Store]
        C --> I[XState 状态机]
        H --> J[SSE 通信层]
        J --> K[后端 API / AI 服务]
    end

    subgraph 基础设施
        D --> L[工具函数 utils]
        D --> M[类型定义 types]
        D --> N[静态资源 assets]
    end
```

## 快速开始

### 环境要求

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0（或 pnpm >= 9.0.0）

### 安装与启动

```bash
# 克隆仓库
git clone <repository-url>
cd RiskAgent-FrontEnd

# 安装依赖
npm install

# 启动开发服务器（默认 http://localhost:5173）
npm run dev

# 构建生产版本
npm run build

# 预览生产构建
npm run preview

# 运行单元测试
npm run test:unit

# 工作台交互测试，需要 Playwright Chromium
npm run test:platform

# 代码检查
npm run lint
```

## 原任务页的历史部署记录（2026-12-06）

- **已落地前端能力**：主入口 `/` 与 `/workspace` 渲染 `WorkspacePage`（`useRiskAgentWorkspace`），已接入 `POST /api/tasks`、`GET /api/tasks/{task_id}`、`GET /api/agents`、`GET /api/memory`、`GET /api/tasks/{task_id}/graph` 与 `GET /api/stream`（SSE 实时推送 + 轮询兜底）、React Flow TaskGraph DAG 画布及公共/私有记忆分组面板。
- **部署与代理配置（commit `bb53976`）**：
  - Nginx（[deploy/nginx/default.conf](deploy/nginx/default.conf) + [deploy/nginx/entrypoint.sh](deploy/nginx/entrypoint.sh)）：为 `/api/stream` 禁用缓冲与缓存（`proxy_buffering off`、`proxy_read_timeout 3600s`），并在 `/api/*` 代理注入 `Authorization: Bearer ${RISKAGENT_API_TOKEN}`。
  - Helm Chart（[deploy/helm/riskagent-frontend/](deploy/helm/riskagent-frontend/)，含 `values-k3s.yaml`）：支持 Traefik Ingress、从 `riskagent-secrets` 注入 `RISKAGENT_API_TOKEN`、`imagePullPolicy: IfNotPresent` 与 `/healthz` 探针。
  - CI（[.github/workflows/frontend-ci.yml](.github/workflows/frontend-ci.yml)）：`quality`（`npm run lint` + `npm run build` + `npx vitest run tests/unit --passWithNoTests`）通过后，push `main` 构建并推送 `linux/amd64` 镜像至 `ghcr.io/zheng-chuan/riskagent-frontend`。
- **已验证实测**：`oxlint` 0 错误、`vite build` 成功、`vitest run tests/unit --passWithNoTests` **20/20 通过**、GitHub Actions CI 全绿；在 `volc-ecs` `k3s`（`risk-agent` namespace）因 `ghcr.io` CDN 限速约 17.9 KB/s（`ghcr.m.daocloud.io` 返回 403），实际在 ECS 本机构建同款 `linux/amd64` `Dockerfile` 并导入 `k3s containerd`（`IfNotPresent`），配合 Traefik Ingress + `risk-agent-ratelimit` + `risk-agent-basicauth`（`removeHeader: true`）与 Nginx Bearer 代理，实测 `GET /`、`GET /api/agents`、`POST /api/tasks`、`GET /api/stream` 均返回 **HTTP 200**。
- **已知缺口与延期项**：
  - Playwright E2E（`tests/e2e/workspace.real.spec.ts`）尚未针对在线 `k3s` 集群执行。
  - 完整 Zustand（`chat-store.ts` / `canvas-store.ts`）与 XState（`agent-machine.ts` / `task-machine.ts`）迁移仍为延期状态（`WorkspacePage` 当前仅消费 `useTaskStore` 与 `useAgentStore`，其余状态由 `useRiskAgentWorkspace` 本地 `useState` 管理）。

## 项目结构

```
RiskAgent-FrontEnd/
├── public/                  # 静态公共资源
├── src/
│   ├── assets/              # 静态资源（图片、字体等）
│   ├── components/          # 可复用组件
│   │   ├── base/            # 基础组件
│   │   ├── layout/          # 布局组件
│   │   └── business/        # 业务组件
│   ├── pages/               # 页面组件
│   ├── hooks/               # 自定义 Hooks
│   ├── store/               # Zustand 状态管理（task/agent 已接入；chat/canvas 待迁移）
│   ├── machines/            # XState 状态机骨架（待接入）
│   ├── api/                 # API 通信层（SSE、HTTP 封装）
│   ├── utils/               # 工具函数
│   ├── types/               # TypeScript 类型定义
│   └── main.tsx             # 应用入口
├── deploy/                  # 容器与部署配置
│   ├── helm/riskagent-frontend/  # Helm Chart（含 values-k3s.yaml）
│   └── nginx/               # Nginx 反向代理模板与 entrypoint.sh
├── docs/                    # 项目文档
│   ├── architecture/        # 架构文档
│   ├── guides/              # 开发指南
│   ├── standards/           # 开发规范
│   └── decisions/           # 架构决策记录（ADR）
├── index.html               # HTML 入口
├── vite.config.ts           # Vite 配置
├── tsconfig.json            # TypeScript 配置
├── .oxlintrc.json           # Oxlint 配置
└── package.json             # 项目依赖与脚本
```

## 文档导航

| 文档 | 路径 | 说明 |
|------|------|------|
| 文档导航入口 | [docs/README.md](docs/README.md) | 文档体系总览 |
| 架构概览 | [docs/architecture/overview.md](docs/architecture/overview.md) | 系统总体架构设计 |
| 前端架构 | [docs/architecture/frontend.md](docs/architecture/frontend.md) | 前端模块详细设计 |
| 数据模型 | [docs/architecture/data-model.md](docs/architecture/data-model.md) | 核心类型与数据结构 |
| 环境搭建 | [docs/guides/setup.md](docs/guides/setup.md) | 开发环境配置指南 |
| 开发流程 | [docs/guides/development.md](docs/guides/development.md) | 日常开发工作流 |
| 编码规范 | [docs/standards/coding-conventions.md](docs/standards/coding-conventions.md) | 代码风格与规范 |
| 测试规范 | [docs/standards/testing.md](docs/standards/testing.md) | 测试策略与规范 |
| 技术栈选型 | [docs/decisions/0001-tech-stack-selection.md](docs/decisions/0001-tech-stack-selection.md) | ADR: 技术栈决策 |
| 前端架构决策 | [docs/decisions/0002-backend-frontend-architecture.md](docs/decisions/0002-backend-frontend-architecture.md) | ADR: BackEnd 架构 |
| AI 协作指南 | [AGENTS.md](AGENTS.md) | AI 编程助手协作说明 |
| 贡献指南 | [CONTRIBUTING.md](CONTRIBUTING.md) | 参与贡献流程 |
| 部署指南 | [docs/guides/deployment.md](docs/guides/deployment.md) | K8s/k3s Helm 与 Nginx 部署指南 |
| 更新日志 | [CHANGELOG.md](CHANGELOG.md) | 版本更新记录 |

## 开源协议

本项目采用 MIT 协议。
