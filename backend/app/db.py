"""
SQLite data layer for the AIRTIGHT store.

Design notes (useful for the project report):
  * All money is stored as INTEGER paise, never floats. Floating point
    arithmetic on currency accumulates rounding error, e.g.
    0.1 + 0.2 != 0.3, which is unacceptable for order totals.
  * One connection per request (opened by the `connection()` context
    manager) so the module is safe to use from FastAPI's thread pool.
  * Foreign keys are enabled explicitly -- SQLite ignores them by default.
"""

import json
import os
import sqlite3
from contextlib import contextmanager

# The database file lives next to the backend package, so the path is stable
# no matter which directory uvicorn is launched from.
DB_PATH = os.environ.get(
    "AIRTIGHT_DB",
    os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "airtight.db"),
)

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    slug         TEXT    NOT NULL UNIQUE,
    name         TEXT    NOT NULL,
    subtitle     TEXT    NOT NULL DEFAULT '',
    description  TEXT    NOT NULL DEFAULT '',
    category     TEXT    NOT NULL DEFAULT 'men',
    price_paise  INTEGER NOT NULL CHECK (price_paise > 0),
    mrp_paise    INTEGER NOT NULL DEFAULT 0,
    badge        TEXT    NOT NULL DEFAULT '',
    rating       REAL    NOT NULL DEFAULT 4.5,
    image_url    TEXT    NOT NULL DEFAULT '',
    -- Default colours for the 3D model, hex strings like '#7c3aed'.
    upper_color  TEXT    NOT NULL DEFAULT '#f4f4f5',
    accent_color TEXT    NOT NULL DEFAULT '#111111',
    sole_color   TEXT    NOT NULL DEFAULT '#ffffff',
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS product_variants (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size       TEXT    NOT NULL,
    stock      INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    UNIQUE (product_id, size)
);

CREATE TABLE IF NOT EXISTS cart_items (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size          TEXT    NOT NULL,
    qty           INTEGER NOT NULL CHECK (qty > 0),
    -- JSON blob of the customiser choice, plus a canonical key so that the
    -- same shoe in two different colourways are two distinct cart lines.
    colorway      TEXT    NOT NULL DEFAULT '{}',
    colorway_key  TEXT    NOT NULL DEFAULT 'default',
    added_at      TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE (user_id, product_id, size, colorway_key)
);

