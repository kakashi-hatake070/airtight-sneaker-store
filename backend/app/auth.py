"""
Authentication helpers: password hashing and JSON Web Tokens.

Both are implemented on Python's standard library on purpose:
  * `hashlib.pbkdf2_hmac` is a real, salted, key-stretching password hash --
    the same family of algorithm Django uses by default. Storing a plain
    SHA-256 of a password would be insecure because GPUs can compute billions
    of raw SHA-256 hashes per second; PBKDF2 with 120,000 iterations makes
    each guess deliberately expensive.
  * The JWT is signed with HMAC-SHA256 and compared using
    `hmac.compare_digest`, which runs in constant time and so does not leak
    the signature through timing differences.

Keeping these dependency-free means the project runs after installing only
FastAPI and uvicorn.
"""

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time

# In a real deployment this must come from the environment and never be
# committed. The fallback exists so the project runs out of the box.
SECRET_KEY = os.environ.get("AIRTIGHT_SECRET", "dev-secret-change-me-in-production")
TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7          # tokens last one week
PBKDF2_ITERATIONS = 120_000

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$")


# --------------------------------------------------------------------------
# Passwords
# --------------------------------------------------------------------------

def hash_password(password, salt=None, iterations=PBKDF2_ITERATIONS):
    """Return a self-describing hash string.

    Format: pbkdf2_sha256$<iterations>$<salt_hex>$<hash_hex>
    Embedding the algorithm and iteration count means the cost can be raised
    later without invalidating existing passwords.
    """
    if not isinstance(password, str) or password == "":
        raise ValueError("Password must be a non-empty string.")
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations
    )
    return f"pbkdf2_sha256${iterations}${salt}${digest.hex()}"


def verify_password(password, stored):
    """Constant-time check of a password against a stored hash."""
    try:
        algorithm, iterations, salt, digest_hex = stored.split("$")
    except (ValueError, AttributeError):
        return False
    if algorithm != "pbkdf2_sha256":
        return False
    candidate = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), int(iterations)
    )
    return hmac.compare_digest(candidate.hex(), digest_hex)


def validate_signup(name, email, password):
    """Return a list of human-readable problems; empty list means valid."""
    errors = []
    if not name or len(name.strip()) < 2:
        errors.append("Please enter your full name.")
    if not email or not EMAIL_RE.match(email.strip()):
        errors.append("Please enter a valid email address.")
    if not password or len(password) < 8:
        errors.append("Password must be at least 8 characters long.")
    elif password.isdigit() or password.isalpha():
        errors.append("Password must mix letters and numbers.")
    return errors


# --------------------------------------------------------------------------
# JSON Web Tokens
# --------------------------------------------------------------------------

def _b64url_encode(raw):
    """Base64url without '=' padding, as the JWT spec requires."""
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(text):
    padding = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + padding)


def _sign(signing_input):
    return hmac.new(
        SECRET_KEY.encode("utf-8"), signing_input.encode("ascii"), hashlib.sha256
    ).digest()


def create_token(user_id, email, ttl=TOKEN_TTL_SECONDS, now=None):
    """Build a signed HS256 JWT carrying the user id and email."""
    now = int(now if now is not None else time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {"sub": str(user_id), "email": email, "iat": now, "exp": now + ttl}
    segments = [
        _b64url_encode(json.dumps(header, separators=(",", ":")).encode()),
        _b64url_encode(json.dumps(payload, separators=(",", ":")).encode()),
    ]
    signing_input = ".".join(segments)
    segments.append(_b64url_encode(_sign(signing_input)))
    return ".".join(segments)


class TokenError(Exception):
    """Raised when a token is malformed, tampered with, or expired."""


def decode_token(token, now=None):
    """Verify the signature and expiry, then return the payload dict."""
    if not token or not isinstance(token, str):
        raise TokenError("Missing token.")
    parts = token.split(".")
    if len(parts) != 3:
        raise TokenError("Malformed token.")
    header_b64, payload_b64, signature_b64 = parts
    expected = _sign(f"{header_b64}.{payload_b64}")
    try:
        provided = _b64url_decode(signature_b64)
    except Exception as exc:
        raise TokenError("Malformed token signature.") from exc
    # compare_digest avoids leaking how much of the signature matched.
    if not hmac.compare_digest(expected, provided):
        raise TokenError("Token signature does not match.")
    try:
        payload = json.loads(_b64url_decode(payload_b64))
    except Exception as exc:
        raise TokenError("Malformed token payload.") from exc
    now = int(now if now is not None else time.time())
    if now >= int(payload.get("exp", 0)):
        raise TokenError("Session expired, please sign in again.")
    return payload
