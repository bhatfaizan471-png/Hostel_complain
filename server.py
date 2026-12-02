"""Local authentication server with Gmail SMTP OTP verification and SQLite storage."""

from __future__ import annotations

import hashlib
import hmac
import http.cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import smtplib
import sqlite3
import ssl
import time
from email.message import EmailMessage
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "auth.db"
ENV_PATH = BASE_DIR / ".env"

OTP_TTL_SECONDS = 10 * 60
OTP_MAX_ATTEMPTS = 5
SESSION_TTL_SECONDS = 7 * 24 * 60 * 60
PBKDF2_ITERATIONS = 200_000
SESSION_COOKIE_NAME = "hyper_session"

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
OTP_RE = re.compile(r"^\d{6}$")

SPA_ROUTES = {"/", "/login", "/signup", "/forgot-password"}
STATIC_FILES = {
    "/index.html": ("index.html", "text/html; charset=utf-8"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8"),
    "/script.js": ("script.js", "application/javascript; charset=utf-8"),
}


def load_env(path: Path, override: bool = False) -> dict[str, str]:
    """Load key=value pairs from a .env file into a dictionary and os.environ."""
    values: dict[str, str] = {}
    if not path.exists():
        return values

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if (
            len(value) >= 2
            and ((value[0] == '"' and value[-1] == '"') or (value[0] == "'" and value[-1] == "'"))
        ):
            value = value[1:-1]
        values[key] = value
        if override:
            os.environ[key] = value
        else:
            os.environ.setdefault(key, value)
    return values


ENV = load_env(ENV_PATH)


def get_db() -> sqlite3.Connection:
    """Open a SQLite connection configured for concurrent request handling."""
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Initialize SQLite tables for users, OTP codes, and sessions."""
    with get_db() as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL DEFAULT '',
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS otp_codes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL,
                purpose TEXT NOT NULL,
                otp_hash TEXT NOT NULL,
                verified INTEGER NOT NULL DEFAULT 0,
                verification_token TEXT,
                attempts INTEGER NOT NULL DEFAULT 0,
                expires_at INTEGER NOT NULL,
                created_at INTEGER NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                expires_at INTEGER NOT NULL,
                created_at INTEGER NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )
            """
        )
        conn.commit()


def hash_password(password: str) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS
    )
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash."""
    try:
        algorithm, iter_str, salt_hex, hash_hex = stored_hash.split("$", 3)
        if algorithm != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(hash_hex)
    except (ValueError, TypeError):
        return False

    candidate = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt, iterations
    )
    return hmac.compare_digest(candidate, expected)


def hash_otp(email: str, purpose: str, otp: str, salt: str) -> str:
    """Compute a salted SHA-256 hash for an OTP code."""
    payload = f"{salt}:{email}:{purpose}:{otp}".encode("utf-8")
    return f"{salt}${hashlib.sha256(payload).hexdigest()}"


def verify_otp_hash(email: str, purpose: str, otp: str, stored_hash: str) -> bool:
    """Verify a submitted OTP against its stored salted hash."""
    if "$" not in stored_hash:
        return False
    salt, _ = stored_hash.split("$", 1)
    candidate = hash_otp(email, purpose, otp, salt)
    return hmac.compare_digest(candidate, stored_hash)


def normalize_email(raw_email: str) -> str:
    """Trim and lowercase an email address."""
    return raw_email.strip().lower()


def send_otp_email(recipient: str, otp: str, purpose: str) -> None:
    """Send a 6-digit OTP email via Gmail SMTP using credentials from .env."""
    load_env(ENV_PATH, override=True)
    smtp_user = os.environ.get("SMTP_USER", "").strip()
    smtp_pass = os.environ.get("SMTP_PASS", "").strip()
    if not smtp_user or not smtp_pass:
        raise RuntimeError(
            "SMTP_USER and SMTP_PASS must be configured in the .env file."
        )

    # Gmail App Passwords are 16 characters; strip spaces if copied in 4-char blocks.
    clean_pass = smtp_pass.replace(" ", "") if len(smtp_pass.replace(" ", "")) == 16 else smtp_pass

    action_label = (
        "Complete Your Account Registration"
        if purpose == "signup"
        else "Reset Your Password"
    )
    subject = (
        f"Your Verification OTP: {otp} — Account Sign Up"
        if purpose == "signup"
        else f"Your Password Reset OTP: {otp}"
    )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"Hyper-S Auth <{smtp_user}>"
    msg["To"] = recipient
    msg.set_content(
        f"{action_label}\n\n"
        f"Your 6-digit OTP code is: {otp}\n\n"
        f"This code expires in 10 minutes. If you did not request this, you can safely ignore this email.\n"
    )
    msg.add_alternative(
        f"""\
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:24px;background:#f4f4f5;font-family:Arial,sans-serif;color:#111827;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #e4e4e7;">
      <h2 style="margin:0 0 10px;color:#e7000f;font-size:20px;">{action_label}</h2>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#3f3f46;">
        Use the 6-digit verification code below to continue. It is valid for 10 minutes.
      </p>
      <div style="text-align:center;margin:20px 0;padding:16px;background:#fef2f2;border:1px dashed #e7000f;border-radius:12px;">
        <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#0b0b0e;">{otp}</span>
      </div>
      <p style="margin:0;font-size:12px;color:#71717a;">
        If you did not request this verification code, please ignore this email.
      </p>
    </div>
  </body>
