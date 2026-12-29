"""
FastAPI application for the AIRTIGHT store.

Run it with:   uvicorn app.main:app --reload --port 8000
Interactive API docs are then served at http://127.0.0.1:8000/docs

This module is deliberately thin. All the real logic lives in db.py, auth.py
and payments.py, which keeps it unit-testable without a running server.
"""

import os

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import auth, db, payments, seed

app = FastAPI(
    title="AIRTIGHT Store API",
    description="Backend for a 3D sneaker e-commerce site (college project).",
    version="1.0.0",
)

# The Vite dev server runs on a different port, so the browser treats it as a
# different origin and blocks requests unless the API opts in via CORS.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", "http://127.0.0.1:5173",
        "http://localhost:4173", "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    """Create tables and load the catalogue the first time the server boots."""
    db.init_db()
    with db.connection() as conn:
        seed.seed(conn)


# --------------------------------------------------------------------------
# Request bodies
# --------------------------------------------------------------------------

class RegisterBody(BaseModel):
    name: str
    email: str
    password: str


class LoginBody(BaseModel):
    email: str
    password: str


class CartAddBody(BaseModel):
    product_id: int
    size: str
    qty: int = 1
    colorway: dict = {}


class CartQtyBody(BaseModel):
    qty: int


class ShippingBody(BaseModel):
    name: str = ""
    phone: str = ""
    address: str = ""
    city: str = ""
    pincode: str = ""


class ConfirmBody(BaseModel):
    order_no: str
    method: str                 # 'upi' | 'card' | 'cod'
    upi_id: str = ""
    number: str = ""
    holder: str = ""
    expiry: str = ""
    cvv: str = ""


# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------

def current_user(authorization: str = Header(default="")):
    """FastAPI dependency that turns a Bearer token into a user row.

    Raises 401 for a missing, malformed, expired or forged token.
    """
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Please sign in to continue.")
    token = authorization.split(" ", 1)[1].strip()
    try:
        payload = auth.decode_token(token)
    except auth.TokenError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc
    with db.connection() as conn:
        user = db.get_user_by_id(conn, int(payload["sub"]))
    if user is None:
        raise HTTPException(status_code=401, detail="That account no longer exists.")
    return user


def public_user(user):
    """Strip the password hash before a user row is sent to the browser."""
    return {"id": user["id"], "name": user["name"], "email": user["email"]}


def decorate_product(product):
    """Attach display-formatted prices so the UI never formats currency itself."""
    product = dict(product)
    product["price_display"] = payments.rupees(product["price_paise"])
    product["mrp_display"] = payments.rupees(product["mrp_paise"]) if product["mrp_paise"] else ""
    if product["mrp_paise"] and product["mrp_paise"] > product["price_paise"]:
        saved = product["mrp_paise"] - product["price_paise"]
        product["discount_percent"] = round(saved * 100 / product["mrp_paise"])
    else:
        product["discount_percent"] = 0
    product["in_stock"] = any(s["stock"] > 0 for s in product.get("sizes", []))
    return product


def cart_payload(conn, user_id):
    """Cart lines plus totals, with every amount pre-formatted for display."""
    items = db.get_cart(conn, user_id)
    for item in items:
        item["price_display"] = payments.rupees(item["price_paise"])
        item["line_total_display"] = payments.rupees(item["line_total_paise"])
    totals = payments.compute_totals(items)
    totals["subtotal_display"] = payments.rupees(totals["subtotal_paise"])
    totals["shipping_display"] = (
        "FREE" if totals["shipping_paise"] == 0 else payments.rupees(totals["shipping_paise"])
    )
    totals["tax_display"] = payments.rupees(totals["tax_paise"])
    totals["total_display"] = payments.rupees(totals["total_paise"])
    totals["free_shipping_threshold_paise"] = payments.FREE_SHIPPING_THRESHOLD_PAISE
    totals["free_shipping_threshold_display"] = payments.rupees(
        payments.FREE_SHIPPING_THRESHOLD_PAISE
    )
    return {"items": items, "totals": totals}


def decorate_order(order):
    order = dict(order)
    for key in ("subtotal", "shipping", "tax", "total"):
        order[f"{key}_display"] = payments.rupees(order[f"{key}_paise"])
    for item in order["items"]:
        item["unit_price_display"] = payments.rupees(item["unit_price_paise"])
        item["line_total_display"] = payments.rupees(item["unit_price_paise"] * item["qty"])
    return order


# --------------------------------------------------------------------------
# Auth
# --------------------------------------------------------------------------

@app.post("/api/auth/register")
def register(body: RegisterBody):
    errors = auth.validate_signup(body.name, body.email, body.password)
    if errors:
        # Send every problem back at once so the form can list them all.
        raise HTTPException(status_code=422, detail=errors)
    try:
        with db.connection() as conn:
            user = db.create_user(conn, body.name, body.email,
                                  auth.hash_password(body.password))
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    return {"token": auth.create_token(user["id"], user["email"]), "user": public_user(user)}


@app.post("/api/auth/login")
def login(body: LoginBody):
    with db.connection() as conn:
        user = db.get_user_by_email(conn, body.email or "")
    # The same message is returned whether the email or the password was wrong,
    # so the endpoint cannot be used to discover which emails are registered.
    if user is None or not auth.verify_password(body.password or "", user["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect email or password.")
    return {"token": auth.create_token(user["id"], user["email"]), "user": public_user(user)}


@app.get("/api/auth/me")
def me(user=Depends(current_user)):
    return {"user": public_user(user)}


# --------------------------------------------------------------------------
# Catalogue
# --------------------------------------------------------------------------

@app.get("/api/products")
def products(category: str = Query(default="all"), search: str = Query(default="")):
    with db.connection() as conn:
        rows = db.list_products(conn, category=category, search=search or None)
    return {"products": [decorate_product(p) for p in rows]}


@app.get("/api/products/{slug}")
def product_detail(slug: str):
    with db.connection() as conn:
        product = db.get_product(conn, slug)
    if product is None:
        raise HTTPException(status_code=404, detail="That product does not exist.")
    return {"product": decorate_product(product)}


# --------------------------------------------------------------------------
# Cart
# --------------------------------------------------------------------------

@app.get("/api/cart")
def read_cart(user=Depends(current_user)):
    with db.connection() as conn:
        return cart_payload(conn, user["id"])


@app.post("/api/cart")
def add_cart(body: CartAddBody, user=Depends(current_user)):
    if body.qty < 1 or body.qty > 10:
        raise HTTPException(status_code=422, detail="Quantity must be between 1 and 10.")
    with db.connection() as conn:
        product = db.get_product_by_id(conn, body.product_id)
        if product is None:
            raise HTTPException(status_code=404, detail="That product does not exist.")
        available = {s["size"]: s["stock"] for s in product["sizes"]}
        if body.size not in available:
            raise HTTPException(status_code=422, detail="Please choose a size.")
        already_in_cart = db.cart_quantity_for_variant(
            conn, user["id"], body.product_id, body.size
        )
        if available[body.size] < already_in_cart + body.qty:
            raise HTTPException(status_code=409,
                                detail=f"Size {body.size} has only {available[body.size]} available.")
        db.add_to_cart(conn, user["id"], body.product_id, body.size, body.qty, body.colorway)
        return cart_payload(conn, user["id"])


@app.patch("/api/cart/{item_id}")
def patch_cart(item_id: int, body: CartQtyBody, user=Depends(current_user)):
    if body.qty > 10:
        raise HTTPException(status_code=422, detail="Maximum 10 per size.")
    with db.connection() as conn:
        try:
            updated = db.update_cart_qty(conn, user["id"], item_id, body.qty)
        except ValueError as exc:
            raise HTTPException(status_code=409, detail=str(exc)) from exc
        if not updated:
            raise HTTPException(status_code=404, detail="Cart item not found.")
        return cart_payload(conn, user["id"])


@app.delete("/api/cart/{item_id}")
def delete_cart(item_id: int, user=Depends(current_user)):
    with db.connection() as conn:
        db.remove_cart_item(conn, user["id"], item_id)
        return cart_payload(conn, user["id"])


# --------------------------------------------------------------------------
# Checkout: a two-step flow mirroring a real gateway
# --------------------------------------------------------------------------

@app.post("/api/checkout/intent")
def checkout_intent(body: ShippingBody, user=Depends(current_user)):
    """Step 1. Freeze the cart into a pending order and return the UPI link.

    The frontend renders that link as a QR code, exactly as a real UPI
    checkout would.
    """
    missing = [label for label, value in (
        ("name", body.name), ("phone", body.phone), ("address", body.address),
        ("city", body.city), ("pincode", body.pincode)) if not value.strip()]
    if missing:
        raise HTTPException(status_code=422,
                            detail="Please complete your delivery address.")
    if not body.phone.strip().isdigit() or len(body.phone.strip()) != 10:
        raise HTTPException(status_code=422, detail="Enter a 10-digit phone number.")
    if not body.pincode.strip().isdigit() or len(body.pincode.strip()) != 6:
        raise HTTPException(status_code=422, detail="Enter a 6-digit PIN code.")

    with db.connection() as conn:
        payload = cart_payload(conn, user["id"])
        if not payload["items"]:
            raise HTTPException(status_code=409, detail="Your cart is empty.")
        order_id, order_no = db.create_order(
            conn, user["id"], payload["items"], payload["totals"], body.model_dump()
        )
    return {
        "order_no": order_no,
        "totals": payload["totals"],
        "upi_link": payments.upi_deep_link(payload["totals"]["total_paise"], order_no),
        "merchant_vpa": payments.MERCHANT_VPA,
        "merchant_name": payments.MERCHANT_NAME,
    }


@app.post("/api/checkout/confirm")
def checkout_confirm(body: ConfirmBody, user=Depends(current_user)):
    """Step 2. Authorise the payment, then settle or fail the order."""
    with db.connection() as conn:
        order = db.get_order(conn, user["id"], body.order_no)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found.")
        if order["status"] == "paid":
            return {"order": decorate_order(order), "already_paid": True}

        details = {"upi_id": body.upi_id, "number": body.number,
                   "holder": body.holder, "expiry": body.expiry, "cvv": body.cvv}
        result = payments.process_payment(body.method, order["total_paise"], details)
        status = db.record_payment(conn, order["id"], result)

        if status == "paid":
            for item in order["items"]:
                db.decrement_stock(conn, item["product_id"], item["size"], item["qty"])
            db.clear_cart(conn, user["id"])

        fresh = db.get_order(conn, user["id"], body.order_no)

    if status != "paid":
        return {
            "order": decorate_order(fresh),
            "success": False,
            "errors": result.get("errors") or [result.get("failure_note", "Payment failed.")],
        }
    return {"order": decorate_order(fresh), "success": True, "errors": []}


# --------------------------------------------------------------------------
# Orders
# --------------------------------------------------------------------------

@app.get("/api/orders")
def orders(user=Depends(current_user)):
    with db.connection() as conn:
        return {"orders": [decorate_order(o) for o in db.list_orders(conn, user["id"])]}


@app.get("/api/orders/{order_no}")
def order_detail(order_no: str, user=Depends(current_user)):
    with db.connection() as conn:
        order = db.get_order(conn, user["id"], order_no)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found.")
    return {"order": decorate_order(order)}


@app.get("/api/health")
def health():
    with db.connection() as conn:
        count = conn.execute("SELECT COUNT(*) AS n FROM products").fetchone()["n"]
    return {"status": "ok", "products": count, "database": "libSQL" if os.environ.get("TURSO_DATABASE_URL") else os.path.basename(db.DB_PATH)}


# --------------------------------------------------------------------------
# Optionally serve the built frontend, so `npm run build` gives you a
# single-process deployment on http://127.0.0.1:8000
# --------------------------------------------------------------------------

_DIST = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "frontend", "dist",
)
if os.path.isdir(_DIST):
    from fastapi.staticfiles import StaticFiles
    from starlette.exceptions import HTTPException as StarletteHTTPException

    class StorefrontFiles(StaticFiles):
        async def get_response(self, path, scope):
            try:
                return await super().get_response(path, scope)
            except StarletteHTTPException as exc:
                if exc.status_code != 404 or scope["method"] not in {"GET", "HEAD"}:
                    raise
                if path == "api" or path.startswith(("api/", "assets/")):
                    raise
                if not any(
                    key == b"accept" and b"text/html" in value
                    for key, value in scope["headers"]
                ):
                    raise
                return await super().get_response("index.html", scope)

    app.mount("/", StorefrontFiles(directory=_DIST, html=True), name="frontend")
