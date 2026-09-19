"""
Unit tests for the AIRTIGHT backend core.

Run from the backend directory with:   python -m unittest discover -s tests -v

These tests use only the standard library, so they pass before FastAPI is
installed. Every test runs against a throwaway database in a temp directory,
so your real airtight.db is never touched.
"""

import os
import sys
import tempfile
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import auth, db, payments, seed


class DatabaseTestCase(unittest.TestCase):
    """Base class giving each test a fresh, seeded database."""

    def setUp(self):
        self.tmpdir = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.tmpdir.name, "test.db")
        db.init_db(self.path)
        with db.connection(self.path) as conn:
            seed.seed(conn)

    def tearDown(self):
        self.tmpdir.cleanup()

    def make_user(self, email="kunal@example.com"):
        with db.connection(self.path) as conn:
            return db.create_user(conn, "Kunal Sharma", email,
                                  auth.hash_password("sneakers2026"))


class TestPasswords(unittest.TestCase):
    def test_hash_is_salted_and_verifies(self):
        first = auth.hash_password("sneakers2026")
        second = auth.hash_password("sneakers2026")
        self.assertNotEqual(first, second, "two hashes of one password must differ (unique salt)")
        self.assertTrue(auth.verify_password("sneakers2026", first))
        self.assertTrue(auth.verify_password("sneakers2026", second))

    def test_wrong_password_rejected(self):
        stored = auth.hash_password("sneakers2026")
        self.assertFalse(auth.verify_password("sneakers2025", stored))
        self.assertFalse(auth.verify_password("", stored))

    def test_hash_format(self):
        parts = auth.hash_password("sneakers2026").split("$")
        self.assertEqual(len(parts), 4)
        self.assertEqual(parts[0], "pbkdf2_sha256")
        self.assertEqual(int(parts[1]), auth.PBKDF2_ITERATIONS)

    def test_garbage_stored_hash_does_not_crash(self):
        for junk in ["", "nonsense", "a$b$c", None]:
            self.assertFalse(auth.verify_password("x", junk))

    def test_signup_validation(self):
        self.assertEqual(auth.validate_signup("Kunal Sharma", "k@example.com", "sneakers2026"), [])
        self.assertTrue(auth.validate_signup("K", "k@example.com", "sneakers2026"))
        self.assertTrue(auth.validate_signup("Kunal", "not-an-email", "sneakers2026"))
        self.assertTrue(auth.validate_signup("Kunal", "k@example.com", "short"))
        self.assertTrue(auth.validate_signup("Kunal", "k@example.com", "12345678"))


class TestTokens(unittest.TestCase):
    def test_round_trip(self):
        token = auth.create_token(7, "k@example.com")
        payload = auth.decode_token(token)
        self.assertEqual(payload["sub"], "7")
        self.assertEqual(payload["email"], "k@example.com")

    def test_tampered_payload_rejected(self):
        token = auth.create_token(7, "k@example.com")
        header, payload, signature = token.split(".")
        forged = auth.create_token(999, "attacker@example.com").split(".")[1]
        with self.assertRaises(auth.TokenError):
            auth.decode_token(f"{header}.{forged}.{signature}")

    def test_malformed_tokens_rejected(self):
        for bad in ["", "abc", "a.b", "a.b.c.d", None]:
            with self.assertRaises(auth.TokenError):
                auth.decode_token(bad)

    def test_expired_token_rejected(self):
        past = int(time.time()) - 10_000
        token = auth.create_token(7, "k@example.com", ttl=60, now=past)
        with self.assertRaises(auth.TokenError):
            auth.decode_token(token)

    def test_token_valid_before_expiry(self):
        now = int(time.time())
        token = auth.create_token(7, "k@example.com", ttl=120, now=now)
        self.assertEqual(auth.decode_token(token, now=now + 60)["sub"], "7")


class TestUsers(DatabaseTestCase):
    def test_create_and_fetch(self):
        user = self.make_user()
        self.assertEqual(user["email"], "kunal@example.com")
        with db.connection(self.path) as conn:
            found = db.get_user_by_email(conn, "KUNAL@EXAMPLE.COM")
        self.assertEqual(found["id"], user["id"], "email lookup must be case-insensitive")

    def test_duplicate_email_rejected(self):
        self.make_user()
        with self.assertRaises(ValueError):
            with db.connection(self.path) as conn:
                db.create_user(conn, "Someone Else", "kunal@example.com",
                               auth.hash_password("another-pass-1"))


