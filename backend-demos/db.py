"""SQLite 连接与建表（只用标准库 sqlite3，不用 ORM）。

数据库文件 demo.db 会在应用启动时自动创建，位置与本文件同级。
"""

from __future__ import annotations

import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "demo.db"

# 两个演示共用的默认参数
DEFAULT_STOCK = 3
CONCURRENT_ORDERS = 5  # 仅用于说明与前端一致，后端按请求数处理
ORDER_AMOUNT = 99

# SQLite 写锁等待时间：并发演示时让请求排队，而不是立刻报 database is locked
BUSY_TIMEOUT_MS = 10_000

# 并发演示里人为放大竞态窗口的时长（秒），只在无锁 / 乐观锁模式使用，详见 README
RACE_WINDOW_SECONDS = 0.1
OPTIMISTIC_RACE_SECONDS = 0.03
OPTIMISTIC_MAX_ATTEMPTS = 8

SCHEMA = """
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
"""


def connect() -> sqlite3.Connection:
    """新建一个连接。

    - isolation_level=None：关闭 sqlite3 模块隐式开启的事务，由代码自己写
      BEGIN IMMEDIATE / COMMIT / ROLLBACK，事务边界清晰可控。
    - busy_timeout：写锁被占用时等待最多 BUSY_TIMEOUT_MS 毫秒。
    """
    conn = sqlite3.connect(DB_PATH, timeout=BUSY_TIMEOUT_MS / 1000, isolation_level=None)
    conn.row_factory = sqlite3.Row
    conn.execute(f"PRAGMA busy_timeout = {BUSY_TIMEOUT_MS}")
    return conn


def init_db() -> None:
    """应用启动时自动建表并确保库存行存在（幂等，可重复执行）。"""
    conn = connect()
    try:
        conn.execute("PRAGMA journal_mode = WAL")
        conn.executescript(SCHEMA)
        conn.execute(
            "INSERT OR IGNORE INTO inventory (id, stock, version) VALUES (1, ?, 0)",
            (DEFAULT_STOCK,),
        )
    finally:
        conn.close()
