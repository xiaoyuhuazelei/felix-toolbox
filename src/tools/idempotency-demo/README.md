# Idempotency Demo

幂等原理交互演示，两个并列场景共用「幂等 key + 只执行一次副作用」机制：

- **Create · place order**：`New request` 准备 key → `Submit order` 下单 → `Resend` 重放同一 key，订单表不增行。
- **State change · pay order**：`New payment request` → `Pay now` 把 pending 改为 paid，写 1 条流水 + 1 次通知；`Retry` 返回「已处理」，零副作用。

改状态、扣库存、退款、发通知都是同一类问题：同一请求重复到达，系统只执行一次，后续返回已有结果。

## 文件

- `logic.ts` — 纯逻辑：订单提交与去重、支付状态机、防御式读取 `localStorage`；无 DOM 依赖。
- `IdempotencyDemo.astro` — 两个 tab、界面、挂载脚本与局部样式。

## 本地运行

本工具是站点的一部分，没有独立入口。在仓库根目录：

```bash
npm install
npm run dev
```

打开 <http://localhost:4321/tools/idempotency-demo/>。

## 依赖

组件层依赖 `../ui.css` 与项目共享样式，需在 Astro 项目内运行；逻辑层 `logic.ts` 可单独 import 复用。订单与支付状态保存在本浏览器 `localStorage`（`felix-idempotency-orders`、`felix-idempotency-payment`），无后端。服务端参考实现见仓库根目录 `backend-demos/`（FastAPI + sqlite3）。