class TestCatalogue(DatabaseTestCase):
    def test_seed_is_idempotent(self):
        with db.connection(self.path) as conn:
            seed.seed(conn)
            seed.seed(conn)
            products = db.list_products(conn)
        self.assertEqual(len(products), len(seed.PRODUCTS))

    def test_filter_and_search(self):
        with db.connection(self.path) as conn:
            kids = db.list_products(conn, category="kids")
            found = db.list_products(conn, search="Vertex")
            everything = db.list_products(conn, category="all")
        self.assertTrue(kids and all(p["category"] == "kids" for p in kids))
        self.assertEqual(len(found), 1)
        self.assertEqual(len(everything), len(seed.PRODUCTS))

    def test_product_has_sizes(self):
        with db.connection(self.path) as conn:
            product = db.get_product(conn, "vertex-03-varsity-purple")
        self.assertEqual(len(product["sizes"]), len(seed.SIZES))
        self.assertIn("stock", product["sizes"][0])


class TestCart(DatabaseTestCase):
    def setUp(self):
        super().setUp()
        self.user = self.make_user()

    def test_add_and_total(self):
        with db.connection(self.path) as conn:
            product = db.get_product(conn, "apex-low-storm-blue")
            db.add_to_cart(conn, self.user["id"], product["id"], "9", 2)
            cart = db.get_cart(conn, self.user["id"])
        self.assertEqual(len(cart), 1)
        self.assertEqual(cart[0]["line_total_paise"], product["price_paise"] * 2)

    def test_same_line_merges_quantity(self):
        with db.connection(self.path) as conn:
            product = db.get_product(conn, "apex-low-storm-blue")
            db.add_to_cart(conn, self.user["id"], product["id"], "9", 1)
            db.add_to_cart(conn, self.user["id"], product["id"], "9", 2)
            cart = db.get_cart(conn, self.user["id"])
        self.assertEqual(len(cart), 1)
        self.assertEqual(cart[0]["qty"], 3)

    def test_different_colourway_is_a_separate_line(self):
        with db.connection(self.path) as conn:
            product = db.get_product(conn, "apex-low-storm-blue")
            db.add_to_cart(conn, self.user["id"], product["id"], "9", 1,
                           {"upper": "#ffffff", "accent": "#1d4ed8"})
            db.add_to_cart(conn, self.user["id"], product["id"], "9", 1,
                           {"upper": "#000000", "accent": "#1d4ed8"})
            cart = db.get_cart(conn, self.user["id"])
        self.assertEqual(len(cart), 2)

    def test_colourway_key_is_order_independent(self):
        a = db.colorway_key({"upper": "#fff", "accent": "#000"})
        b = db.colorway_key({"accent": "#000", "upper": "#fff"})
        self.assertEqual(a, b)

    def test_update_and_remove(self):
        with db.connection(self.path) as conn:
            product = db.get_product(conn, "apex-low-storm-blue")
            item_id = db.add_to_cart(conn, self.user["id"], product["id"], "9", 1)
            db.update_cart_qty(conn, self.user["id"], item_id, 5)
            self.assertEqual(db.get_cart(conn, self.user["id"])[0]["qty"], 5)
            db.update_cart_qty(conn, self.user["id"], item_id, 0)
            self.assertEqual(db.get_cart(conn, self.user["id"]), [])

    def test_cart_is_private_to_its_owner(self):
        other = self.make_user("someone@example.com")
        with db.connection(self.path) as conn:
            product = db.get_product(conn, "apex-low-storm-blue")
            item_id = db.add_to_cart(conn, self.user["id"], product["id"], "9", 1)
            # Another user must not be able to delete a line they do not own.
            db.remove_cart_item(conn, other["id"], item_id)
            self.assertEqual(len(db.get_cart(conn, self.user["id"])), 1)


class TestTotals(unittest.TestCase):
    def test_gst_and_shipping(self):
        items = [{"price_paise": 100_000, "qty": 1}]     # Rs 1,000
        totals = payments.compute_totals(items)
        self.assertEqual(totals["subtotal_paise"], 100_000)
        self.assertEqual(totals["shipping_paise"], payments.FLAT_SHIPPING_PAISE)
        self.assertEqual(totals["tax_paise"], 18_000)
        self.assertEqual(totals["total_paise"], 100_000 + 19_900 + 18_000)

    def test_free_shipping_above_threshold(self):
        totals = payments.compute_totals([{"price_paise": 1_299_900, "qty": 1}])
        self.assertEqual(totals["shipping_paise"], 0)

    def test_empty_cart(self):
        totals = payments.compute_totals([])
        self.assertEqual(totals["total_paise"], 0)
        self.assertEqual(totals["shipping_paise"], 0)

    def test_totals_are_integers(self):
        # An odd subtotal would produce a fractional paise if floats were used.
        totals = payments.compute_totals([{"price_paise": 33_333, "qty": 3}])
        for key in ("subtotal_paise", "shipping_paise", "tax_paise", "total_paise"):
            self.assertIsInstance(totals[key], int)

    def test_rupee_formatting_uses_indian_grouping(self):
        self.assertEqual(payments.rupees(1_299_900), "12,999.00")
        self.assertEqual(payments.rupees(100_000), "1,000.00")
        self.assertEqual(payments.rupees(12_345_678), "1,23,456.78")
        self.assertEqual(payments.rupees(0), "0.00")


