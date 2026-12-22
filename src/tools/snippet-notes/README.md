# Snippet Notes

摘抄笔记本：记录引文 / 段落 / 代码片段，附带来源与标签，支持关键词、标签、类型筛选，编辑复制，导出 Markdown / JSON。

快捷键：`Ctrl/⌘ + Enter` 添加笔记。数据保存在本浏览器。

## 文件

- `notes.ts` — 纯逻辑：笔记增删改、标签解析与去重、筛选、MD / JSON 导出、防御式解析；无 DOM 依赖。
- `SnippetNotes.astro` — 表单、卡片列表、筛选 chips、导出下载、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/snippet-notes/>。

## 依赖

组件层依赖 `../ui.css`、`../shared/clipboard.ts` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `notes.ts` 可单独 import 复用。笔记保存在本浏览器 `localStorage`（`felix-snippet-notes`），无后端。
