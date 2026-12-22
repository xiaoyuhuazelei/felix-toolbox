# 后续操作说明：新增工具、实现工具、写博客

全站所有工具都由 `src/data/tools.ts` 里的 `tools` 数组驱动：首页卡片、Tools 页列表、筛选按钮计数（通过 `countToolsByType` 自动统计）、以及 12 个独立路由页面 `/tools/<slug>/` 都是构建时从这个数组生成的，不需要逐页改 HTML。

工具本身的代码全部放在 `src/tools/` 下，与站点页面隔离：

```text
src/tools/
├── registry.ts          # slug → 组件 的唯一注册表；详情页只从这里取组件挂载
├── ui.css               # 工具共用 UI 基元（面板、输入框、按钮、校验提示、复制按钮…）
├── shared/clipboard.ts  # 剪贴板复制 + 按钮 “Copied” 反馈
└── <slug>/
    ├── <name>.ts        # 纯逻辑：不碰 DOM，可单独测试、可移植到别处
    └── <Name>.astro     # 界面 + <script> 挂载脚本 + <style is:global> 局部样式
```

`src/pages/tools/[slug].astro` 只负责外壳：通过 `getToolComponent(tool.slug)` 拿到组件就渲染在 `.tool-slot` 里，拿不到就继续渲染占位面板。工具代码不会出现在别的页面，也不会被打包进首页 / Tools 页的脚本。

## 1. 新增一个工具（只做入口骨架）

在 `src/data/tools.ts` 的 `tools` 数组末尾追加一条对象：