class TestCardValidation(unittest.TestCase):
    def test_merchant_vpa_uses_customer_upi(self):
        self.assertEqual(payments.MERCHANT_VPA, "kunal018pandit@oksbi")

    def test_luhn_accepts_known_test_numbers(self):
        for number in ["4111111111111111", "5555555555554444", "4000000000000002"]:
            self.assertTrue(payments.luhn_check(number), number)

    def test_luhn_rejects_typos(self):
        self.assertFalse(payments.luhn_check("4111111111111112"))
        self.assertFalse(payments.luhn_check("1234"))
        self.assertFalse(payments.luhn_check(""))

    def test_brand_detection(self):
        self.assertEqual(payments.card_brand("4111111111111111"), "Visa")
        self.assertEqual(payments.card_brand("5555555555554444"), "Mastercard")
        self.assertEqual(payments.card_brand("378282246310005"), "American Express")
        self.assertEqual(payments.card_brand("6521111111111110"), "RuPay")

    def test_documented_test_cards_are_actually_usable(self):
        """Every card the checkout page advertises must behave as advertised."""
        for number in ["4111111111111111", "5555555555554444", "6521111111111110"]:
            with self.subTest(number=number):
                self.assertTrue(payments.luhn_check(number))
                result = payments.process_payment(
                    "card", 100_000,
                    {"number": number, "holder": "Kunal Sharma",
                     "expiry": "12/30", "cvv": "123"},
                )
                self.assertEqual(result["status"], "success", result.get("errors"))
        declined = payments.process_payment(
            "card", 100_000,
            {"number": "4000000000000002", "holder": "Kunal Sharma",
             "expiry": "12/30", "cvv": "123"},
        )
        self.assertEqual(declined["status"], "failed")

    def test_expiry(self):
        self.assertTrue(payments.validate_expiry("12/99")[0])
        self.assertFalse(payments.validate_expiry("01/20")[0])
        self.assertFalse(payments.validate_expiry("13/30")[0])
        self.assertFalse(payments.validate_expiry("garbage")[0])

    def test_full_card_validation(self):
        self.assertEqual(
            payments.validate_card("4111 1111 1111 1111", "Kunal Sharma", "12/99", "123"), []
        )
        self.assertTrue(payments.validate_card("4111111111111112", "Kunal", "12/99", "123"))
        self.assertTrue(payments.validate_card("4111111111111111", "Kunal", "12/99", "12"))

    def test_amex_needs_four_digit_cvv(self):
        self.assertTrue(payments.validate_card("378282246310005", "Kunal", "12/99", "123"))
        self.assertEqual(payments.validate_card("378282246310005", "Kunal", "12/99", "1234"), [])


class TestUpi(unittest.TestCase):
    def test_valid_ids(self):
        for vpa in ["kunal@okicici", "kunal.sharma@okhdfcbank", "9876543210@paytm"]:
            self.assertEqual(payments.validate_upi_id(vpa), [], vpa)

    def test_invalid_ids(self):
        for vpa in ["", "kunal", "@okicici", "kunal@", "kunal@@icici"]:
            self.assertTrue(payments.validate_upi_id(vpa), vpa)

    def test_deep_link_contains_amount_and_reference(self):
        link = payments.upi_deep_link(1_299_900, "AIR-2026-0001")
        self.assertIn("upi://pay?", link)
        self.assertIn("am=12999.00", link)
        self.assertIn("tr=AIR-2026-0001", link)
        self.assertIn("cu=INR", link)


