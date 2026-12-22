# Felix — Toolbox

> Build small, solid, useful things.

**Felix** 是一名后端工程师，主要做 Go 服务、API 和数据一致性。这里是他的工作台：一批「一次只做一件事」的小工具，加上几个把后端概念（幂等、锁、HTTP 调试）变得看得见、点得动的交互演示。偏好无聊但可靠的技术、清晰的边界，以及不需要登录就能用的软件。

**站点链接**：[felix-toolbox.app.workbuddy.host](https://felix-toolbox.app.workbuddy.host/?sharecode=IF3R6NHQIX)（沙盒托管；当前线上是早期快照，本地最新版见下面的 Quick start）。正式部署时替换 `src/data/site.ts` 与 `astro.config.mjs` 里的域名。

**源码仓库**：[github.com/xiaoyuhuazelei/felix-toolbox](https://github.com/xiaoyuhuazelei/felix-toolbox)（MIT）。

站点用 Astro 生成纯静态页面，收录 12 个实用小工具的入口；每张卡片都能点进独立页面。其中 **10 个工具已可用**（5 个纯前端工具 + 幂等请求演示、库存锁对比演示、极简待办看板、摘抄笔记、HTTP 调试器），代码按工具独立放在 `src/tools/<slug>/`，与站点骨架完全隔离；其余 2 个仍是骨架占位（Coming soon + 计划功能）。全站无数据库、无登录、无后台管理。

- 技术栈：Astro 7（`output: 'static'`）+ TypeScript，零第三方 UI 组件、零外部字体请求
- 主题：浅色 / 深色双主题，首屏无闪白，选择结果写入 `localStorage`
- 交互：仅少量原生客户端脚本（主题切换、Tools 页类型筛选、Blog 页分类筛选，以及 10 个工具各自的浏览器端逻辑）
- 托管：Cloudflare Pages（也兼容任意静态托管）
- 许可：[MIT](LICENSE) — 可复用、可改造，欢迎署名，见文件末尾备注
- 换电脑 / 给别人：先看 [QUICKSTART.md](QUICKSTART.md)（几分钟拉起整套站点）

## 页面与路由

| 路由 | 文件 | 说明 |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：标语、简介、收藏索引卡、12 张工具卡片 |
| `/tools/` | `src/pages/tools/index.astro` | 全部工具列表，支持按标签（纯前端 / SQLite Demo / Backend Demo）筛选 |
| `/tools/<slug>/` | `src/pages/tools/[slug].astro` | 12 个工具独立页面（构建时由 `src/data/tools.ts` 自动生成）；已上线工具挂载 `src/tools/<slug>/` 组件，其余显示占位 |
| `/blog/` | `src/pages/blog/index.astro` | 博客骨架：预留 Go / Backend / Game Server / Tooling 四个分类与 4 条计划稿 |
| `/about/` | `src/pages/about.astro` | 个人介绍、理念、联系方式、GitHub / Upwork 链接 |
| `/404.html` | `src/pages/404.astro` | 未找到页面 |

带筛选的直达链接也可用：`/tools/#client`、`/tools/#sqlite`、`/tools/#backend`、`/blog/#go`、`/blog/#backend`、`/blog/#game-server`、`/blog/#tooling`。

## 目录结构

```text
toolsDev/
├── astro.config.mjs          # Astro 配置：静态输出、sitemap、Shiki 代码高亮
├── package.json              # 依赖与脚本
├── tsconfig.json             # TypeScript 严格模式配置
├── .nvmrc                    # 本地 Node 版本提示（22.23.4）
├── README.md                 # 本文件：项目总览
├── QUICKSTART.md             # 本地一键启动 / 新机器部署步骤 / 排错
├── LICENSE                   # MIT 许可 + 复用备注
├── public/
│   ├── favicon.svg           # 站点图标
│   ├── robots.txt            # 允许抓取
│   └── _headers              # Cloudflare Pages 响应头：/_astro/* 长期强缓存
├── docs/
│   └── ADDING_TOOLS.md       # 后续新增工具 / 替换占位页 / 写博客的操作说明
└── src/
    ├── data/
    │   ├── site.ts           # 站点名、URL、邮箱、社交链接、About 文案与理念
    │   ├── tools.ts          # 12 个工具数据源（首页、Tools 页、详情页共用）
    │   └── posts.ts          # 博客分类与 4 条计划稿占位
    ├── layouts/
    │   └── BaseLayout.astro  # HTML 外壳：meta / canonical / OG、主题预置脚本、页头页脚
    ├── components/
    │   ├── Header.astro      # 顶部导航：Home | Tools | Blog | About + 主题切换
    │   ├── Footer.astro      # 页脚：联系 CTA、社交链接、版权
    │   ├── PageHead.astro    # 内页标题区（eyebrow / h1 / 描述）
    │   ├── ThemeToggle.astro # 浅/深色切换按钮与持久化脚本
    │   └── ToolCard.astro    # 统一的工具卡片
    ├── pages/
    │   ├── index.astro
    │   ├── tools/index.astro
    │   ├── tools/[slug].astro
    │   ├── blog/index.astro
    │   ├── about.astro
    │   └── 404.astro
    ├── tools/                   # 工具实现，全部与站点代码隔离，可单独抽取复用
    │   ├── registry.ts          # slug → 工具组件注册表（详情页只从这里取组件）
    │   ├── ui.css               # 工具共用 UI 基元样式（面板 / 输入 / 按钮 / 复制等）
    │   ├── shared/
    │   │   └── clipboard.ts     # 剪贴板复制与按钮反馈
    │   ├── cron-preview-validator/
    │   │   ├── cron.ts          # 纯逻辑：解析表达式、计算下次运行时间
    │   │   └── CronPreviewValidator.astro  # 界面 + 挂载脚本 + 局部样式
    │   ├── timestamp-timezone-converter/   # convert.ts + TimestampTimezoneConverter.astro
    │   ├── text-batch-tool/                # transform.ts + TextBatchTool.astro
    │   ├── base64-encode-decode/           # base64.ts + Base64Tool.astro
    │   ├── color-converter/                # color.ts + ColorConverter.astro
    │   ├── idempotency-demo/               # logic.ts + IdempotencyDemo.astro（创建订单 + 支付改状态两个场景，同一套幂等 key 机制）
    │   ├── inventory-lock-demo/            # logic.ts + InventoryLockDemo.astro（无锁 / 悲观锁 / 乐观锁模拟）
    │   ├── minimal-todo-board/             # todo.ts + MinimalTodoBoard.astro（三列待办、拖拽/键盘排序、本地持久化）
    │   ├── snippet-notes/                  # notes.ts + SnippetNotes.astro（摘抄/来源/标签、搜索筛选、MD/JSON 导出）
    │   └── simple-http-tester/             # http.ts + SimpleHttpTester.astro（离线 Mock / 真实 fetch、请求 composing、响应检查、curl 与保存）
    └── styles/
        └── global.css        # 全站样式：设计变量、浅深主题、响应式、代码块样式
├── backend-demos/               # 独立的 FastAPI + sqlite3 参考服务（不参与 Astro 构建）
│   ├── main.py                  # 页面路由 + 全部 API（uvicorn 启动）
│   ├── db.py                    # 建表 SQL 与连接配置
│   ├── templates/               # 幂等 / 库存锁两个服务端演示页
│   └── static/style.css         # 两页共用样式
```

## 依赖清单

`package.json`：

| 依赖 | 版本 | 用途 |
| --- | --- | --- |
| `astro` | `^7.5.3` | 静态站点生成 |
| `@astrojs/sitemap` | `^3.7.8` | 构建时生成 `sitemap-index.xml` |
| `@astrojs/check` | `^0.9.12` | `astro check` 类型检查（dev） |
| `typescript` | `^6.0.3` | TypeScript 支持（dev） |

运行环境：**Node.js >= 22.23.4**（Astro 7 要求，`.nvmrc` 与 `package.json#engines` 已写明）、npm >= 9.6.5。

## 本地运行

换电脑或第一次拉取，直接看 [QUICKSTART.md](QUICKSTART.md) 的一键命令；下面保留完整步骤与排错表。

```bash
# 1. 安装依赖（Node 22.23.4）
npm install

# 2. 启动开发服务器（默认 http://localhost:4321）
npm run dev

# 3. 类型检查 + 生产构建（输出到 dist/）
npm run build

# 4. 本地预览生产构建结果
npm run preview
```

如果本机同时装了多个 Node 版本，建议先 `nvm use`（读取 `.nvmrc`）。仅构建不检查类型可运行 `npx astro build`。

## 部署到 Cloudflare Pages

### 方式一：连接 Git 仓库（推荐）

1. 把项目推送到 GitHub / GitLab。
2. 进入 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，选择仓库。
3. 构建设置：
   - Framework preset：`Astro`（或 None，手动填写下面两项）
   - Build command：`npm run build`
   - Build output directory：`dist`
4. 环境变量（Settings → Environment variables）：
   - `NODE_VERSION` = `22.23.4`（与 `.nvmrc` 一致）
   - `SITE_URL` = `https://你的域名`（用于 canonical / sitemap / OG 的绝对地址；不设则使用 `astro.config.mjs` 里的默认值）
5. 点击 **Save and Deploy**。之后每次 push 到主分支会自动构建发布，PR 会生成预览地址。

### 方式二：本地构建后用 Wrangler 直接上传

```bash
npm run build
npx wrangler pages deploy dist --project-name felix-toolbox
```

首次会提示登录 Cloudflare 账号并创建项目。

### 部署前请替换的占位内容

| 位置 | 需要替换 |
| --- | --- |
| `src/data/site.ts` | `site.url`（真实域名）、`site.email`、`socials` 里的 Upwork 链接与 `mailto`（GitHub 已填 `https://github.com/xiaoyuhuazelei`） |
| `astro.config.mjs` | `site` 默认域名（或构建时用 `SITE_URL` 覆盖） |
| `public/favicon.svg` | 可替换为正式图标 |
| `public/_headers` | 已为 `/_astro/*` 设置 `Cache-Control: public, max-age=31536000, immutable`，一般无需修改 |

### 缓存策略说明

- HTML 由 Cloudflare Pages 默认策略处理；`/_astro/*` 文件名带内容哈希，已在 `public/_headers` 中设置长期强缓存。
- 无数据库、无服务端逻辑；唯一的第三方请求是 `BaseLayout.astro` 里为沙盒托管加入的匿名访问统计脚本（`@tencent-ai/workbuddy-analytics`），不需要可直接删掉那一行 `script`。

## 当前状态

- 首页、Tools、Blog、About、404 已完成。
- **已上线 10 个工具**（详情页右侧状态为 `Live`，卡片显示 `Live now`）：
  1. Cron Preview & Validator — 五段表达式解析、英文明细、未来 8 次运行时间（本地时区）、错误提示
  2. Timestamp & Timezone Converter — Unix 秒/毫秒、ISO 8601、本地时间互转，8 个时区对照
  3. Text Batch Tool — 去空白、去空行、大小写、查找替换（支持正则）、去重、排序、编号
  4. Base64 Encode / Decode — UTF-8 编解码、URL-safe、data URL 与文件编码、错误提示
  5. Color Converter — HEX / RGB / HSL / OKLCH 互转、WCAG AA/AAA 对比、调色板与 CSS 变量
  6. Idempotency Demo — 两个并列场景共用「幂等 key + 只执行一次副作用」：创建订单（New request 准备 key → Submit order 下单，Resend 重放不增行）；支付改状态（New payment request → Pay now 把 pending 改为 paid，写 1 条流水 + 1 次通知，Retry 返回「已处理」不重复触发）
  7. Inventory Lock Demo — 库存 3、并发 5 请求，对比无锁超卖、悲观锁排队、乐观锁版本冲突与重试
  8. Minimal Todo Board — To do / In progress / Done 三列，按钮、键盘或拖拽移动与排序，任务保存在本浏览器
  9. Snippet Notes — 摘抄/段落/代码片段 + 来源 + 标签，关键词/标签/类型筛选，编辑复制，导出 Markdown / JSON
  10. Simple HTTP Tester — 组成 method/URL/headers/query/JSON body，离线 Mock 回显或真实 fetch，检查 status/headers/timing/body，保存请求与复制 curl
- 其余 2 个（SQLite Demo 2 个）仍是占位骨架（“Coming soon” + 计划功能）；其中「单词记忆工具 / Word Flashcard」标记为 `existing: true`，占位文案显示已有原型。
- 后端原理演示与待办看板在静态站里用浏览器端逻辑镜像数据库语义（UNIQUE key / version 条件更新 / 互斥队列模拟 `BEGIN IMMEDIATE` / 有序任务表）；`backend-demos/` 另存 FastAPI + `sqlite3` 服务端参考实现，启动方式见该目录的 README。
- 每个已上线工具一个独立目录 `src/tools/<slug>/`：纯逻辑 `.ts`（无 DOM、可单测）+ 自包含的 `.astro` 组件；站点详情页只通过 `src/tools/registry.ts` 挂载组件，不混入工具代码。
- 博客为列表骨架：4 个分类 + 4 条计划稿，没有文章详情页。

## 后续扩展

新增工具、实现占位工具、增加工具类型、新增博客分类或文章，见 [`docs/ADDING_TOOLS.md`](docs/ADDING_TOOLS.md)。

修改工具数据只需要编辑 `src/data/tools.ts` 一个数组；给工具加 `live: true` 并在 `src/tools/registry.ts` 登记组件后，首页、Tools 页、筛选计数和详情路由都会自动同步。

## 开源与复用

- 许可：[MIT](LICENSE)。单个工具的逻辑层是纯 `.ts`（无 DOM、结构化返回），可单独复用；组件层依赖 `src/tools/ui.css` 与项目共享样式，需在 Astro 项目内运行。
- 每个工具目录内有一份简短 `README.md`，说明用途、文件构成和页面路径。
- 备注：欢迎学习、复用单个工具；若基于它们做东西，请注明来源，不要把整套合集当作自己的作品集重新发布。