```ts
{
  slug: 'json-diff-viewer',        // 小写字母、数字、连字符；生成 /tools/json-diff-viewer/
  index: 13,                       // 展示序号，接在现有 12 之后
  name: 'JSON Diff Viewer',        // 英文主标题
  nameZh: 'JSON 对比查看器',        // 中文副标题
  description: 'Compare two JSON documents and highlight every added, removed, or changed field.',
  type: 'client',                  // 'client' | 'sqlite' | 'backend'
  runtime: 'Browser only · nothing leaves your device',
  plan: [
    'Paste two JSON documents and see a structured diff.',
    'Highlight added, removed, and changed fields.',
    'Copy the result as a compact patch.',
  ],
  // live: true,                   // 已在 src/tools/<slug>/ 实现并挂载时填写
  // existing: true,               // 只有已有可用原型、但还没在本站上线时才填写
},
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `slug` | 是 | 唯一 URL 片段，只用小写字母、数字、连字符；不要与已有 slug 重复 |
| `index` | 是 | 展示序号（从 1 开始），卡片角标、详情页顺序、上一/下一工具分页都按它排序 |
| `name` | 是 | 英文名称，用作卡片标题、详情页 h1 与页面标题 |
| `nameZh` | 是 | 中文名称，展示在标题下方 |
| `description` | 是 | 一句话描述，卡片与页面 meta description 共用 |
| `type` | 是 | `client`（纯前端）、`sqlite`（SQLite Demo）、`backend`（Backend Demo） |
| `runtime` | 是 | 运行方式说明，展示在详情页右侧 “Tool details” 里 |
| `plan` | 是 | 功能列表，建议 3 条、每条一句完整英文；已上线工具显示在 “What it does”，占位工具显示在 “What it will do” |
| `live` | 否 | 设为 `true` 表示工具已实现：详情页挂载 `src/tools/registry.ts` 里对应组件，卡片状态显示 “Live now”，详情页状态显示 “Live” 并出现 “Open the tool” 按钮 |
| `existing` | 否 | 设为 `true` 时卡片状态显示 “Prototype exists”，详情页占位文案改为“原型已存在”版本（仅对未上线工具有效） |

保存后本地验证：

```bash
npm run build
npm run preview
# 打开 http://localhost:4321/tools/json-diff-viewer/
```

不需要改导航、首页或 Tools 页模板。工具数（`12 tools in the box`、筛选计数、`Showing x of y`）都会自动更新。

## 2. 把某个工具的占位页实现为真实工具

### 纯前端工具 / 浏览器端演示（`type: 'client'`、`type: 'backend'` 的已上线项）

现在的 10 个已上线工具就是范本，直接照抄结构即可：

| 工具 | 纯逻辑 | 组件 |
| --- | --- | --- |
| Cron Preview & Validator | `src/tools/cron-preview-validator/cron.ts` | `CronPreviewValidator.astro` |
| Timestamp & Timezone Converter | `src/tools/timestamp-timezone-converter/convert.ts` | `TimestampTimezoneConverter.astro` |
| Text Batch Tool | `src/tools/text-batch-tool/transform.ts` | `TextBatchTool.astro` |
| Base64 Encode / Decode | `src/tools/base64-encode-decode/base64.ts` | `Base64Tool.astro` |
| Color Converter | `src/tools/color-converter/color.ts` | `ColorConverter.astro` |
| Idempotency Demo | `src/tools/idempotency-demo/logic.ts` | `IdempotencyDemo.astro` |
| Inventory Lock Demo | `src/tools/inventory-lock-demo/logic.ts` | `InventoryLockDemo.astro` |
| Minimal Todo Board | `src/tools/minimal-todo-board/todo.ts` | `MinimalTodoBoard.astro` |
| Snippet Notes | `src/tools/snippet-notes/notes.ts` | `SnippetNotes.astro` |
| Simple HTTP Tester | `src/tools/simple-http-tester/http.ts` | `SimpleHttpTester.astro` |

新增一个纯前端工具分三步：

1. 新建目录 `src/tools/<slug>/`，拆成两个文件：
   - `<name>.ts`：纯逻辑，导出常量、类型和纯函数。不访问 `document` / `window`，方便以后单独搬走或写单测；解析失败返回 `{ ok: false, error }` 这类结构化结果，不要 `throw` 到界面层。
   - `<Name>.astro`：frontmatter 里 `import '../ui.css';`，写界面结构 + 底部 `<script>`（从 `./<name>.ts` 导入逻辑，用 `document.querySelector('[data-xxx-tool]')` 挂载，全部事件监听写在组件自己的根节点内）；样式写在 `<style is:global>` 里，类名加工具前缀（如 `.cron-*`、`.b64-*`），共用外观直接复用 `tu-panel` / `tu-input` / `tu-btn` / `tu-error` / `tu-copy` 等 `ui.css` 基元。复制用 `import { copyText, flashCopied } from '../shared/clipboard'`。
2. 在 `src/tools/registry.ts` 里 `import` 该组件，并在 `toolComponents` 对象里加一行 `'<slug>': <Name>`。
3. 在 `src/data/tools.ts` 里给对应工具加 `live: true`。

不需要改 `src/pages/tools/[slug].astro`：它已经会根据注册表自动切换——有组件则渲染工具（右侧状态 `Live`、“Open the tool” 锚点按钮、下方标题变成 “What it does”），没有组件则继续显示占位面板。`live` 标记和注册表不一致时会在构建时直接报错，不会悄悄显示错状态。

> 约定：工具目录之间不要互相引用；共用能力放 `src/tools/shared/` 或 `src/tools/ui.css`。工具样式只在渲染了该组件的页面加载，其他页面不会带上。

### 后端原理演示：浏览器镜像 + 服务端参考实现

幂等请求演示与库存锁对比演示已在静态站里做成可点击的交互页：`src/tools/<slug>/logic.ts` 用纯逻辑镜像 SQLite 语义（`idempotency_key` 唯一约束、带 `version` 条件的更新、用互斥队列模拟 `BEGIN IMMEDIATE`），并通过 `setTimeout` 放大竞态窗口保证结果确定；订单表存在 `localStorage`，库存状态只在当前页面会话内有效。

同时保留了 `backend-demos/` 作为 FastAPI + `sqlite3` 的服务端参考实现（页面路由、接口、建表 SQL 与启动命令见该目录的 README）；它不参与 Astro 构建，不部署就不会影响静态页。注意：只改动 `backend-demos/` 或只启动本地 Python 服务，线上静态站不会自动变化；要让站点页面本身可用，必须按上面的 `live: true` + 注册表方式接进 `src/tools/` 并重新构建 / 发布。

### 其余 SQLite Demo / Backend Demo（后续单独开发）

按需求，这些工具以后是**独立应用 / 独立服务**，本仓库继续保持纯静态：

1. 在单独仓库或子项目里开发并部署（例如 Cloudflare Pages / Fly.io / 自己的服务器），拿到公开地址。
2. 回到本仓库做两处最小改动：
   - 在 `src/data/tools.ts` 给该工具加一个 `demoUrl` 字段（自行扩展 `Tool` 接口），填上外部地址。
   - 在 `ToolCard.astro` 与 `src/pages/tools/[slug].astro` 中，当 `tool.demoUrl` 存在时把 “Open page / Open the tool” 指向外部地址（`target="_blank" rel="noopener noreferrer"`），并把 `existing` 设为 `true`。
3. 更新 `docs`、README 里的状态说明即可，无需改构建配置。

在未实现前，详情页只展示 “Coming soon”、计划功能与占位说明，不加载任何工具逻辑。

## 3. 新增 / 调整工具类型标签

工具类型定义在 `src/data/tools.ts`：

- `toolTypes`：数组顺序决定筛选按钮顺序与首页索引卡行顺序。
- `toolTypeMeta`：每种类型的 `label`（页面标签文字）、`indexNote`（首页索引卡短说明）、`description`（Tools 页图例说明）、`stage`（详情页占位说明）。

如果要新增第四种类型（例如 `cli`）：

1. 在 `toolTypes` 中加入 `'cli'`，在 `toolTypeMeta` 中补充对应四项文案。
2. 在 `src/styles/global.css` 中：
   - `:root` 与 `:root[data-theme='dark']` 里增加 `--cli` 与 `--cli-soft` 两个颜色变量；
   - 在 `.is-client / .is-sqlite / .is-backend` 那组规则后追加 `.is-cli { --type-color: var(--cli); --type-soft: var(--cli-soft); }`。
3. 把需要归类的工具 `type` 改成 `'cli'`。

筛选按钮、计数、卡片标签颜色、详情页标签都会自动生效。

## 4. 博客：分类与正式文章

当前博客是骨架，数据在 `src/data/posts.ts`：

- `postCategories`：预留分类 `go`、`backend`、`game-server`、`tooling`。
- `postCategoryMeta`：分类展示名与一句话说明。
- `plannedPosts`：4 条计划稿（标题、摘要、分类、阅读时长），列表页只展示它们并支持按分类筛选。

后续写法二选一：

- **轻量方案**：继续在 `src/data/posts.ts` 里维护文章数组，再新增 `src/pages/blog/[id].astro` 生成文章页；或者直接改为插入真实文章记录。需要调整时把列表页中的 `.planned-pill`、`Outline only · full article later` 文案改掉即可。
- **推荐方案**：等文章数量多起来后切换到 Astro Content Collections（`src/content/blog/<slug>.md`），列表页改为 `getCollection('blog')`；`global.css` 里已经准备好 `.prose`、`.astro-code` 等正文与代码高亮样式，`astro.config.mjs` 也已配置 Shiki `github-dark` 主题。分类筛选逻辑可以原样复用，只需把数据源从 `plannedPosts` 换成集合条目。

新增分类时：在 `postCategories` 与 `postCategoryMeta` 中各加一项，筛选按钮与 `#hash` 直达会自动生效。

