"""
End-to-end test of the FastAPI route functions.

FastAPI and pydantic are replaced with tiny stand-ins (see `_install_stubs`)
so this suite runs before `pip install -r requirements.txt`. The route
functions themselves are the real ones from app.main, so the wiring between
routes, the database and the payment gateway is genuinely exercised -- only
the HTTP transport is faked.

Run with:   python -m unittest tests.test_api_flow -v
"""

import os
import sys
import tempfile
import types
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# The database path is read when app.db is imported, so point it at a temp
# file *before* any application module loads.
_TMP = tempfile.TemporaryDirectory()
os.environ["AIRTIGHT_DB"] = os.path.join(_TMP.name, "api-test.db")


def _install_stubs():
    """Register minimal fastapi/pydantic modules in sys.modules."""
    if "fastapi" in sys.modules:
        return

    class HTTPException(Exception):
        def __init__(self, status_code=500, detail=""):
            super().__init__(detail)
            self.status_code = status_code
            self.detail = detail

    def Depends(dependency=None):
        return None

    def Header(default="", **kwargs):
        return default

    def Query(default=None, **kwargs):
        return default

    class FastAPI:
        def __init__(self, **kwargs):
            self.routes = []

        def add_middleware(self, *args, **kwargs):
            pass

        def mount(self, *args, **kwargs):
            pass

        def on_event(self, name):
            def decorator(fn):
                return fn
            return decorator

        def _register(self, method, path):
            def decorator(fn):
                self.routes.append((method, path, fn.__name__))
                return fn
            return decorator

        def get(self, path, **kwargs):
            return self._register("GET", path)

        def post(self, path, **kwargs):
            return self._register("POST", path)

        def patch(self, path, **kwargs):
            return self._register("PATCH", path)

        def delete(self, path, **kwargs):
            return self._register("DELETE", path)

    fastapi = types.ModuleType("fastapi")
    fastapi.FastAPI = FastAPI
    fastapi.HTTPException = HTTPException
    fastapi.Depends = Depends
    fastapi.Header = Header
    fastapi.Query = Query

    middleware = types.ModuleType("fastapi.middleware")
    cors = types.ModuleType("fastapi.middleware.cors")
    cors.CORSMiddleware = object
    staticfiles = types.ModuleType("fastapi.staticfiles")

    class _StaticFiles:
        def __init__(self, **kwargs):
            pass

    staticfiles.StaticFiles = _StaticFiles

    class BaseModel:
        """Just enough of pydantic: keyword init, defaults, model_dump."""

        def __init__(self, **kwargs):
            fields = {}
            for klass in reversed(type(self).__mro__):
                fields.update(getattr(klass, "__annotations__", {}))
            self._fields = list(fields)
            for field in fields:
                if field in kwargs:
                    setattr(self, field, kwargs[field])
                elif hasattr(type(self), field):
                    default = getattr(type(self), field)
                    # Mutable defaults must not be shared between instances.
                    setattr(self, field, dict(default) if isinstance(default, dict) else default)
                else:
                    raise TypeError(f"missing required field: {field}")

        def model_dump(self):
            return {f: getattr(self, f) for f in self._fields}

    pydantic = types.ModuleType("pydantic")
    pydantic.BaseModel = BaseModel

    sys.modules.update({
        "fastapi": fastapi,
        "fastapi.middleware": middleware,
        "fastapi.middleware.cors": cors,
        "fastapi.staticfiles": staticfiles,
        "pydantic": pydantic,
    })


_install_stubs()

from app import db, main, payments   # noqa: E402  (import must follow the stubs)

HTTPException = sys.modules["fastapi"].HTTPException


class ApiFlowTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        main.startup()          # creates tables and seeds the catalogue

    def register(self, email="flow@example.com"):
        return main.register(main.RegisterBody(
            name="Kunal Sharma", email=email, password="sneakers2026"))

    # ---------------- auth ----------------

    def test_register_login_and_me(self):
        created = self.register("auth1@example.com")
        self.assertIn("token", created)
        self.assertNotIn("password_hash", created["user"],
                         "the password hash must never leave the server")

        signed_in = main.login(main.LoginBody(email="auth1@example.com",
                                              password="sneakers2026"))
        self.assertTrue(signed_in["token"])

        user = main.current_user(authorization=f"Bearer {signed_in['token']}")
        self.assertEqual(main.me(user=user)["user"]["email"], "auth1@example.com")

    def test_duplicate_registration_conflicts(self):
        self.register("dupe@example.com")
        with self.assertRaises(HTTPException) as ctx:
            self.register("dupe@example.com")
        self.assertEqual(ctx.exception.status_code, 409)

    def test_weak_password_rejected(self):
        with self.assertRaises(HTTPException) as ctx:
            main.register(main.RegisterBody(name="Kunal", email="weak@example.com",
                                            password="123"))
        self.assertEqual(ctx.exception.status_code, 422)

    def test_signup_reports_every_problem_at_once(self):
        """The form lists all problems, so the API must send all of them."""
        with self.assertRaises(HTTPException) as ctx:
            main.register(main.RegisterBody(name="K", email="not-an-email", password="abc"))
        detail = ctx.exception.detail
        self.assertIsInstance(detail, list)
        self.assertEqual(len(detail), 3)          # name, email and password

    def test_bad_login_and_bad_token_are_401(self):
        self.register("wrongpass@example.com")
        with self.assertRaises(HTTPException) as ctx:
            main.login(main.LoginBody(email="wrongpass@example.com", password="nope"))
        self.assertEqual(ctx.exception.status_code, 401)

        for header in ["", "Bearer nonsense", "Basic abc"]:
            with self.assertRaises(HTTPException) as ctx:
                main.current_user(authorization=header)
            self.assertEqual(ctx.exception.status_code, 401)

    # ---------------- catalogue ----------------

    def test_products_are_decorated(self):
        listing = main.products(category="all", search="")["products"]
        self.assertGreaterEqual(len(listing), 8)
        first = listing[0]
        for key in ("price_display", "discount_percent", "in_stock", "sizes"):
            self.assertIn(key, first)
        self.assertRegex(first["price_display"], r"^[\d,]+\.\d{2}$")

    def test_product_detail_and_404(self):
        product = main.product_detail("vertex-03-varsity-purple")["product"]
        self.assertEqual(product["subtitle"], "Varsity Purple")
        with self.assertRaises(HTTPException) as ctx:
            main.product_detail("no-such-shoe")
        self.assertEqual(ctx.exception.status_code, 404)

    # ---------------- cart ----------------

    def signed_in_user(self, email):
        token = self.register(email)["token"]
        return main.current_user(authorization=f"Bearer {token}")

    def test_cart_add_update_remove(self):
        user = self.signed_in_user("cart@example.com")
        product = main.product_detail("apex-low-storm-blue")["product"]

        cart = main.add_cart(main.CartAddBody(product_id=product["id"], size="9", qty=2),
                             user=user)
        self.assertEqual(cart["totals"]["item_count"], 2)
        self.assertEqual(cart["items"][0]["line_total_display"],
                         main.payments.rupees(product["price_paise"] * 2))

        item_id = cart["items"][0]["id"]
        cart = main.patch_cart(item_id, main.CartQtyBody(qty=1), user=user)
        self.assertEqual(cart["totals"]["item_count"], 1)

        cart = main.delete_cart(item_id, user=user)
        self.assertEqual(cart["items"], [])
        self.assertEqual(cart["totals"]["total_paise"], 0)

    def test_out_of_stock_size_rejected(self):
        user = self.signed_in_user("stock@example.com")
        product = main.product_detail("vertex-03-varsity-purple")["product"]
        sold_out = [s["size"] for s in product["sizes"] if s["stock"] == 0]
        self.assertTrue(sold_out, "seed data should include a sold-out size")
        with self.assertRaises(HTTPException) as ctx:
            main.add_cart(main.CartAddBody(product_id=product["id"],
                                           size=sold_out[0], qty=1), user=user)
        self.assertEqual(ctx.exception.status_code, 409)

    def test_unknown_size_and_bad_qty_rejected(self):
        user = self.signed_in_user("badcart@example.com")
        product = main.product_detail("apex-low-storm-blue")["product"]
        with self.assertRaises(HTTPException):
            main.add_cart(main.CartAddBody(product_id=product["id"], size="42", qty=1), user=user)
        with self.assertRaises(HTTPException):
            main.add_cart(main.CartAddBody(product_id=product["id"], size="9", qty=99), user=user)

    def test_cart_cannot_exceed_stock_across_adds_or_updates(self):
        user = self.signed_in_user("stock-total@example.com")
        product = main.product_detail("apex-low-storm-blue")["product"]
        available = next(s["stock"] for s in product["sizes"] if s["size"] == "9")
        cart = main.add_cart(main.CartAddBody(product_id=product["id"], size="9", qty=10), user=user)
        main.add_cart(main.CartAddBody(product_id=product["id"], size="9",
                                       qty=available - 10), user=user)
        with self.assertRaises(HTTPException) as ctx:
            main.add_cart(main.CartAddBody(product_id=product["id"], size="9", qty=1), user=user)
        self.assertEqual(ctx.exception.status_code, 409)
        low_stock_cart = main.add_cart(
            main.CartAddBody(product_id=product["id"], size="7", qty=1), user=user
        )
        with self.assertRaises(HTTPException) as ctx:
            main.patch_cart(low_stock_cart["items"][-1]["id"], main.CartQtyBody(qty=8), user=user)
        self.assertEqual(ctx.exception.status_code, 409)

    def test_free_shipping_message_switches(self):
        user = self.signed_in_user("ship@example.com")
        cheap = main.product_detail("nimbus-court-kids")["product"]
        cart = main.add_cart(main.CartAddBody(product_id=cheap["id"], size="8", qty=1), user=user)
        self.assertNotEqual(cart["totals"]["shipping_display"], "FREE")
        cart = main.add_cart(main.CartAddBody(product_id=cheap["id"], size="9", qty=10), user=user)
        self.assertEqual(cart["totals"]["shipping_display"], "FREE")

    # ---------------- checkout ----------------

    GOOD_ADDRESS = dict(name="Kunal Sharma", phone="9876543210",
                        address="12 MG Road, Shivajinagar", city="Pune", pincode="411001")

    def prepare_checkout(self, email):
        user = self.signed_in_user(email)
        product = main.product_detail("apex-low-storm-blue")["product"]
        main.add_cart(main.CartAddBody(product_id=product["id"], size="9", qty=1,
                                       colorway={"upper": "#ffffff", "accent": "#1d4ed8"}),
                      user=user)
        intent = main.checkout_intent(main.ShippingBody(**self.GOOD_ADDRESS), user=user)
        return user, intent

    def test_intent_returns_upi_link_and_qr_data(self):
        _, intent = self.prepare_checkout("intent@example.com")
        self.assertTrue(intent["order_no"].startswith("AIR-"))
        self.assertIn("upi://pay?", intent["upi_link"])
        self.assertIn(f"am={intent['totals']['total_paise'] // 100}", intent["upi_link"])

    def test_intent_validates_address(self):
        user = self.signed_in_user("addr@example.com")
        product = main.product_detail("apex-low-storm-blue")["product"]
        main.add_cart(main.CartAddBody(product_id=product["id"], size="9", qty=1), user=user)
        for bad in [{"phone": "12345"}, {"pincode": "41"}, {"city": ""}]:
            body = {**self.GOOD_ADDRESS, **bad}
            with self.assertRaises(HTTPException) as ctx:
                main.checkout_intent(main.ShippingBody(**body), user=user)
            self.assertEqual(ctx.exception.status_code, 422)

    def test_intent_rejects_empty_cart(self):
        user = self.signed_in_user("emptycart@example.com")
        with self.assertRaises(HTTPException) as ctx:
            main.checkout_intent(main.ShippingBody(**self.GOOD_ADDRESS), user=user)
        self.assertEqual(ctx.exception.status_code, 409)

    def test_upi_payment_completes_order(self):
        user, intent = self.prepare_checkout("upipay@example.com")
        result = main.checkout_confirm(main.ConfirmBody(
            order_no=intent["order_no"], method="upi", upi_id="kunal@okicici"), user=user)
        self.assertTrue(result["success"])
        self.assertEqual(result["order"]["status"], "paid")
        self.assertEqual(result["order"]["payment"]["method"], "upi")
        # The customiser choice must survive onto the order line.
        self.assertEqual(result["order"]["items"][0]["colorway"]["accent"], "#1d4ed8")
        self.assertEqual(main.read_cart(user=user)["items"], [],
                         "a paid order must empty the cart")

    def test_card_payment_completes_order(self):
        user, intent = self.prepare_checkout("cardpay@example.com")
        result = main.checkout_confirm(main.ConfirmBody(
            order_no=intent["order_no"], method="card", number="4111 1111 1111 1111",
            holder="Kunal Sharma", expiry="12/99", cvv="123"), user=user)
        self.assertTrue(result["success"])
        self.assertEqual(result["order"]["payment"]["card_last4"], "1111")
        self.assertEqual(result["order"]["payment"]["card_brand"], "Visa")

    def test_declined_card_leaves_cart_intact(self):
        user, intent = self.prepare_checkout("declined@example.com")
        result = main.checkout_confirm(main.ConfirmBody(
            order_no=intent["order_no"], method="card", number="4000 0000 0000 0002",
            holder="Kunal Sharma", expiry="12/99", cvv="123"), user=user)
        self.assertFalse(result["success"])
        self.assertTrue(result["errors"])
        self.assertEqual(result["order"]["status"], "payment_failed")
        self.assertEqual(len(main.read_cart(user=user)["items"]), 1,
                         "a declined payment must not empty the cart")

    def test_paying_twice_is_idempotent(self):
        user, intent = self.prepare_checkout("twice@example.com")
        body = main.ConfirmBody(order_no=intent["order_no"], method="upi",
                                upi_id="kunal@okicici")
        main.checkout_confirm(body, user=user)
        again = main.checkout_confirm(body, user=user)
        self.assertTrue(again.get("already_paid"))

    def test_cannot_pay_for_someone_elses_order(self):
        _, intent = self.prepare_checkout("victim@example.com")
        attacker = self.signed_in_user("attacker@example.com")
        with self.assertRaises(HTTPException) as ctx:
            main.checkout_confirm(main.ConfirmBody(
                order_no=intent["order_no"], method="upi", upi_id="a@okicici"), user=attacker)
        self.assertEqual(ctx.exception.status_code, 404)

    # ---------------- orders ----------------

    def test_order_history(self):
        user, intent = self.prepare_checkout("history@example.com")
        main.checkout_confirm(main.ConfirmBody(order_no=intent["order_no"], method="cod"),
                              user=user)
        history = main.orders(user=user)["orders"]
        self.assertEqual(len(history), 1)
        self.assertEqual(history[0]["order_no"], intent["order_no"])
        self.assertIn("total_display", history[0])
        detail = main.order_detail(intent["order_no"], user=user)["order"]
        self.assertEqual(detail["payment"]["method"], "cod")
        with self.assertRaises(HTTPException):
            main.order_detail("AIR-1999-0001", user=user)

    def test_cart_totals_expose_the_free_shipping_threshold(self):
        """The bag page draws a progress bar, so it needs the raw threshold."""
        user = self.signed_in_user("threshold@example.com")
        product = main.product_detail("apex-low-storm-blue")["product"]
        main.add_cart(main.CartAddBody(product_id=product["id"], size="9", qty=1), user=user)
        totals = main.read_cart(user=user)["totals"]
        self.assertEqual(totals["free_shipping_threshold_paise"],
                         payments.FREE_SHIPPING_THRESHOLD_PAISE)
        self.assertIn("free_shipping_threshold_display", totals)

    def test_health(self):
        self.assertEqual(main.health()["status"], "ok")

    def test_every_route_is_registered(self):
        paths = {(m, p) for m, p, _ in main.app.routes}
        for expected in [
            ("POST", "/api/auth/register"), ("POST", "/api/auth/login"),
            ("GET", "/api/auth/me"), ("GET", "/api/products"),
            ("GET", "/api/products/{slug}"), ("GET", "/api/cart"),
            ("POST", "/api/cart"), ("PATCH", "/api/cart/{item_id}"),
            ("DELETE", "/api/cart/{item_id}"), ("POST", "/api/checkout/intent"),
            ("POST", "/api/checkout/confirm"), ("GET", "/api/orders"),
            ("GET", "/api/orders/{order_no}"), ("GET", "/api/health"),
        ]:
            self.assertIn(expected, paths)


if __name__ == "__main__":
    unittest.main(verbosity=2)
