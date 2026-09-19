"""
Simulated payment gateway supporting UPI, cards and cash on delivery.

This module deliberately mimics the *shape* of a real gateway such as
Razorpay -- you create an intent, the customer authorises it, then you
confirm and receive a reference id -- but it settles no real money. That
makes the checkout demonstrable offline and means no live API keys ever sit
in the repository.

Card numbers are checked with the Luhn algorithm and UPI IDs against the
virtual payment address format, so invalid input is rejected exactly as a
real gateway would reject it.

Test cases for the demo:
    Card 4111 1111 1111 1111  -> success (Visa)
    Card 5555 5555 5555 4444  -> success (Mastercard)
    Card 6521 1111 1111 1110  -> success (RuPay)
    Card 4000 0000 0000 0002  -> declined by issuer
    UPI  anything@okhdfcbank  -> success
    UPI  fail@upi             -> declined
"""

import re
import secrets
import time

GST_PERCENT = 18
FREE_SHIPPING_THRESHOLD_PAISE = 999_900      # Rs 9,999 -- above the cheapest shoe, so the nudge is meaningful
FLAT_SHIPPING_PAISE = 19_900                 # Rs 199

# Payee details of the (fictional) merchant, used to build the UPI deep link.
MERCHANT_VPA = "kunal018pandit@oksbi"
MERCHANT_NAME = "AIRTIGHT Footwear"

UPI_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{1,63}@[A-Za-z][A-Za-z0-9.]{1,31}$")

# A card number that the simulator always declines, mirroring the test cards
# real gateways publish for exercising failure paths.
DECLINE_CARDS = {"4000000000000002"}


# --------------------------------------------------------------------------
# Money
# --------------------------------------------------------------------------

def compute_totals(items):
    """Compute order totals from cart lines, entirely in integer paise.

    Listed prices are treated as pre-tax; GST is added as its own line so the
    breakdown is visible on the invoice.
    """
    subtotal = sum(int(i["price_paise"]) * int(i["qty"]) for i in items)
    shipping = 0 if (subtotal == 0 or subtotal >= FREE_SHIPPING_THRESHOLD_PAISE) else FLAT_SHIPPING_PAISE
    # Round half up without touching floats: (x*18 + 50) // 100
    tax = (subtotal * GST_PERCENT + 50) // 100
    return {
        "subtotal_paise": subtotal,
        "shipping_paise": shipping,
        "tax_paise": tax,
        "total_paise": subtotal + shipping + tax,
        "gst_percent": GST_PERCENT,
        "item_count": sum(int(i["qty"]) for i in items),
    }


def rupees(paise):
    """Format paise as an Indian-style currency string, e.g. 1,29,999.00."""
    paise = int(paise)
    whole, frac = divmod(abs(paise), 100)
    digits = str(whole)
    # Indian grouping: last three digits, then pairs.
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        head = re.sub(r"(\d)(?=(\d\d)+$)", r"\1,", head)
        grouped = f"{head},{tail}"
    else:
        grouped = digits
    sign = "-" if paise < 0 else ""
    return f"{sign}{grouped}.{frac:02d}"


# --------------------------------------------------------------------------
# Card validation
# --------------------------------------------------------------------------

def digits_only(value):
    return re.sub(r"\D", "", value or "")


def luhn_check(number):
    """Standard Luhn checksum used by every major card scheme.

    Double every second digit from the right; subtract 9 if the result
    exceeds 9; the total must be divisible by 10.
    """
    digits = digits_only(number)
    if len(digits) < 12:
        return False
    total = 0
    for index, char in enumerate(reversed(digits)):
        value = int(char)
        if index % 2 == 1:
            value *= 2
            if value > 9:
                value -= 9
        total += value
    return total % 10 == 0


def card_brand(number):
    """Identify the scheme from the issuer identification number."""
    n = digits_only(number)
    if n.startswith("4"):
        return "Visa"
    if n[:2] in {"34", "37"}:
        return "American Express"
    if 51 <= int(n[:2] or 0) <= 55 or 2221 <= int(n[:4] or 0) <= 2720:
        return "Mastercard"
    if n[:4] in {"6521", "6522"} or n[:2] in {"60", "81", "82"}:
        return "RuPay"
    if n.startswith("6011") or n[:2] == "65":
        return "Discover"
    return "Card"


def validate_expiry(expiry, now=None):
    """Accept MM/YY or MM/YYYY and confirm the card has not expired."""
    match = re.match(r"^\s*(\d{1,2})\s*/\s*(\d{2}|\d{4})\s*$", expiry or "")
    if not match:
        return False, "Expiry must look like MM/YY."
    month = int(match.group(1))
    year = int(match.group(2))
    if year < 100:
        year += 2000
    if not 1 <= month <= 12:
        return False, "Expiry month must be between 01 and 12."
    stamp = time.localtime(now) if now is not None else time.localtime()
    # A card is valid through the final day of its expiry month.
    if (year, month) < (stamp.tm_year, stamp.tm_mon):
        return False, "That card has expired."
    return True, ""


