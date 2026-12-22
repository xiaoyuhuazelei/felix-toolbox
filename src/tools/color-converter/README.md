# Color Converter

HEX / RGB / HSL / OKLCH 互转，WCAG AA / AAA 对比度检查，调色板与 CSS 变量导出，支持本地保存。

## 文件

- `color.ts` — 纯逻辑：各色彩空间解析与格式化、对比度计算、预设常量；无 DOM 依赖。
- `ColorConverter.astro` — 界面、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/color-converter/>。

## 依赖

组件层依赖 `../ui.css`、`../shared/clipboard.ts` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `color.ts` 可单独 import 复用。保存的调色板在本浏览器 `localStorage`，无后端。
