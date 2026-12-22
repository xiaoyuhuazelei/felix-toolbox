# Cron Preview & Validator

五段 cron 表达式解析与校验：逐字段说明、未来 8 次运行时间（本地时区）、常见预设与错误提示。

## 文件

- `cron.ts` — 纯逻辑：`parseCron`、`nextRuns`、时区偏移标签、相对时间提示；无 DOM 依赖。
- `CronPreviewValidator.astro` — 界面、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/cron-preview-validator/>。

## 依赖

组件层依赖 `../ui.css` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `cron.ts` 可单独 import 复用。无后端、无持久化。
