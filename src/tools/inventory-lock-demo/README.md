# Inventory Lock Demo

库存锁对比演示：初始库存 3，前端 `Promise.all` 同时发 5 个扣减请求，切换三种模式看结果。

- **无锁**：先读库存、等待再写回，后写覆盖前写 → 5 单成功、库存 2（超卖）。
- **悲观锁**：互斥队列模拟 `BEGIN IMMEDIATE`，串行扣减 → 3 成功 2 缺货、库存 0。
- **乐观锁**：`version` 条件更新 + 冲突重试 → 3 成功 2 缺货、库存 0，并显示重试次数。

## 文件

- `logic.ts` — 纯逻辑：`runBurst(mode)`、`createMutex()`、等待窗口常量；无 DOM 依赖。
- `InventoryLockDemo.astro` — 模式切换、结果区、每次请求的结果 chip、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/inventory-lock-demo/>。

## 依赖

组件层依赖 `../ui.css` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `logic.ts` 可单独 import 复用。结果在浏览器内计算，刷新即重置，无后端、无持久化。服务端参考实现见 `backend-demos/`（FastAPI + sqlite3）。
