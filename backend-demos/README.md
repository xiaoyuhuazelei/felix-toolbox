# 后端原理交互演示合集（FastAPI + SQLite）

两个动手点几下就能理解后端概念的交互 Demo，不是生产工具：

1. **幂等请求演示**（`/demo/idempotency`）：同一个请求重复发送多次，不会生成多条订单。
2. **库存锁对比演示**（`/demo/inventory`）：库存 3 件、并发 5 个下单请求，对比无锁 / 悲观锁 / 乐观锁的结果。

不依赖任何外部接口、不需要登录或用户系统；后端只使用 Python 标准库 `sqlite3`，没有 ORM。

## 技术栈

- 后端：FastAPI + `sqlite3`（标准库），模板用 Jinja2（FastAPI 模板渲染的常规搭配）
- 前端：两个 HTML 页面 + 原生 JS（`fetch` + `Promise.all`），不引入前端框架、无构建步骤
- 存储：SQLite 单文件 `demo.db`，应用启动时自动建表

## 目录结构

```text
backend-demos/
├── main.py                 # FastAPI 主文件：页面路由 + 全部 API 接口 + 三种下单模式逻辑
├── db.py                   # SQLite 连接、建表 SQL、启动初始化、可调参数
├── templates/
│   ├── base.html           # 共用外壳：顶栏导航 + 样式引用
│   ├── index.html          # 演示导航页 /
│   ├── idempotency.html    # 幂等请求演示页
│   └── inventory.html      # 库存锁对比演示页
├── static/
│   └── style.css           # 两个演示页共用的一套样式
├── requirements.txt
└── README.md
```

运行时会在 `backend-demos/` 下自动生成 `demo.db`（以及 `demo.db-wal`、`demo.db-shm`）。

## 启动

需要 Python 3.10+。

```bash
cd backend-demos
pip install -r requirements.txt

# 启动（默认 http://127.0.0.1:8000）
uvicorn main:app --reload --port 8000
```

也可以直接 `python main.py` 启动（等价于监听 `127.0.0.1:8000`）。

- 演示导航：<http://127.0.0.1:8000/>
- 幂等请求演示：<http://127.0.0.1:8000/demo/idempotency>
- 库存锁对比演示：<http://127.0.0.1:8000/demo/inventory>
- 自动生成的接口文档（Swagger UI）：<http://127.0.0.1:8000/docs>

