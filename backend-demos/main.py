"""后端原理交互演示合集 —— FastAPI + SQLite（sqlite3 标准库，无 ORM）。

两个独立演示页，共用同一套模板与样式：
  GET  /                          演示导航
  GET  /demo/idempotency          幂等请求演示页
  POST /demo/idempotency/order    提交订单（同一 idempotency_key 只建一单）
  GET  /demo/idempotency/orders   订单表全部记录
  GET  /demo/inventory            库存锁对比演示页
  GET  /demo/inventory/state      当前库存与版本（JSON）
  POST /demo/inventory/reset      重置库存为 3、version 归零
  POST /demo/inventory/order      按 mode 下单：none / pessimistic / optimistic

并发说明：下单接口都用同步的 def 定义，FastAPI 会把它们放到线程池里并行执行，
这样 5 个并发请求才会真正同时进入处理逻辑，SQLite 的锁与事务行为才演示得出来。
"""

from __future__ import annotations

import sqlite3
import time
from contextlib import asynccontextmanager
from datetime import datetime
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel, Field

from db import (
    BASE_DIR,
    CONCURRENT_ORDERS,
    DEFAULT_STOCK,
    OPTIMISTIC_MAX_ATTEMPTS,
    OPTIMISTIC_RACE_SECONDS,
    ORDER_AMOUNT,
    RACE_WINDOW_SECONDS,
    connect,
    init_db,
)

# ---------------------------------------------------------------- 应用与模板

templates = Jinja2Templates(directory=str(BASE_DIR / "templates"))


@asynccontextmanager
async def lifespan(_: FastAPI):
    """启动时自动建表并确保初始库存行存在。"""
    init_db()
    yield


app = FastAPI(title="后端原理交互演示", description="幂等请求演示 + 库存锁对比演示", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=str(BASE_DIR / "static")), name="static")


# ---------------------------------------------------------------- 请求体模型


class OrderRequest(BaseModel):
    idempotency_key: str = Field(min_length=1, max_length=120)
    amount: int = Field(default=ORDER_AMOUNT, ge=1, le=1_000_000)


class InventoryOrderRequest(BaseModel):
    mode: Literal["none", "pessimistic", "optimistic"] = "none"


class InventoryResult(BaseModel):
    ok: bool
    mode: str
    status: Literal["ok", "out_of_stock", "conflict", "error"]
    message: str
    attempts: int
    remaining_stock: int | None = None


# ---------------------------------------------------------------- 页面路由


@app.get("/", response_class=HTMLResponse)
def index_page(request: Request) -> HTMLResponse:
    return templates.TemplateResponse(request, "index.html", {"active": ""})


@app.get("/demo/idempotency", response_class=HTMLResponse)
def idempotency_page(request: Request) -> HTMLResponse:
    return templates.TemplateResponse(request, "idempotency.html", {"active": "idempotency"})


@app.get("/demo/inventory", response_class=HTMLResponse)
def inventory_page(request: Request) -> HTMLResponse:
    return templates.TemplateResponse(request, "inventory.html", {"active": "inventory"})


# ---------------------------------------------------------------- 演示一：幂等请求


@app.post("/demo/idempotency/order")
def create_order(payload: OrderRequest) -> dict:
    """提交订单。

    idempotency_key 上有 UNIQUE 约束：INSERT 成功说明是新请求；
    撞唯一约束说明是重复请求，直接查出已有订单返回，不再新建。
    """
    key = payload.idempotency_key.strip()
    if not key:
        raise HTTPException(status_code=422, detail="idempotency_key 不能为空")

    created_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    conn = connect()
    try:
        try:
            cur = conn.execute(
                "INSERT INTO orders (idempotency_key, amount, created_at) VALUES (?, ?, ?)",
                (key, payload.amount, created_at),
            )
        except sqlite3.IntegrityError:
            existing = conn.execute("SELECT * FROM orders WHERE idempotency_key = ?", (key,)).fetchone()
            return {
                "created": False,
                "duplicate": True,
                "message": "命中幂等，返回已有订单，未新建",
                "order": dict(existing),
            }

        order = conn.execute("SELECT * FROM orders WHERE id = ?", (cur.lastrowid,)).fetchone()
        return {
            "created": True,
            "duplicate": False,
            "message": "订单已创建",
            "order": dict(order),
        }
    finally:
        conn.close()


@app.get("/demo/idempotency/orders")
def list_orders() -> dict:
    conn = connect()
    try:
        rows = conn.execute(
            "SELECT id, idempotency_key, amount, created_at FROM orders ORDER BY id ASC"
        ).fetchall()
    finally:
        conn.close()
    return {"count": len(rows), "orders": [dict(row) for row in rows]}


# ---------------------------------------------------------------- 演示二：库存锁


def _inventory_state() -> dict:
    conn = connect()
    try:
        row = conn.execute("SELECT stock, version FROM inventory WHERE id = 1").fetchone()
    finally:
        conn.close()
    return {
        "stock": row["stock"],
        "version": row["version"],
        "default_stock": DEFAULT_STOCK,
        "concurrent_orders": CONCURRENT_ORDERS,
    }


