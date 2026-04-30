# AI 武侠江湖 · 天机演武

一个由 AI 驱动的武侠世界模拟器。门派林立、英雄辈出、恩怨交织——江湖在时间中自行演变，你可旁观天机运转，亦可暗中布局，亲手改写江湖命运。

> **游玩须知**：本游戏需要玩家提供自己的 AI API Key（支持 OpenAI、DeepSeek、通义千问等 OpenAI 兼容接口）。首次进入时在"天机阁"面板中填写即可，所有配置和游戏数据均存储在浏览器本地，不会上传至任何服务器。

## 关于本项目

本项目由 **ChengXun** 进行整体指令发布、需求设计、功能规划、交互方案制定及 bug 校验，由 **AI（Claude Code + Xiaomi Mimo-v2.5）** 执行全部代码编写、测试编写与架构实现。

人负责"想什么"，AI 负责"怎么写"。

## 设计意图

传统游戏的世界由脚本预设，而这个世界由 AI 实时生成。每一次推演都是独一无二的：门派兴衰、英雄崛起、武林大会、天灾人祸……一切皆有可能。

核心理念：
- **AI 叙事**：世界事件由大语言模型根据当前状态动态生成，没有预设剧情
- **涌现复杂**：简单的规则（门派声望、NPC 关系、事件连锁）产生不可预测的演化
- **玩家干预**：你不是主角，而是幕后操控者——密令 NPC、搅动风云，用最少的笔墨改写最大的走向

## AI 事件演变思路

### 世界观构建

AI 首先生成一个初始江湖：至少 5 个门派、20 个 NPC。每个实体都有独立的状态——门派有声望与理念，NPC 有性格、目标、情绪和人际关系。这不是一个静态设定，而是一个可以被事件推动的活系统。

### 月度推演机制

游戏以"月"为单位推进。每个月：

1. **上下文组装**：引擎将门派状态（含理念）、战力前 10 的 NPC（含目标）、近 3 个月事件标题组装为精简上下文，并标注"请勿重复"
2. **AI 叙事生成**：大语言模型根据上下文生成 0-3 个事件，类型包括门派冲突、英雄崛起、武林大会、自然灾害等
3. **状态回写**：事件的声望变化写入门派，涉及的 NPC 更新事件历史
4. **NPC 内心演化**：关键 NPC 根据近期事件更新内心状态（目标、情绪、态度），为下一轮事件提供更丰富的叙事素材

### 涌现而非编排

没有预设剧情线，没有脚本事件链。江湖的走向完全由 AI 根据当前状态"即兴创作"。这意味着：

- 同样的初始世界，两次推演会产生截然不同的历史
- 门派之间的恩怨是自然积累的，不是被设计好的
- NPC 的行为动机来自其内心状态，而非固定脚本
- 玩家的一次干预可能在数月后引发连锁反应

### 玩家干预的涟漪效应

玩家每月有 2 次干预机会，干预在下月推演时被注入 AI 上下文。AI 不是简单地执行指令，而是将其作为一个"叙事提示"融入事件生成。一次密令可能被 AI 解读为暗流涌动，也可能被忽略——取决于当前世界的状态和 NPC 的性格。

这种不确定性正是设计意图：你不是全知全能的操控者，你只是江湖中的一个变量。

## 设计思路

### 架构分层

```
┌─────────────────────────────────────────┐
│  UI 层 (Vue 3 + Pinia)                  │
│  GameLayout · TopBar · WorldMap         │
│  NPCPanel · EventLog · InterventionPanel│
├─────────────────────────────────────────┤
│  引擎层 (WorldSimulator + AIEngine)     │
│  月度推演 · 事件生成 · NPC 状态更新      │
├─────────────────────────────────────────┤
│  存储层 (IndexedDB via StorageLayer)    │
│  世界状态 · 事件历史 · 干预记录          │
└─────────────────────────────────────────┘
```

### 核心循环

```
时间流逝 (Timer)
  → WorldSimulator.advanceMonth()
    → 互斥锁检查（AI 未返回时跳过）
    → 调用 AIEngine 生成事件（使用 currentMonth+1 作为目标月份）
    → 事件返回后才递增 currentMonth
    → 应用声望变化、NPC 状态
    → 写入事件历史 + 持久化到 IndexedDB
  → UI 响应式更新
```

### AI 调用策略

- **温度 0.5**：适中温度平衡结构化输出稳定性与叙事多样性
- **最大 4000 token**：兼容 thinking 模型（reasoning 占用大量 token 后仍有空间输出 JSON）
- **thinking 模型兼容**：当 `content` 为空时自动从 `reasoning_content` 提取结果
- **智能上下文裁剪**：门派附带理念说明；NPC 仅选取战力最高的 10 人（含目标、性格）；事件历史只保留近 3 个月标题并标注"请勿重复"
- **parser 双格式兼容**：AI 可用完整字段名 `title/description/type` 或缩写 `t/d/tp`，parser 自动识别
- **90 秒超时**：给 thinking 模型充足的推理时间
- **指数退避重试**：网络错误和 5xx 自动重试（1s, 2s, 4s），4xx 不重试
- **JSON 容错解析**：自动剥离代码块标记、thinking 标签，从任意文本中定位 JSON 边界