</html>
""",
        subtype="html",
    )

    smtp_host = os.environ.get("SMTP_HOST", "smtp.gmail.com").strip() or "smtp.gmail.com"
    smtp_port = int(os.environ.get("SMTP_PORT", "465"))
    context = ssl.create_default_context()

    def authenticate(smtp_conn: smtplib.SMTP) -> None:
        smtp_conn.ehlo()
        if "PLAIN" in smtp_conn.esmtp_features.get("auth", "").upper():
            smtp_conn.user = smtp_user
            smtp_conn.password = clean_pass
            code, resp = smtp_conn.auth("PLAIN", smtp_conn.auth_plain)
            if code != 235:
                raise smtplib.SMTPAuthenticationError(code, resp)
        else:
            smtp_conn.login(smtp_user, clean_pass)

    try:
        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_host, smtp_port, context=context, timeout=15) as server:
                authenticate(server)
                server.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
                server.ehlo()
                server.starttls(context=context)
                authenticate(server)
                server.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        raise RuntimeError(
            "Gmail SMTP authentication failed (535). Please verify SMTP_USER and your 16-character Gmail App Password in .env."
        ) from exc
    except smtplib.SMTPServerDisconnected as exc:
        raise RuntimeError(
            "Gmail SMTP disconnected during authentication. Please verify SMTP_USER and your 16-character Gmail App Password in .env."
        ) from exc


def issue_otp(email: str, purpose: str) -> str:
    """Generate and persist a fresh 6-digit OTP for email and purpose."""
    otp = f"{secrets.randbelow(900_000) + 100_000}"
    salt = secrets.token_hex(8)
    otp_digest = hash_otp(email, purpose, otp, salt)
    now = int(time.time())
    expires_at = now + OTP_TTL_SECONDS

    with get_db() as conn:
        conn.execute(
            "DELETE FROM otp_codes WHERE email = ? AND purpose = ?",
            (email, purpose),
        )
        conn.execute(
            """
            INSERT INTO otp_codes (email, purpose, otp_hash, verified, verification_token, attempts, expires_at, created_at)
            VALUES (?, ?, ?, 0, NULL, 0, ?, ?)
            """,
            (email, purpose, otp_digest, expires_at, now),
        )
        conn.commit()
    return otp


def verify_otp_code(email: str, purpose: str, otp: str) -> tuple[bool, int, str, str | None]:
    """Validate an OTP code and issue a verification token upon match."""
    now = int(time.time())
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT * FROM otp_codes
            WHERE email = ? AND purpose = ?
            ORDER BY id DESC LIMIT 1
            """,
            (email, purpose),
        ).fetchone()

        if not row:
            return False, 400, "No OTP found for this email. Please request a new OTP.", None

        if row["expires_at"] < now:
            conn.execute("DELETE FROM otp_codes WHERE id = ?", (row["id"],))
            conn.commit()
            return False, 400, "OTP has expired. Please request a new OTP.", None

        if row["attempts"] >= OTP_MAX_ATTEMPTS:
            conn.execute("DELETE FROM otp_codes WHERE id = ?", (row["id"],))
            conn.commit()
            return (
                False,
                429,
                "Too many wrong OTP attempts. Please request a new OTP.",
                None,
            )

        if not verify_otp_hash(email, purpose, otp, row["otp_hash"]):
            new_attempts = row["attempts"] + 1
            remaining = max(0, OTP_MAX_ATTEMPTS - new_attempts)
            conn.execute(
                "UPDATE otp_codes SET attempts = ? WHERE id = ?",
                (new_attempts, row["id"]),
            )
            conn.commit()
            if remaining == 0:
                return (
                    False,
                    400,
                    "Wrong OTP. Maximum attempts reached; please request a new OTP.",
                    None,
                )
            return (
                False,
                400,
                f"Wrong OTP. Please try again ({remaining} attempt{'s' if remaining != 1 else ''} left).",
                None,
            )

        token = secrets.token_urlsafe(32)
        conn.execute(
            "UPDATE otp_codes SET verified = 1, verification_token = ? WHERE id = ?",
            (token, row["id"]),
        )
        conn.commit()
        return True, 200, "OTP matched!", token