class TestGateway(unittest.TestCase):
    def test_upi_success(self):
        result = payments.process_payment("upi", 100_000, {"upi_id": "kunal@okicici"})
        self.assertEqual(result["status"], "success")
        self.assertTrue(result["reference"])

    def test_upi_declined_path(self):
        result = payments.process_payment("upi", 100_000, {"upi_id": "fail@upi"})
        self.assertEqual(result["status"], "failed")
        self.assertTrue(result["errors"])

    def test_card_success_and_last4(self):
        result = payments.process_payment("card", 100_000, {
            "number": "4111 1111 1111 1111", "holder": "Kunal Sharma",
            "expiry": "12/99", "cvv": "123"})
        self.assertEqual(result["status"], "success")
        self.assertEqual(result["card_last4"], "1111")
        self.assertEqual(result["card_brand"], "Visa")

    def test_card_declined_by_issuer(self):
        result = payments.process_payment("card", 100_000, {
            "number": "4000 0000 0000 0002", "holder": "Kunal Sharma",
            "expiry": "12/99", "cvv": "123"})
        self.assertEqual(result["status"], "failed")

    def test_invalid_card_reports_errors(self):
        result = payments.process_payment("card", 100_000, {
            "number": "1234", "holder": "", "expiry": "bad", "cvv": "1"})
        self.assertEqual(result["status"], "failed")
        self.assertGreaterEqual(len(result["errors"]), 3)

    def test_cod_limit(self):
        self.assertEqual(payments.process_payment("cod", 100_000)["status"], "success")
        self.assertEqual(payments.process_payment("cod", 5_000_000)["status"], "failed")

    def test_zero_amount_rejected(self):
        self.assertEqual(payments.process_payment("upi", 0, {"upi_id": "a@ok"})["status"], "failed")

    def test_unknown_method_rejected(self):
        self.assertEqual(payments.process_payment("bitcoin", 100_000)["status"], "failed")

    def test_card_number_is_never_returned(self):
        result = payments.process_payment("card", 100_000, {
            "number": "4111 1111 1111 1111", "holder": "Kunal Sharma",
            "expiry": "12/99", "cvv": "123"})
        self.assertNotIn("number", result)
        self.assertNotIn("cvv", result)
        self.assertNotIn("4111111111111111", str(result))


class TestOrders(DatabaseTestCase):
    def setUp(self):
        super().setUp()
        self.user = self.make_user()

    def place_order(self, method="upi", details=None):
        with db.connection(self.path) as conn:
            product = db.get_product(conn, "apex-low-storm-blue")
            db.add_to_cart(conn, self.user["id"], product["id"], "9", 2)
            items = db.get_cart(conn, self.user["id"])
            totals = payments.compute_totals(items)
            order_id, order_no = db.create_order(conn, self.user["id"], items, totals, {
                "name": "Kunal Sharma", "phone": "9876543210",
                "address": "12 MG Road", "city": "Pune", "pincode": "411001"})
            result = payments.process_payment(method, totals["total_paise"],
                                              details or {"upi_id": "kunal@okicici"})
            status = db.record_payment(conn, order_id, result)
            if status == "paid":
                for item in items:
                    db.decrement_stock(conn, item["product_id"], item["size"], item["qty"])
                db.clear_cart(conn, self.user["id"])
            return order_no, status, totals

    def test_successful_order_flow(self):
        order_no, status, totals = self.place_order()
        self.assertEqual(status, "paid")
        with db.connection(self.path) as conn:
            order = db.get_order(conn, self.user["id"], order_no)
            self.assertEqual(db.get_cart(conn, self.user["id"]), [], "cart must be emptied")
        self.assertEqual(order["total_paise"], totals["total_paise"])
        self.assertEqual(len(order["items"]), 1)
        self.assertEqual(order["items"][0]["qty"], 2)
        self.assertEqual(order["payment"]["status"], "success")
        self.assertEqual(order["ship_city"], "Pune")

    def test_failed_payment_keeps_cart(self):
        order_no, status, _ = self.place_order(details={"upi_id": "fail@upi"})
        self.assertEqual(status, "payment_failed")
        with db.connection(self.path) as conn:
            self.assertEqual(len(db.get_cart(conn, self.user["id"])), 1,
                             "a declined payment must not clear the cart")
            self.assertEqual(db.get_order(conn, self.user["id"], order_no)["status"],
                             "payment_failed")

    def test_stock_decrements(self):
        with db.connection(self.path) as conn:
            before = {s["size"]: s["stock"] for s in db.get_product(conn, "apex-low-storm-blue")["sizes"]}
        self.place_order()
        with db.connection(self.path) as conn:
            after = {s["size"]: s["stock"] for s in db.get_product(conn, "apex-low-storm-blue")["sizes"]}
        self.assertEqual(after["9"], before["9"] - 2)

    def test_order_numbers_increment(self):
        first, _, _ = self.place_order()
        second, _, _ = self.place_order()
        self.assertNotEqual(first, second)
        self.assertLess(first, second)

    def test_order_is_private_to_its_owner(self):
        order_no, _, _ = self.place_order()
        other = self.make_user("other@example.com")
        with db.connection(self.path) as conn:
            self.assertIsNone(db.get_order(conn, other["id"], order_no))
            self.assertEqual(db.list_orders(conn, other["id"]), [])

    def test_order_item_snapshots_price(self):
        order_no, _, _ = self.place_order()
        with db.connection(self.path) as conn:
            original = db.get_product(conn, "apex-low-storm-blue")["price_paise"]
            conn.execute("UPDATE products SET price_paise = 1 WHERE slug = ?",
                         ("apex-low-storm-blue",))
            order = db.get_order(conn, self.user["id"], order_no)
        self.assertEqual(order["items"][0]["unit_price_paise"], original,
                         "changing a product price must not rewrite past orders")


if __name__ == "__main__":
    unittest.main(verbosity=2)
