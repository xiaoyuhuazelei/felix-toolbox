/**
 * 工具合集数据源。
 *
 * 首页、Tools 页和每个工具详情页都从这一个数组生成。
 * 新增工具：在 tools 数组末尾追加一条记录即可，路由页面会自动生成。
 * 详细步骤见 docs/ADDING_TOOLS.md。
 */

/** 三种工具类型；key 用于筛选和样式，label 是页面展示的标签文案。 */
export const toolTypes = ['client', 'sqlite', 'backend'] as const;
export type ToolType = (typeof toolTypes)[number];

export interface ToolTypeMeta {
  /** 卡片与页面上展示的标签文字 */
  label: string;
  /** 首页索引卡里的短说明 */
  indexNote: string;
  /** Tools 页图例里的说明 */
  description: string;
  /** 工具详情页里的当前阶段说明 */
  stage: string;
}

export const toolTypeMeta: Record<ToolType, ToolTypeMeta> = {
  client: {
    label: '纯前端',
    indexNote: 'browser only',
    description: 'Runs entirely in your browser — no backend, no account, no data leaves the page.',
    stage: 'Planned as a single static page — no account, no server.',
  },
  sqlite: {
    label: 'SQLite Demo',
    indexNote: 'standalone + SQLite',
    description: 'A product-style tool backed by a local SQLite database, shipped as a standalone demo app.',
    stage: 'Planned as a standalone SQLite demo. This site stays static.',
  },
  backend: {
    label: 'Backend Demo',
    indexNote: 'separate service',
    description: 'A focused backend experiment with its own service, API, and interactive demo.',
    stage: 'Planned as a separate backend service with its own demo.',
  },
};

export interface Tool {
  /** URL 片段：最终页面地址为 /tools/<slug>/，只用小写字母、数字和连字符 */
  slug: string;
  /** 展示序号，从 1 开始；Cards 与详情页共用 */
  index: number;
  /** 英文主名称 */
  name: string;
  /** 中文名称，作为副标题展示 */
  nameZh: string;
  /** 一句话描述（卡片与页面 meta description 共用） */
  description: string;
  /** 工具类型 */
  type: ToolType;
  /** 运行方式说明（展示在详情页侧栏） */
  runtime: string;
  /** 页面里列出的功能范围（已上线工具为功能说明，占位工具为功能计划，3 条左右） */
  plan: string[];
  /** 已在详情页上线可用时为 true：页面挂载 src/tools/<slug>/ 里的独立组件 */
  live?: boolean;
  /** 已有可用原型时为 true，只影响占位文案 */
  existing?: boolean;
}