### 月份选择同步

EventLog 和 WorldMap 时间轴共享 `displayMonth` 状态：
- 默认 "最新" 模式，跟随最新事件月份
- 点击历史月份或拖动时间轴，两者同步切换
- AI 生成事件期间，UI 停留在当前月份，事件到达后自动更新

## 玩法

### 观察者模式

启动后，AI 自动推演江湖。你可以：
- **江湖舆图**：观察门派分布，节点大小反映声望
- **风云录**：追踪事件流，按类型筛选、按关键词搜索
- **英雄录**：查看 NPC 档案、关系图谱、内心状态
- **时间轴**：拖拽回溯历史，查看任意月份的世界状态

### 操控者模式

每月有 2 次干预机会：
- **下达密令**：选择 NPC，写下秘密指令（如"刺探武当派虚实"）
- **搅动风云**：直接干预事件走向（如"让武林大会提前召开"）

干预在下月推演时生效，AI 会将你的指令融入事件生成。

### 面板操作

- 拖拽面板头部可变为浮动窗口
- 拖拽边缘可调整大小
- 菜单 (☰) 可隐藏/显示各面板
- 支持导入/导出存档（JSON 格式）

## 技术栈

| 层 | 技术 |
|---|------|
| 框架 | Vue 3 (Composition API + `<script setup>`) |
| 状态管理 | Pinia |
| 构建 | Vite 5 |
| 语言 | TypeScript 5 |
| 测试 | Vitest + Vue Test Utils + fast-check |
| 存储 | IndexedDB (原生 API 封装) |
| AI | OpenAI 兼容 API (任意提供商) |

## 部署

### 前置要求

- Node.js 18+
- 一个 OpenAI 兼容的 API 端点（OpenAI、DeepSeek、通义千问等）
- 玩家需自行准备 API Key，首次进入游戏时在"天机阁"设置面板中填写

### 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 运行测试
npm test

# 运行测试 (watch 模式)
npm run test:watch
```

### 生产构建

```bash
# 构建
npm run build

# 预览构建产物
npm run preview
```

构建产物在 `dist/` 目录，可部署到任何静态文件服务器。

### Docker 部署

```dockerfile
FROM node:18-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
```

### 环境变量

无需环境变量。API 配置在应用内通过"天机阁"设置面板完成，存储在浏览器 localStorage 中。

### 数据与隐私

- **纯本地运行**：无需后端服务器，构建产物可直接部署为静态页面
- **API Key 自备**：首次进入游戏时，"天机阁"设置面板会引导玩家填写 API 地址、Key 和模型名称，所有配置仅存储在浏览器 localStorage 中
- **数据全部本地**：门派、NPC、事件历史、干预记录等所有游戏数据均存储在浏览器 IndexedDB 中，不会上传至任何第三方服务器
- **唯一外部请求**：浏览器直接向玩家配置的 AI API 端点发送请求，用于生成世界事件和 NPC 状态更新

## 项目结构

```
src/
├── components/          # Vue 组件
│   ├── GameLayout.vue       # 主布局
│   ├── TopBar.vue           # 顶部控制栏
│   ├── WorldMap.vue         # 江湖舆图 (SVG)
│   ├── NPCPanel.vue         # 英雄录面板
│   ├── EventLog.vue         # 风云录面板
│   ├── InterventionPanel.vue# 暗中布局面板
│   ├── ChronicleView.vue    # 江湖年鉴视图
│   ├── ConfigWizard.vue     # 初始配置向导
│   ├── DraggablePanel.vue   # 可拖拽面板容器
│   ├── TutorialOverlay.vue  # 新手教程
│   └── ...
├── engine/              # 游戏引擎
│   ├── AIEngine.ts          # AI 调用 + 提示词
│   ├── WorldSimulator.ts    # 月度推演主循环
│   └── InterventionManager.ts # 干预逻辑
├── store/
│   └── gameStore.ts         # Pinia 全局状态
├── storage/
│   └── StorageLayer.ts      # IndexedDB 封装
├── types/
│   └── index.ts             # 类型定义
├── composables/
│   └── usePanelState.ts     # 面板状态管理
├── data/
│   └── defaultWorld.ts      # 初始世界数据
└── directives/
    └── tooltip.ts           # 自定义 tooltip 指令
```

## 测试

```bash
# 运行全部测试 (335 个)
npm test

# 运行特定测试文件
npx vitest run src/engine/WorldSimulator.test.ts
```

测试覆盖：
- 引擎层：AI 调用、重试逻辑、JSON 解析容错、月度推演流程
- 存储层：IndexedDB 读写、导入导出
- 组件层：事件筛选、NPC 搜索、面板交互、教程流程
- 属性测试：fast-check 验证关键不变量