## 5. 修改个人信息与文案

都在 `src/data/site.ts`：

- `site.url` / `site.email` / `site.socials`：域名、邮箱、GitHub、Upwork 链接（当前是 `TODO` 占位值）。
- `profile.intro` / `profile.heroSub`：首页两段简介。
- `profile.bio`：About 页正文段落；`profile.facts`：Quick facts 列表。
- `principles`：About 页理念卡片；`siteNotes`：About 页 “About this site” 三栏。

页头品牌名 `felix.` 在 `src/components/Header.astro` 与 `src/components/Footer.astro` 中直接写死；站点标题前缀来自 `site.name`。

## 6. 每次改完的检查清单

```bash
npm run check      # 仅类型检查（astro check）
npm run build      # 类型检查 + 构建，应输出 0 errors
npm run preview    # 本地预览 dist
```

- 新增工具后访问 `/tools/<新slug>/`，确认 200 且占位页正常、上一/下一工具链接正确。
- 实现工具后：确认详情页出现工具本体（没有残留占位面板）、右侧状态为 `Live` 且 “Open the tool” 能跳到工具；`/tools/` 与首页该卡片显示 “Live now”。
- 动过 `live` 或注册表：构建必须通过（不一致会直接报错），并确认工具交互可用、非法输入有明确提示、复制按钮有 `Copied` 反馈。
- 打开 `/tools/`，确认筛选按钮计数与卡片数量一致（改完筛选后刷新，`/tools/#client` 这类直达链接仍生效）。
- 手机宽度（约 390px）与桌面宽度各看一眼，确认无横向滚动条。
- 切换浅/深色并刷新，确认主题保持不变，工具面板在两种主题下都清晰可读。
- 若动过个人信息，确认首页、About、页脚、`mailto:` 链接一致。