CREATE TABLE IF NOT EXISTS orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no       TEXT    NOT NULL UNIQUE,
    user_id        INTEGER NOT NULL REFERENCES users(id),
    subtotal_paise INTEGER NOT NULL,
    shipping_paise INTEGER NOT NULL DEFAULT 0,
    tax_paise      INTEGER NOT NULL DEFAULT 0,
    total_paise    INTEGER NOT NULL,
    status         TEXT    NOT NULL DEFAULT 'pending',
    ship_name      TEXT    NOT NULL DEFAULT '',
    ship_phone     TEXT    NOT NULL DEFAULT '',
    ship_address   TEXT    NOT NULL DEFAULT '',
    ship_city      TEXT    NOT NULL DEFAULT '',
    ship_pincode   TEXT    NOT NULL DEFAULT '',
    created_at     TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id       INTEGER NOT NULL REFERENCES products(id),
    name             TEXT    NOT NULL,
    size             TEXT    NOT NULL,
    qty              INTEGER NOT NULL,
    unit_price_paise INTEGER NOT NULL,
    colorway         TEXT    NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS payments (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    method       TEXT    NOT NULL,
    amount_paise INTEGER NOT NULL,
    status       TEXT    NOT NULL,
    reference    TEXT    NOT NULL,
    upi_id       TEXT    NOT NULL DEFAULT '',
    card_last4   TEXT    NOT NULL DEFAULT '',
    card_brand   TEXT    NOT NULL DEFAULT '',
    failure_note TEXT    NOT NULL DEFAULT '',
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_cart_user   ON cart_items(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_oitems_ord  ON order_items(order_id);
"""


@contextmanager
def connection(path=None):
    """Yield a sqlite3 connection with rows accessible by column name.

    Commits on clean exit, rolls back if the body raises.
    """
    remote_url = os.environ.get("TURSO_DATABASE_URL")
    if path is None and remote_url:
        from .remote_db import RemoteConnection

        conn = RemoteConnection(remote_url, os.environ["TURSO_AUTH_TOKEN"])
    else:
        conn = sqlite3.connect(path or DB_PATH)
        conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(path=None):
    """Create every table if it does not already exist. Safe to re-run."""
    with connection(path) as conn:
        conn.executescript(SCHEMA)
        cols = [c["name"] for c in conn.execute("PRAGMA table_info(products)").fetchall()]
        if "image_url" not in cols:
            conn.execute("ALTER TABLE products ADD COLUMN image_url TEXT NOT NULL DEFAULT ''")


def row_to_dict(row):
    return dict(row) if row is not None else None


# --------------------------------------------------------------------------
# Users
# --------------------------------------------------------------------------

def create_user(conn, name, email, password_hash):
    """Insert a user and reject duplicate email addresses."""
    row = conn.execute(
        "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?) "
        "ON CONFLICT(email) DO NOTHING RETURNING id",
        (name.strip(), email.strip().lower(), password_hash),
    ).fetchone()
    if row is None:
        raise ValueError("An account with that email already exists.")
    return get_user_by_id(conn, row["id"])


def get_user_by_email(conn, email):
    cur = conn.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),))
    return row_to_dict(cur.fetchone())


def get_user_by_id(conn, user_id):
    cur = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    return row_to_dict(cur.fetchone())


# --------------------------------------------------------------------------
# Products
# --------------------------------------------------------------------------

def list_products(conn, category=None, search=None):
    sql = "SELECT * FROM products"
    clauses, params = [], []
    if category and category != "all":
        clauses.append("category = ?")
        params.append(category)
    if search:
        clauses.append("(name LIKE ? OR subtitle LIKE ?)")
        params += [f"%{search}%", f"%{search}%"]
    if clauses:
        sql += " WHERE " + " AND ".join(clauses)
    sql += " ORDER BY id"
    products = [dict(r) for r in conn.execute(sql, params).fetchall()]
    for p in products:
        p["sizes"] = list_variants(conn, p["id"])
    return products


def get_product(conn, slug):
    cur = conn.execute("SELECT * FROM products WHERE slug = ?", (slug,))
    product = row_to_dict(cur.fetchone())
    if product:
        product["sizes"] = list_variants(conn, product["id"])
    return product


def get_product_by_id(conn, product_id):
    cur = conn.execute("SELECT * FROM products WHERE id = ?", (product_id,))
    product = row_to_dict(cur.fetchone())
    if product:
        product["sizes"] = list_variants(conn, product["id"])
    return product


def list_variants(conn, product_id):
    rows = conn.execute(
        "SELECT size, stock FROM product_variants WHERE product_id = ? ORDER BY CAST(size AS REAL)",
        (product_id,),
    ).fetchall()
    return [dict(r) for r in rows]


# --------------------------------------------------------------------------
# Cart
# --------------------------------------------------------------------------

def colorway_key(colorway):
    """Canonical, order-independent string for a colourway dict.

    Two customiser choices with the same colours in a different key order
    must collapse to the same cart line, so the dict is sorted before
    serialising.
    """
    if not colorway:
        return "default"
    return json.dumps(colorway, sort_keys=True, separators=(",", ":"))


def add_to_cart(conn, user_id, product_id, size, qty=1, colorway=None):
    """Add a line to the cart, or bump the quantity if the exact same
    product/size/colourway is already there."""
    colorway = colorway or {}
    key = colorway_key(colorway)
    existing = conn.execute(
        """SELECT id, qty FROM cart_items
           WHERE user_id = ? AND product_id = ? AND size = ? AND colorway_key = ?""",
        (user_id, product_id, size, key),
    ).fetchone()
    if existing:
        conn.execute(
            "UPDATE cart_items SET qty = ? WHERE id = ?",
            (existing["qty"] + qty, existing["id"]),
        )
        return existing["id"]
    cur = conn.execute(
        """INSERT INTO cart_items (user_id, product_id, size, qty, colorway, colorway_key)
           VALUES (?, ?, ?, ?, ?, ?)""",
        (user_id, product_id, size, qty, json.dumps(colorway), key),
    )
    return cur.lastrowid


def cart_quantity_for_variant(conn, user_id, product_id, size):
    """Return the quantity already reserved for a product size in the cart."""
    row = conn.execute(
        """SELECT COALESCE(SUM(qty), 0) AS qty
             FROM cart_items
            WHERE user_id = ? AND product_id = ? AND size = ?""",
        (user_id, product_id, size),
    ).fetchone()
    return row["qty"]


def get_cart(conn, user_id):
    """Return cart lines joined onto product data, with computed totals."""
    rows = conn.execute(
        """SELECT c.id, c.product_id, c.size, c.qty, c.colorway,
                  p.name, p.slug, p.price_paise, p.image_url, p.upper_color, p.accent_color, p.sole_color
             FROM cart_items c
             JOIN products p ON p.id = c.product_id
            WHERE c.user_id = ?
            ORDER BY c.id""",
        (user_id,),
    ).fetchall()
    items = []
    for r in rows:
        item = dict(r)
        item["colorway"] = json.loads(item["colorway"] or "{}")
        item["line_total_paise"] = item["price_paise"] * item["qty"]
        items.append(item)
    return items


def update_cart_qty(conn, user_id, item_id, qty):
    """Set the quantity of one line. qty <= 0 removes the line."""
    if qty <= 0:
        return remove_cart_item(conn, user_id, item_id)
    variant = conn.execute(
        """SELECT c.product_id, c.size, v.stock
             FROM cart_items c
             JOIN product_variants v
               ON v.product_id = c.product_id AND v.size = c.size
            WHERE c.id = ? AND c.user_id = ?""",
        (item_id, user_id),
    ).fetchone()
    if variant is None:
        return False
    if qty > variant["stock"]:
        raise ValueError(f"Size {variant['size']} has only {variant['stock']} left.")
    conn.execute(
        "UPDATE cart_items SET qty = ? WHERE id = ? AND user_id = ?",
        (qty, item_id, user_id),
    )
    return True


def remove_cart_item(conn, user_id, item_id):
    conn.execute("DELETE FROM cart_items WHERE id = ? AND user_id = ?", (item_id, user_id))
    return True


def clear_cart(conn, user_id):
    conn.execute("DELETE FROM cart_items WHERE user_id = ?", (user_id,))


# --------------------------------------------------------------------------
# Orders and payments
# --------------------------------------------------------------------------

def _new_order_no(conn):
    """Human-readable order number, e.g. AIR-2026-0007."""
    import datetime
    year = datetime.date.today().year
    count = conn.execute(
        "SELECT COUNT(*) AS n FROM orders WHERE order_no LIKE ?", (f"AIR-{year}-%",)
    ).fetchone()["n"]
    return f"AIR-{year}-{count + 1:04d}"


def create_order(conn, user_id, items, totals, shipping):
    """Persist an order plus its line items.

    `items` are cart rows from get_cart(); the product name and unit price are
    copied onto order_items on purpose. An order is a historical record, so it
    must not change if the product is later renamed or repriced.
    """
    order_no = _new_order_no(conn)
    cur = conn.execute(
        """INSERT INTO orders (order_no, user_id, subtotal_paise, shipping_paise,
                               tax_paise, total_paise, status, ship_name, ship_phone,
                               ship_address, ship_city, ship_pincode)
           VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)""",
        (
            order_no, user_id, totals["subtotal_paise"], totals["shipping_paise"],
            totals["tax_paise"], totals["total_paise"],
            shipping.get("name", ""), shipping.get("phone", ""),
            shipping.get("address", ""), shipping.get("city", ""),
            shipping.get("pincode", ""),
        ),
    )
    order_id = cur.lastrowid
    for it in items:
        conn.execute(
            """INSERT INTO order_items (order_id, product_id, name, size, qty,
                                        unit_price_paise, colorway)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (
                order_id, it["product_id"], it["name"], it["size"], it["qty"],
                it["price_paise"], json.dumps(it.get("colorway") or {}),
            ),
        )
    return order_id, order_no


