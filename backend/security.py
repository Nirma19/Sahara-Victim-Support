import hashlib
import hmac
import secrets

ITERATIONS = 200_000

def hash_password(password):
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    return f"pbkdf2_sha256${ITERATIONS}${salt.hex()}${digest.hex()}"

def verify_password(password, stored):
    try:
        _scheme, iterations, salt_hex, digest_hex = stored.split("$")
        digest = hashlib.pbkdf2_hmac(
            "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iterations))
        return hmac.compare_digest(digest.hex(), digest_hex)
    except (ValueError, AttributeError):
        return False

def new_token():
    return secrets.token_urlsafe(32)

def hash_token(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

import os
from cryptography.fernet import Fernet, InvalidToken

_fernet = None

def _get_fernet():
    global _fernet
    if _fernet is None:
        key = os.environ.get("MESSAGE_KEY", "")
        if not key:
            raise RuntimeError("MESSAGE_KEY is missing from .env")
        _fernet = Fernet(key.encode())
    return _fernet

def encrypt_text(text):
    return _get_fernet().encrypt(text.encode("utf-8")).decode("ascii")

def decrypt_text(token):
    try:
        return _get_fernet().decrypt(token.encode("ascii")).decode("utf-8")
    except InvalidToken:
        return "[message could not be decrypted]"