def consume_verified_token(email: str, purpose: str, token: str) -> tuple[bool, str]:
    """Validate and consume a verified OTP token before password creation/reset."""
    if not token:
        return False, "OTP verification is required before setting a password."

    now = int(time.time())
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT * FROM otp_codes
            WHERE email = ? AND purpose = ? AND verified = 1
            ORDER BY id DESC LIMIT 1
            """,
            (email, purpose),
        ).fetchone()

        if not row or not row["verification_token"]:
            return False, "OTP is not verified. Please verify your OTP first."

        if row["expires_at"] < now:
            conn.execute("DELETE FROM otp_codes WHERE id = ?", (row["id"],))
            conn.commit()
            return False, "Verification session expired. Please request a new OTP."

        if not hmac.compare_digest(row["verification_token"], token):
            return False, "Invalid verification token. Please verify OTP again."

        conn.execute("DELETE FROM otp_codes WHERE id = ?", (row["id"],))
        conn.commit()
        return True, ""


class AuthRequestHandler(BaseHTTPRequestHandler):
    """HTTP handler serving static frontend assets, SPA routes, and auth APIs."""

    server_version = "HyperAuth/1.0"

    def log_message(self, format: str, *args: object) -> None:
        timestamp = time.strftime("%Y-%m-%d %H:%M:%S")
        print(f"[{timestamp}] {self.address_string()} - {format % args}")

    def send_json(
        self,
        status: int,
        payload: dict[str, object],
        headers: dict[str, str] | None = None,
    ) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if headers:
            for k, v in headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, rel_path: str, content_type: str | None = None) -> None:
        file_path = (BASE_DIR / rel_path).resolve()
        if not file_path.is_file() or file_path.parent != BASE_DIR:
            self.send_error(404, "Not Found")
            return

        data = file_path.read_bytes()
        mime = content_type or mimetypes.guess_type(str(file_path))[0] or "application/octet-stream"
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def read_json_body(self) -> dict[str, object] | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if length <= 0 or length > 65_536:
            return {}
        raw = self.rfile.read(length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        return parsed if isinstance(parsed, dict) else None

    def get_session_token(self) -> str | None:
        raw_cookie = self.headers.get("Cookie", "")
        if not raw_cookie:
            return None
        jar = http.cookies.SimpleCookie()
        try:
            jar.load(raw_cookie)
        except http.cookies.CookieError:
            return None
        morsel = jar.get(SESSION_COOKIE_NAME)
        return morsel.value if morsel else None

    def get_current_user(self) -> dict[str, object] | None:
        token = self.get_session_token()
        if not token:
            return None
        now = int(time.time())
        with get_db() as conn:
            row = conn.execute(
                """
                SELECT u.id, u.name, u.email
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token = ? AND s.expires_at > ?
                """,
                (token, now),
            ).fetchone()
            if not row:
                return None
            return {"id": row["id"], "name": row["name"], "email": row["email"]}

    def do_GET(self) -> None:
        path = urlparse(self.path).path

        if path == "/api/me":
            user = self.get_current_user()
            self.send_json(
                200,
                {
                    "ok": True,
                    "authenticated": user is not None,
                    "user": user,
                },
            )
            return

        if path in SPA_ROUTES:
            self.send_file("index.html", "text/html; charset=utf-8")
            return

        if path in STATIC_FILES:
            rel_path, mime = STATIC_FILES[path]
            self.send_file(rel_path, mime)
            return

        self.send_error(404, "Not Found")

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        body = self.read_json_body()
        if body is None:
            self.send_json(400, {"ok": False, "message": "Invalid JSON request body."})
            return

        handlers = {
            "/api/signup/send-otp": self.handle_signup_send_otp,
            "/api/signup/verify-otp": self.handle_signup_verify_otp,
            "/api/signup/complete": self.handle_signup_complete,
            "/api/login": self.handle_login,
            "/api/forgot-password/send-otp": self.handle_forgot_send_otp,
            "/api/forgot-password/verify-otp": self.handle_forgot_verify_otp,
            "/api/forgot-password/reset": self.handle_forgot_reset,
            "/api/logout": self.handle_logout,
        }
        handler = handlers.get(path)
        if not handler:
            self.send_json(404, {"ok": False, "message": "API endpoint not found."})
            return
        handler(body)

    def handle_signup_send_otp(self, body: dict[str, object]) -> None:
        email = normalize_email(str(body.get("email", "")))
        if not EMAIL_RE.match(email):
            self.send_json(400, {"ok": False, "message": "Please enter a valid email address."})
            return

        with get_db() as conn:
            existing = conn.execute(
                "SELECT id FROM users WHERE email = ?", (email,)
            ).fetchone()
        if existing:
            self.send_json(
                409,
                {
                    "ok": False,
                    "message": "An account with this email already exists. Please login instead.",
                },
            )
            return

        otp = issue_otp(email, "signup")
        try:
            send_otp_email(email, otp, "signup")
        except Exception as exc:
            self.send_json(
                500,
                {
                    "ok": False,
                    "message": f"Failed to send OTP email: {exc}",
                },
            )
            return

        self.send_json(
            200,
            {
                "ok": True,
                "message": f"OTP sent to {email}. Check your inbox and enter the 6-digit code.",
                "email": email,
            },
        )

    def handle_signup_verify_otp(self, body: dict[str, object]) -> None:
        email = normalize_email(str(body.get("email", "")))
        otp = str(body.get("otp", "")).strip()

        if not EMAIL_RE.match(email):
            self.send_json(400, {"ok": False, "message": "Please enter a valid email address."})
            return
        if not OTP_RE.match(otp):
            self.send_json(400, {"ok": False, "message": "Please enter the 6-digit numeric OTP."})
            return

        matched, status, msg, token = verify_otp_code(email, "signup", otp)
        if not matched:
            self.send_json(status, {"ok": False, "message": msg})
            return

        self.send_json(
            200,
            {
                "ok": True,
                "message": "OTP matched! Please create and confirm your password.",
                "verificationToken": token,
            },
        )

    def handle_signup_complete(self, body: dict[str, object]) -> None:
        email = normalize_email(str(body.get("email", "")))
        name = str(body.get("name", "")).strip()
        password = str(body.get("password", ""))
        confirm_password = str(body.get("confirmPassword", ""))
        token = str(body.get("verificationToken", "")).strip()

        if not EMAIL_RE.match(email):
            self.send_json(400, {"ok": False, "message": "Invalid email address."})
            return
        if len(password) < 6:
            self.send_json(
                400,
                {"ok": False, "message": "Password must be at least 6 characters long."},
            )
            return
        if password != confirm_password:
            self.send_json(
                400,
                {"ok": False, "message": "New password and confirm password do not match."},
            )
            return

        with get_db() as conn:
            existing = conn.execute(
                "SELECT id FROM users WHERE email = ?", (email,)
            ).fetchone()
        if existing:
            self.send_json(
                409,
                {
                    "ok": False,
                    "message": "Account already exists for this email. Please login.",
                },
            )
            return

        ok, err_msg = consume_verified_token(email, "signup", token)
        if not ok:
            self.send_json(400, {"ok": False, "message": err_msg})
            return

        display_name = name or email.split("@", 1)[0]
        now = int(time.time())
        pw_hash = hash_password(password)

        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO users (name, email, password_hash, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (display_name, email, pw_hash, now, now),
            )
            conn.commit()

        self.send_json(
            201,
            {
                "ok": True,
                "message": "Account created successfully! Redirecting to login page...",
                "email": email,
            },
        )

    def handle_login(self, body: dict[str, object]) -> None:
        email = normalize_email(str(body.get("email", "")))
        password = str(body.get("password", ""))

        if not EMAIL_RE.match(email):
            self.send_json(400, {"ok": False, "message": "Please enter a valid email address."})
            return
        if not password:
            self.send_json(400, {"ok": False, "message": "Please enter your password."})
            return

        with get_db() as conn:
            user = conn.execute(
                "SELECT id, name, email, password_hash FROM users WHERE email = ?",
                (email,),
            ).fetchone()

        if not user:
            self.send_json(
                404,
                {
                    "ok": False,
                    "message": "No account found for this email. Please sign up first.",
                },
            )
            return

        if not verify_password(password, user["password_hash"]):
            self.send_json(
                401,
                {
                    "ok": False,
                    "message": "Incorrect password. Please try again or reset your password.",
                },
            )
            return

        session_token = secrets.token_urlsafe(32)
        now = int(time.time())
        expires_at = now + SESSION_TTL_SECONDS
        with get_db() as conn:
            conn.execute(
                "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (session_token, user["id"], expires_at, now),
            )
            conn.commit()

        cookie = (
            f"{SESSION_COOKIE_NAME}={session_token}; HttpOnly; Path=/; "
            f"Max-Age={SESSION_TTL_SECONDS}; SameSite=Lax"
        )
        display_name = user["name"] or user["email"]
        self.send_json(
            200,
            {
                "ok": True,
                "message": f"Login successful! Welcome back, {display_name}.",
                "user": {
                    "id": user["id"],
                    "name": user["name"],
                    "email": user["email"],
                },
            },
            headers={"Set-Cookie": cookie},
        )

    def handle_forgot_send_otp(self, body: dict[str, object]) -> None:
        email = normalize_email(str(body.get("email", "")))
        if not EMAIL_RE.match(email):
            self.send_json(400, {"ok": False, "message": "Please enter a valid email address."})
            return

        with get_db() as conn:
            user = conn.execute(
                "SELECT id FROM users WHERE email = ?", (email,)
            ).fetchone()
        if not user:
            self.send_json(
                404,
                {
                    "ok": False,
                    "message": "No account found with this email address.",
                },
            )
            return

        otp = issue_otp(email, "reset")
        try:
            send_otp_email(email, otp, "reset")
        except Exception as exc:
            self.send_json(
                500,
                {
                    "ok": False,
                    "message": f"Failed to send reset OTP email: {exc}",
                },
            )
            return

        self.send_json(
            200,
            {
                "ok": True,
                "message": f"Password reset OTP sent to {email}. Check your inbox.",
                "email": email,
            },
        )

    def handle_forgot_verify_otp(self, body: dict[str, object]) -> None:
        email = normalize_email(str(body.get("email", "")))
        otp = str(body.get("otp", "")).strip()

        if not EMAIL_RE.match(email):
            self.send_json(400, {"ok": False, "message": "Please enter a valid email address."})
            return
        if not OTP_RE.match(otp):
            self.send_json(400, {"ok": False, "message": "Please enter the 6-digit numeric OTP."})
            return

        matched, status, msg, token = verify_otp_code(email, "reset", otp)
        if not matched:
            self.send_json(status, {"ok": False, "message": msg})
            return

        self.send_json(
            200,
            {
                "ok": True,
                "message": "OTP matched! Enter your new password below.",
                "verificationToken": token,
            },
        )

    def handle_forgot_reset(self, body: dict[str, object]) -> None:
        email = normalize_email(str(body.get("email", "")))
        password = str(body.get("password", ""))
        confirm_password = str(body.get("confirmPassword", ""))
        token = str(body.get("verificationToken", "")).strip()

        if not EMAIL_RE.match(email):
            self.send_json(400, {"ok": False, "message": "Invalid email address."})
            return
        if len(password) < 6:
            self.send_json(
                400,
                {"ok": False, "message": "Password must be at least 6 characters long."},
            )
            return
        if password != confirm_password:
            self.send_json(
                400,
                {"ok": False, "message": "New password and confirm password do not match."},
            )
            return

        ok, err_msg = consume_verified_token(email, "reset", token)
        if not ok:
            self.send_json(400, {"ok": False, "message": err_msg})
            return

        now = int(time.time())
        pw_hash = hash_password(password)
        with get_db() as conn:
            cursor = conn.execute(
                "UPDATE users SET password_hash = ?, updated_at = ? WHERE email = ?",
                (pw_hash, now, email),
            )
            if cursor.rowcount == 0:
                self.send_json(404, {"ok": False, "message": "Account not found."})
                return
            conn.commit()

        self.send_json(
            200,
            {
                "ok": True,
                "message": "Password updated successfully! Redirecting to login page...",
                "email": email,
            },
        )

    def handle_logout(self, _body: dict[str, object]) -> None:
        token = self.get_session_token()
        if token:
            with get_db() as conn:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                conn.commit()

        expired_cookie = f"{SESSION_COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax"
        self.send_json(
            200,
            {"ok": True, "message": "Logged out successfully."},
            headers={"Set-Cookie": expired_cookie},
        )


def run_server() -> None:
    """Initialize database and start the HTTP server."""
    init_db()
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), AuthRequestHandler)
    print(f"Hyper-S Auth server running at http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.server_close()


if __name__ == "__main__":
    run_server()
