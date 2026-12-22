# Timestamp & Timezone Converter

Unix 秒 / 毫秒、ISO 8601 与本地时间互转，并列出 8 个时区的对照时间。

## 文件

- `convert.ts` — 纯逻辑：`parseTimestamp`、`formatInZone`、时区偏移标签、时区列表；无 DOM 依赖。
- `TimestampTimezoneConverter.astro` — 界面、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/timestamp-timezone-converter/>。

## 依赖

组件层依赖 `../ui.css`、`../shared/clipboard.ts` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `convert.ts` 可单独 import 复用。无后端、无持久化。
