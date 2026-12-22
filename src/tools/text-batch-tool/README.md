# Text Batch Tool

批量文本处理：去空白 / 去空行、大小写、查找替换（支持正则）、去重、排序、编号，并显示处理统计。

## 文件

- `transform.ts` — 纯逻辑：`transformText(input, options)`、行数摘要；无 DOM 依赖。
- `TextBatchTool.astro` — 界面、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/text-batch-tool/>。

## 依赖

组件层依赖 `../ui.css`、`../shared/clipboard.ts` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `transform.ts` 可单独 import 复用。无后端、无持久化。
