"""Minimal demo-grade auth: fixed demo accounts + HMAC-signed tokens (standard library only)."""
import base64
import hashlib
import hmac
import json
import os
import secrets
import time

SECRET = (os.getenv("SECRET_KEY") or secrets.token_hex(32)).encode()  # set SECRET_KEY in production
TTL_SECONDS = 12 * 3600
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo123")

DEMO_USERS = {
    "alice": {"name": "Alice", "role": "owner"},
    "bob": {"name": "Bob", "role": "member"},
    "carol": {"name": "Carol", "role": "viewer"},
}


def authenticate(username: str, password: str) -> dict | None:
    user = DEMO_USERS.get(username.strip().lower())
    ok = hmac.compare_digest(password.encode(), DEMO_PASSWORD.encode())
    return {"username": username.strip().lower(), **user} if user and ok else None


def _sign(payload: str) -> str:
    return hmac.new(SECRET, payload.encode(), hashlib.sha256).hexdigest()


def make_token(username: str, role: str) -> str:
    body = {"u": username, "r": role, "exp": int(time.time()) + TTL_SECONDS}
    payload = base64.urlsafe_b64encode(json.dumps(body).encode()).decode()
    return f"{payload}.{_sign(payload)}"


def read_token(token: str) -> dict | None:
    try:
        payload, sig = token.rsplit(".", 1)
        if not hmac.compare_digest(sig, _sign(payload)):
            return None
        data = json.loads(base64.urlsafe_b64decode(payload.encode()))
        return data if data["exp"] > time.time() else None
    except Exception:
        return None