def validate_card(number, holder, expiry, cvv, now=None):
    """Return a list of problems with the card details; empty means valid."""
    errors = []
    n = digits_only(number)
    if not n:
        errors.append("Please enter your card number.")
    elif not luhn_check(n):
        errors.append("That card number is not valid. Check for a typo.")
    if not holder or len(holder.strip()) < 2:
        errors.append("Please enter the name printed on the card.")
    ok, message = validate_expiry(expiry, now=now)
    if not ok:
        errors.append(message)
    expected_cvv = 4 if card_brand(n) == "American Express" else 3
    if not re.fullmatch(rf"\d{{{expected_cvv}}}", digits_only(cvv)):
        errors.append(f"CVV must be {expected_cvv} digits.")
    return errors


# --------------------------------------------------------------------------
# UPI
# --------------------------------------------------------------------------

def validate_upi_id(upi_id):
    """Check the virtual payment address format, e.g. name@okhdfcbank."""
    value = (upi_id or "").strip()
    if not value:
        return ["Please enter your UPI ID."]
    if "@" not in value:
        return ["A UPI ID looks like yourname@bank, for example kunal@okicici."]
    if not UPI_RE.match(value):
        return ["That UPI ID is not in a valid format."]
    return []


def upi_deep_link(amount_paise, order_no, vpa=MERCHANT_VPA, name=MERCHANT_NAME):
    """Build a BEP-compliant UPI intent URL.

    Any UPI app can parse this string, and it is what the checkout page
    encodes into the QR code shown to the customer.
    """
    from urllib.parse import quote
    amount = f"{int(amount_paise) // 100}.{int(amount_paise) % 100:02d}"
    return (
        f"upi://pay?pa={quote(vpa)}&pn={quote(name)}"
        f"&am={amount}&cu=INR&tn={quote('Order ' + order_no)}&tr={quote(order_no)}"
    )


# --------------------------------------------------------------------------
# The simulated gateway
# --------------------------------------------------------------------------

def _reference(prefix):
    return f"{prefix}_{int(time.time())}{secrets.token_hex(4)}"


def process_payment(method, amount_paise, details=None, now=None):
    """Validate and settle a payment attempt.

    Returns a result dict shaped like a gateway webhook payload:
      status     'success' | 'failed'
      reference  gateway transaction id, stored against the order
      errors     list of validation messages when the input was rejected
    """
    details = details or {}
    base = {"method": method, "amount_paise": int(amount_paise), "errors": []}

    if int(amount_paise) <= 0:
        return {**base, "status": "failed", "reference": "",
                "failure_note": "Order amount must be greater than zero.",
                "errors": ["Your cart is empty."]}

    if method == "upi":
        upi_id = (details.get("upi_id") or "").strip()
        errors = validate_upi_id(upi_id)
        if errors:
            return {**base, "status": "failed", "reference": "", "upi_id": upi_id,
                    "failure_note": "Validation failed.", "errors": errors}
        # Simulated issuer decision: a VPA starting with "fail" is declined so
        # the failure path can be demonstrated on request.
        if upi_id.lower().startswith("fail"):
            return {**base, "status": "failed", "reference": _reference("pay"),
                    "upi_id": upi_id,
                    "failure_note": "Payment declined by the payer's bank.",
                    "errors": ["Your bank declined the payment. Try another method."]}
        return {**base, "status": "success", "reference": _reference("pay"),
                "upi_id": upi_id, "failure_note": ""}

    if method == "card":
        number = digits_only(details.get("number"))
        errors = validate_card(number, details.get("holder"), details.get("expiry"),
                               details.get("cvv"), now=now)
        brand = card_brand(number)
        if errors:
            return {**base, "status": "failed", "reference": "", "card_last4": number[-4:],
                    "card_brand": brand, "failure_note": "Validation failed.",
                    "errors": errors}
        if number in DECLINE_CARDS:
            return {**base, "status": "failed", "reference": _reference("pay"),
                    "card_last4": number[-4:], "card_brand": brand,
                    "failure_note": "Card declined by issuer.",
                    "errors": ["Your card was declined by the issuing bank."]}
        return {**base, "status": "success", "reference": _reference("pay"),
                "card_last4": number[-4:], "card_brand": brand, "failure_note": ""}

    if method == "cod":
        if int(amount_paise) > 2_000_000:      # Rs 20,000 ceiling
            return {**base, "status": "failed", "reference": "",
                    "failure_note": "Cash on delivery limit exceeded.",
                    "errors": ["Cash on delivery is unavailable above Rs 20,000."]}
        return {**base, "status": "success", "reference": _reference("cod"),
                "failure_note": ""}

    return {**base, "status": "failed", "reference": "",
            "failure_note": f"Unsupported payment method: {method}",
            "errors": ["Please choose a payment method."]}