def _fail(mode: str, status: str, message: str, attempts: int = 1) -> dict:
    return {
        "ok": False,
        "mode": mode,
        "status": status,
        "message": message,
        "attempts": attempts,
    }


def _order_none() -> dict:
    """无锁：先读库存、判断、再写回。读和写之间留出窗口，并发时会丢失更新。"""
    conn = connect()
    try:
        row = conn.execute("SELECT stock FROM inventory WHERE id = 1").fetchone()
        stock = row["stock"]
        if stock <= 0:
            return _fail("none", "out_of_stock", "库存不足，下单失败")

        # 模拟“读到库存之后、写回之前”的业务耗时（校验、算价、远程调用……），
        # 人为放大并发窗口，让 5 个并发请求都读到同一份旧库存。
        time.sleep(RACE_WINDOW_SECONDS)

        new_stock = stock - 1
        # 直接用读到的旧值写回：后写的请求会覆盖先写的请求（丢失更新）
        conn.execute("UPDATE inventory SET stock = ? WHERE id = 1", (new_stock,))
        return {
            "ok": True,
            "mode": "none",
            "status": "ok",
            "message": "下单成功",
            "attempts": 1,
            "remaining_stock": new_stock,
        }
    except sqlite3.Error as exc:
        return _fail("none", "error", f"数据库操作失败：{exc}")
    finally:
        conn.close()


def _order_pessimistic() -> dict:
    """悲观锁：BEGIN IMMEDIATE 先拿写锁，事务内检查并扣减，其他请求排队等待。"""
    conn = connect()
    try:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT stock FROM inventory WHERE id = 1").fetchone()
        stock = row["stock"]
        if stock <= 0:
            conn.execute("ROLLBACK")
            return _fail("pessimistic", "out_of_stock", "库存不足，下单失败")

        new_stock = stock - 1
        conn.execute(
            "UPDATE inventory SET stock = ?, version = version + 1 WHERE id = 1",
            (new_stock,),
        )
        conn.execute("COMMIT")
        return {
            "ok": True,
            "mode": "pessimistic",
            "status": "ok",
            "message": "下单成功",
            "attempts": 1,
            "remaining_stock": new_stock,
        }
    except sqlite3.Error as exc:
        try:
            conn.execute("ROLLBACK")
        except sqlite3.Error:
            pass
        return _fail("pessimistic", "error", f"数据库操作失败：{exc}")
    finally:
        conn.close()


def _order_optimistic() -> dict:
    """乐观锁：UPDATE 带 version 条件，命中 0 行说明被别人改过，重读后重试。"""
    conn = connect()
    try:
        for attempt in range(1, OPTIMISTIC_MAX_ATTEMPTS + 1):
            row = conn.execute("SELECT stock, version FROM inventory WHERE id = 1").fetchone()
            stock, version = row["stock"], row["version"]
            if stock <= 0:
                message = "库存不足，下单失败" if attempt == 1 else f"版本冲突后重试 {attempt - 1} 次，库存已不足"
                return _fail("optimistic", "out_of_stock", message, attempt)

            # 模拟读取之后、更新之前的处理时间，让并发请求更容易读到同一个 version
            time.sleep(OPTIMISTIC_RACE_SECONDS)

            cur = conn.execute(
                "UPDATE inventory SET stock = stock - 1, version = version + 1 "
                "WHERE id = 1 AND version = ? AND stock > 0",
                (version,),
            )
            if cur.rowcount == 1:
                remaining = conn.execute("SELECT stock FROM inventory WHERE id = 1").fetchone()["stock"]
                return {
                    "ok": True,
                    "mode": "optimistic",
                    "status": "ok",
                    "message": "下单成功",
                    "attempts": attempt,
                    "remaining_stock": remaining,
                }
            # rowcount == 0：版本号已被别人改掉（或库存刚被扣完），下一轮重读再试

        return _fail("optimistic", "conflict", "版本冲突，重试次数用尽", OPTIMISTIC_MAX_ATTEMPTS)
    except sqlite3.Error as exc:
        return _fail("optimistic", "error", f"数据库操作失败：{exc}", 0)
    finally:
        conn.close()


@app.get("/demo/inventory/state")
def inventory_state() -> dict:
    return _inventory_state()


@app.post("/demo/inventory/reset")
def reset_inventory() -> dict:
    conn = connect()
    try:
        conn.execute("UPDATE inventory SET stock = ?, version = 0 WHERE id = 1", (DEFAULT_STOCK,))
    finally:
        conn.close()
    return _inventory_state()


@app.post("/demo/inventory/order", response_model=InventoryResult)
def inventory_order(payload: InventoryOrderRequest) -> dict:
    if payload.mode == "pessimistic":
        return _order_pessimistic()
    if payload.mode == "optimistic":
        return _order_optimistic()
    return _order_none()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
