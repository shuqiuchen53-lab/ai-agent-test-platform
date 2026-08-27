# AI+Agent 自动化测试平台（MVP）

基于《AI+Agent 自动化测试平台 产品需求文档》与原型 HTML 实现的 **Node.js 全栈可运行版本**，打通端到端核心主流程：

> **PRD上传解析 → AI多轮迭代用例 → RAG历史知识库 → 用例管理审核 → Agent自动化执行 → 测试报告**

## 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | React 18 + Vite + TypeScript + React Router |
| 后端 | Express + TypeScript（`tsx` 运行） |
| 数据库 | SQLite（Node 24 内置 `node:sqlite`，零原生依赖） |
| AI 层 | 抽象接口 + 内置降级模拟；预留 OpenAI 兼容真实大模型 |

## 目录结构

```
platform/
├── server/            # Express 后端
│   └── src/
│       ├── index.ts           # 应用入口
│       ├── db.ts              # SQLite schema + 种子数据
│       ├── services/ai/       # AI Provider 抽象（mock / real）
│       ├── services/          # prdParse / caseGen / rag / executor
│       └── routes/            # auth/users/prd/rag/cases/execution/reports/...
└── web/               # React 前端
    └── src/
        ├── pages/             # 各业务页面
        └── components/        # Layout / Modal
```

## 快速开始

要求：Node.js >= 22（推荐 24，内置 `node:sqlite`）。

```bash
cd platform
npm install          # 安装前后端依赖（workspaces）
npm run dev          # 同时启动后端(:4000) 与前端(:5173)
```

打开浏览器访问：**http://localhost:5173**

默认账号：`admin` / `admin123`

## 生产构建

```bash
cd platform
npm run build        # 构建前端到 web/dist
npm run start        # 后端启动并托管前端静态资源（:4000）
```

## AI 能力切换

默认使用内置降级模拟（无需任何配置即可跑通全流程）。接入真实大模型（OpenAI 兼容，含 DeepSeek）：

```bash
# Windows PowerShell
$env:AI_PROVIDER="openai"     # 或 auto（配置了 key 自动启用真实，否则降级 mock）
$env:AI_BASE_URL="https://api.deepseek.com/v1"
$env:AI_API_KEY="sk-xxxx"
$env:AI_MODEL="deepseek-chat"
```

未配置 `AI_BASE_URL` / `AI_API_KEY` 时自动降级为模拟生成，保证可运行。

## RAG 向量检索

RAG 采用 **embedding + 余弦相似度 Top-K** 的向量检索：

- 默认 `EMBEDDING_PROVIDER=local`：本地「字符 n-gram + 签名哈希」降级向量（256 维，L2 归一化），**离线可用**，捕获字面/子串相似。
- 接入真实语义向量（OpenAI 兼容 `/embeddings`，如 `text-embedding-3-small`）：

```bash
$env:EMBEDDING_PROVIDER="openai"
$env:EMBEDDING_BASE_URL="https://api.openai.com/v1"   # 需支持 /embeddings 的服务
$env:EMBEDDING_API_KEY="sk-xxxx"
$env:EMBEDDING_MODEL="text-embedding-3-small"
```

向量存储在 `rag_docs.vector`（JSON 数组），解析入库 / 重新向量化时写入；切换 embedding 模型后维度不匹配会自动重嵌入。

## 已实现功能

- 登录鉴权（JWT）+ 账号管理（增删改查/重置密码/角色权限）
- 首页看板（六大指标、最近任务、最近日志、告警）
- PRD 管理（上传/预览/解析入库/删除）
- AI 多轮对话迭代用例（会话隔离持久化、快捷提示词模板、快照导出、保存入库）
- RAG 历史知识库（关键词检索调试、重新向量化、启用/禁用）
- 测试用例管理（编辑、详情、审核通过/驳回）
- Agent 自动化执行（多端仓库配置、环境/模式选择、生产环境禁跑、实时日志）
- 测试报告（列表、详情、HTML 导出）

## 说明

- 自动化执行引擎为**模拟实现**：读取已审核用例、输出过程日志并生成报告，用于演示完整闭环；接入真实浏览器/接口自动化需在此处扩展 `services/executor.ts`。
- RAG 检索为**向量检索**（embedding + 余弦相似度 Top-K），默认本地降级向量离线可用，可切换 OpenAI 兼容真实语义 embedding（`services/rag.ts` / `services/embedding/`）。
- 敏感凭证（账号/密码/Token）通过 `node:crypto` 派生哈希存储，不进入 AI 上下文。