def record_payment(conn, order_id, result):
    """Save a payment attempt and move the order to paid/failed accordingly."""
    conn.execute(
        """INSERT INTO payments (order_id, method, amount_paise, status, reference,
                                 upi_id, card_last4, card_brand, failure_note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            order_id, result["method"], result["amount_paise"], result["status"],
            result["reference"], result.get("upi_id", ""), result.get("card_last4", ""),
            result.get("card_brand", ""), result.get("failure_note", ""),
        ),
    )
    new_status = "paid" if result["status"] == "success" else "payment_failed"
    conn.execute("UPDATE orders SET status = ? WHERE id = ?", (new_status, order_id))
    return new_status


def decrement_stock(conn, product_id, size, qty):
    """Reduce stock for a variant, never below zero."""
    conn.execute(
        """UPDATE product_variants SET stock = MAX(0, stock - ?)
            WHERE product_id = ? AND size = ?""",
        (qty, product_id, size),
    )


def get_order(conn, user_id, order_no):
    row = conn.execute(
        "SELECT * FROM orders WHERE order_no = ? AND user_id = ?", (order_no, user_id)
    ).fetchone()
    if row is None:
        return None
    order = dict(row)
    order["items"] = [
        dict(r) for r in conn.execute(
            "SELECT * FROM order_items WHERE order_id = ? ORDER BY id", (order["id"],)
        ).fetchall()
    ]
    for it in order["items"]:
        it["colorway"] = json.loads(it["colorway"] or "{}")
    pay = conn.execute(
        "SELECT method, status, reference, upi_id, card_last4, card_brand, created_at"
        " FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1", (order["id"],)
    ).fetchone()
    order["payment"] = dict(pay) if pay else None
    return order


def list_orders(conn, user_id):
    rows = conn.execute(
        "SELECT order_no FROM orders WHERE user_id = ? ORDER BY id DESC", (user_id,)
    ).fetchall()
    return [get_order(conn, user_id, r["order_no"]) for r in rows]