## 接口一览

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/` | 演示导航页 |
| GET | `/demo/idempotency` | 幂等请求演示页 |
| POST | `/demo/idempotency/order` | 提交订单，请求体 `{ "idempotency_key": "...", "amount": 99 }`（`amount` 可省略，默认 99） |
| GET | `/demo/idempotency/orders` | 返回订单表 `orders` 当前所有记录 |
| GET | `/demo/inventory` | 库存锁对比演示页 |
| GET | `/demo/inventory/state` | 当前库存与版本：`{ "stock": 3, "version": 0 }` |
| POST | `/demo/inventory/reset` | 重置库存为 3、`version` 归 0 |
| POST | `/demo/inventory/order` | 按 `mode` 下单，请求体 `{ "mode": "none" \| "pessimistic" \| "optimistic" }` |

建表语句在 `db.py` 的 `SCHEMA` 中，应用启动（lifespan）时执行 `init_db()` 自动建表：

```sql
CREATE TABLE IF NOT EXISTS orders (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    idempotency_key TEXT    NOT NULL UNIQUE,
    amount          INTEGER NOT NULL,
    created_at      TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory (
    id      INTEGER PRIMARY KEY CHECK (id = 1),
    stock   INTEGER NOT NULL,
    version INTEGER NOT NULL DEFAULT 0
);
```

## 演示一：幂等请求演示（预期现象）

页面按钮：**提交订单**（生成新 key 并发送）、**重复发送同一请求**（用同一个 key 再发一次）、**换新请求**（生成另一个新 key 再发一次）。

后端处理逻辑（`POST /demo/idempotency/order`）：

1. 尝试 `INSERT INTO orders (idempotency_key, amount, created_at) VALUES (...)`。
2. 插入成功 → 返回 `created: true` 与新订单。
3. 撞上 `idempotency_key UNIQUE` 约束 → 不新建，查出已有订单返回 `duplicate: true`，提示「命中幂等，返回已有订单」。

预期现象：

- 点「提交订单」：订单表出现 1 条记录，页面提示「订单已创建」。
- 点「重复发送同一请求」：订单表**仍然只有 1 条**，页面提示「命中幂等，返回已有订单」，当前 key 不变。
- 点「换新请求」：订单表新增 1 条（共 2 条），key 变成新的。
- 刷新页面：订单记录仍在（存在 SQLite 里）；当前 key 复位为“尚未发送”，需要重新点「提交订单」。

## 演示二：库存锁对比演示（预期现象）

初始库存 3。点「并发下单（5 个请求）」时，前端用 `Promise.all` 同时向 `POST /demo/inventory/order` 发 5 个请求，后端是同步 `def` 接口，FastAPI 会放进线程池并行执行，所以 5 个请求真的会同时读写 SQLite。

| 模式 | 做法 | 5 个并发请求、初始库存 3 的预期结果 |
| --- | --- | --- |
| `none` 无锁 | 先 `SELECT stock`，判断够不够，再把 `stock - 1` 写回 | **成功 5 单、失败 0 单，最终库存 2** —— 5 个请求读到同一份旧库存 3、都写回 2，互相覆盖，超卖 |
| `pessimistic` 悲观锁 | `BEGIN IMMEDIATE` 先拿写锁 → 事务内查库存、扣减 → `COMMIT`；抢不到锁的请求按 `busy_timeout` 排队 | **成功 3 单、失败 2 单（缺货），最终库存 0**，`version` 变为 3，不超卖 |
| `optimistic` 乐观锁 | 读 `stock, version` → `UPDATE ... SET stock = stock - 1, version = version + 1 WHERE id = 1 AND version = ? AND stock > 0`；影响 0 行说明版本被改过，重读后重试（最多 8 次） | **成功 3 单、失败 2 单，最终库存 0**，`version` 变为 3；失败请求是冲突重试后库存已为 0（返回的 `attempts` 字段能看到重试次数，通常为 2~3 次） |

其他预期：

- 点「重置库存」：库存回到 3、`version` 归 0，成功 / 失败数字与结果标签清空，可以换模式再试。
- 每次并发结果下面会列出 5 个请求各自的结果标签：成功 / 缺货 / 冲突。
- 无锁模式下连续点两次（不重置），第二次会读出上一次写坏的库存值，依旧 5 个请求全部“成功”。

### 关于无锁模式的 `sleep(0.1)`

无锁模式的超卖依赖“读”和“写”之间被打断。真实系统里这段间隙来自校验、算价、RPC 等耗时；本地单进程下间隙太短，多线程往往一个接一个执行完就看不出覆盖。所以 `_order_none()` 在读到库存后 `time.sleep(0.1)` 人为放大竞态窗口，让 5 个请求稳定读到同一份旧库存，超卖能够稳定复现。

相关参数集中在 `db.py`，想调演示效果改这里即可：

```python
RACE_WINDOW_SECONDS = 0.1        # 无锁模式读写之间的等待
OPTIMISTIC_RACE_SECONDS = 0.03   # 乐观锁读后更新前的等待（让 version 冲突更容易发生）
OPTIMISTIC_MAX_ATTEMPTS = 8      # 乐观锁最大尝试次数
BUSY_TIMEOUT_MS = 10_000         # SQLite 写锁等待时间
DEFAULT_STOCK = 3                # 初始库存，也是重置后的库存
```

## 数据重置

- 库存：点页面上的「重置库存」按钮（或 `curl -X POST http://127.0.0.1:8000/demo/inventory/reset`）。
- 订单：订单记录会一直保留；想清空订单，停掉服务后删除 `backend-demos/demo.db`（连同 `demo.db-wal`、`demo.db-shm` 如果存在），下次启动会自动重新建库建表。
- 重启服务不会清空已有订单记录；初始库存行只在不存在时插入，不会覆盖当前库存。

## 实现要点

- `sqlite3.connect(..., isolation_level=None)` 关闭模块自带隐式事务，由代码显式写 `BEGIN IMMEDIATE / COMMIT / ROLLBACK`，悲观锁的事务边界一目了然。
- 连接统一设置 `busy_timeout = 10s`（`PRAGMA busy_timeout` 以及连接参数 `timeout`），并发写锁冲突时请求会等待而不是立刻报 `database is locked`；启用 `WAL` 日志模式。
- 三个下单接口都是同步 `def`，依靠 FastAPI 的线程池实现真正的并行处理；如果写成 `async def` 再直接调阻塞的 `sqlite3`，请求会在事件循环里串行执行，悲观锁和乐观锁就没有并发冲突可演了。
- 幂等依靠 `UNIQUE` 约束兜底：即使并发重复提交同一个 key，也只有一个 `INSERT` 会成功，其余走“命中已有订单”分支。
