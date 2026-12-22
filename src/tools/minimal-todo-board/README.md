# Minimal Todo Board

极简三列待办看板：To do / In progress / Done。支持按钮、键盘（`Alt+←/→/↑/↓`）与拖拽移动排序，卡片可编辑删除，另有 Clear done / Reset。

## 文件

- `todo.ts` — 纯逻辑：三列任务表、增删改、移动与排序、防御式解析与序列化；无 DOM 依赖。
- `MinimalTodoBoard.astro` — 看板界面、事件绑定、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/minimal-todo-board/>。

## 依赖

组件层依赖 `../ui.css` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `todo.ts` 可单独 import 复用。任务保存在本浏览器 `localStorage`（`felix-minimal-todo-board`），无后端、无登录。
