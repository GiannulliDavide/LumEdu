import base64
import hashlib
import hmac
import json
import os
import secrets
import string
import time

DEFAULT_SECRET_KEY = "lumedu-dev-secret-solo-locale-cambiami"
APP_ENV = os.getenv("ENVIRONMENT", "development").strip().lower()
SECRET_KEY = os.getenv("SECRET_KEY", "").strip() or DEFAULT_SECRET_KEY

if APP_ENV in {"production", "prod"} and (
    SECRET_KEY == DEFAULT_SECRET_KEY or len(SECRET_KEY) < 32
):
    raise RuntimeError(
        "In produzione devi impostare la variabile d'ambiente SECRET_KEY "
        "con una chiave casuale di almeno 32 caratteri."
    )


def crea_hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    )
    return f"{salt}${digest.hex()}"


def verifica_password(password: str, password_hash: str) -> bool:
    try:
        salt, hash_salvato = password_hash.split("$", 1)
    except ValueError:
        return False

    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000,
    )
    return hmac.compare_digest(digest.hex(), hash_salvato)


def genera_codice_token(lunghezza: int = 10) -> str:
    if lunghezza < 8:
        raise ValueError("Il token famiglia deve avere almeno 8 caratteri.")
    alfabeto = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alfabeto) for _ in range(lunghezza))


def _b64url_encode(dati: bytes) -> str:
    return base64.urlsafe_b64encode(dati).rstrip(b"=").decode("ascii")


def _b64url_decode(testo: str) -> bytes:
    padding = "=" * (-len(testo) % 4)
    return base64.urlsafe_b64decode(testo + padding)


def crea_token_jwt(dati_payload: dict, durata_minuti: int = 60) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        **dati_payload,
        "exp": int(time.time()) + (durata_minuti * 60),
    }

    header_b64 = _b64url_encode(
        json.dumps(header, separators=(",", ":")).encode("utf-8")
    )
    payload_b64 = _b64url_encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    )

    messaggio = f"{header_b64}.{payload_b64}".encode("ascii")
    firma = hmac.new(SECRET_KEY.encode("utf-8"), messaggio, hashlib.sha256).digest()
    return f"{header_b64}.{payload_b64}.{_b64url_encode(firma)}"


def verifica_token_jwt(token: str) -> dict | None:
    parti = token.split(".")
    if len(parti) != 3:
        return None

    header_b64, payload_b64, firma_ricevuta = parti

    try:
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        if not isinstance(header, dict) or header.get("alg") != "HS256":
            return None

        messaggio = f"{header_b64}.{payload_b64}".encode("ascii")
        firma_attesa = _b64url_encode(
            hmac.new(SECRET_KEY.encode("utf-8"), messaggio, hashlib.sha256).digest()
        )
        if not hmac.compare_digest(firma_attesa, firma_ricevuta):
            return None

        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if not isinstance(payload, dict):
            return None

        exp = payload.get("exp")
        if not isinstance(exp, int) or isinstance(exp, bool) or time.time() >= exp:
            return None

        return payload
    except (ValueError, TypeError, json.JSONDecodeError, UnicodeDecodeError):
        return None