export const tools: Tool[] = [
  {
    slug: 'cron-preview-validator',
    index: 1,
    name: 'Cron Preview & Validator',
    nameZh: 'Cron 表达式预览校验器',
    description:
      'Type a cron expression and read it back as plain-language schedules and upcoming run times.',
    type: 'client',
    runtime: 'Browser only · nothing leaves your device',
    live: true,
    plan: [
      'Parse standard five-field cron expressions with human-readable error messages.',
      'Preview the next run times in your local timezone.',
      'Explain every field in plain English as you type.',
    ],
  },
  {
    slug: 'timestamp-timezone-converter',
    index: 2,
    name: 'Timestamp & Timezone Converter',
    nameZh: '时间戳时区转换',
    description:
      'Convert between Unix timestamps, ISO dates, and local times across timezones.',
    type: 'client',
    runtime: 'Browser only · native Intl APIs',
    live: true,
    plan: [
      'Convert between Unix seconds, milliseconds, ISO 8601, and local time.',
      'Compare the same instant across several timezones side by side.',
      'Copy any converted value in one click.',
    ],
  },
  {
    slug: 'text-batch-tool',
    index: 3,
    name: 'Text Batch Tool',
    nameZh: '文本批量处理工具',
    description:
      'Clean, transform, and reshape lists of text with a stack of small repeatable operations.',
    type: 'client',
    runtime: 'Browser only · works offline once loaded',
    live: true,
    plan: [
      'Trim, deduplicate, sort, filter, and number lines in bulk.',
      'Chain find-and-replace steps with a live before/after preview.',
      'Export the cleaned result as plain text.',
    ],
  },
  {
    slug: 'base64-encode-decode',
    index: 4,
    name: 'Base64 Encode / Decode',
    nameZh: 'Base64 编解码',
    description:
      'Encode and decode Base64 text, URLs, and files with UTF-8 handled correctly.',
    type: 'client',
    runtime: 'Browser only · local text and file processing',
    live: true,
    plan: [
      'Encode and decode text with correct UTF-8 handling.',
      'Support URL-safe Base64 and file input.',
      'Report malformed input clearly instead of failing silently.',
    ],
  },
  {
    slug: 'color-converter',
    index: 5,
    name: 'Color Converter',
    nameZh: '颜色转换取色器',
    description:
      'Pick a color and convert it between HEX, RGB, HSL, and OKLCH with quick contrast checks.',
    type: 'client',
    runtime: 'Browser only · no uploads or accounts',
    live: true,
    plan: [
      'Convert between HEX, RGB, HSL, and OKLCH.',
      'Check WCAG contrast against light and dark surfaces.',
      'Save a small palette and copy CSS variables.',
    ],
  },
  {
    slug: 'sentence-flashcard',
    index: 6,
    name: 'Sentence Flashcard',
    nameZh: '英文句子卡片复习',
    description:
      'Review English sentences in short spaced-repetition sessions with a personal deck.',
    type: 'sqlite',
    runtime: 'SQLite-backed demo · standalone app planned',
    plan: [
      'Keep sentence decks in a single local SQLite database.',
      'Review cards in short sessions with a simple spaced-repetition schedule.',
      'Track easy, hard, and forgotten cards over time.',
    ],
  },
  {
    slug: 'snippet-notes',
    index: 7,
    name: 'Snippet Notes',
    nameZh: '摘抄笔记工具',
    description:
      'Save quotes, passages, and code snippets in one searchable, taggable notebook.',
    type: 'sqlite',
    runtime: 'Browser demo · local notebook in this browser',
    live: true,
    plan: [
      'Capture quotes, passages, and code snippets with source and tags.',
      'Search and filter the notebook by keyword, tag, or kind; edit and copy notes.',
      'Export everything as Markdown or JSON; notes stay in this browser.',
    ],
  },
  {
    slug: 'minimal-todo-board',
    index: 8,
    name: 'Minimal Todo Board',
    nameZh: '极简待办看板',
    description:
      'A calm, single-user task board with just enough structure to finish what matters.',
    type: 'sqlite',
    runtime: 'Browser demo · mirrors a local SQLite task table',
    live: true,
    plan: [
      'Three fixed columns: to do, in progress, and done.',
      'Move and reorder tasks with buttons, keyboard shortcuts, or drag and drop.',
      'Keep tasks in this browser with no account or setup.',
    ],
  },
  {
    slug: 'idempotency-demo',
    index: 9,
    name: 'Idempotency Demo',
    nameZh: '幂等请求演示',
    description:
      'One idempotency key, one side effect — compare duplicate orders with repeated payments that must not fire twice.',
    type: 'backend',
    runtime: 'Browser demo · mirrors the FastAPI + SQLite reference in backend-demos/',
    live: true,
    plan: [
      'Create: prepare a key, place an order, replay it — no second row.',
      'State change: pay pending → paid once; retries add no ledger entry or notification.',
      'Both scenes share the same key mechanism and reset in this browser.',
    ],
  },
  {
    slug: 'inventory-lock-demo',
    index: 10,
    name: 'Inventory Lock Demo',
    nameZh: '库存锁对比演示',
    description:
      'Watch optimistic and pessimistic locking compete for the last items in stock.',
    type: 'backend',
    runtime: 'Browser demo · mirrors the FastAPI + SQLite reference in backend-demos/',
    live: true,
    plan: [
      'Race five concurrent orders for the last three items in stock.',
      'Compare lost updates, a pessimistic write lock, and optimistic version checks.',
      'Read the final stock, success/failure counts, and retries per request.',
    ],
  },
  {
    slug: 'simple-http-tester',
    index: 11,
    name: 'Simple HTTP Tester',
    nameZh: 'HTTP 简易调试器',
    description:
      'Send HTTP requests and inspect status, headers, timing, and body without the clutter.',
    type: 'backend',
    runtime: 'Browser demo · offline mock + live fetch (CORS applies)',
    live: true,
    plan: [
      'Compose methods, headers, query strings, and JSON bodies.',
      'Inspect response status, headers, timing, and body — offline mock or live fetch.',
      'Save reusable requests and copy them as curl commands.',
    ],
  },
  {
    slug: 'word-flashcard',
    index: 12,
    name: 'Word Flashcard',
    nameZh: '单词记忆工具',
    description:
      'A lightweight vocabulary review tool that schedules the right words for the right day.',
    type: 'sqlite',
    runtime: 'SQLite-backed demo · existing prototype',
    existing: true,
    plan: [
      'Review vocabulary in short, focused sessions.',
      'Store words, decks, and progress in SQLite.',
      'Schedule the next review with a practical spaced-repetition model.',
    ],
  },
];

/** 按类型统计工具数量（首页索引卡、筛选按钮共用）。 */
export function countToolsByType(type: ToolType): number {
  return tools.filter((tool) => tool.type === type).length;
}

/** 把序号格式化为 01、02… 形式。 */
export function formatToolIndex(index: number): string {
  return String(index).padStart(2, '0');
}
