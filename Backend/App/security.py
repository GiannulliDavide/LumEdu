import hashlib
import hmac
import secrets
import string


def crea_hash_password(password: str) -> str:
    # Aggiunge un "sale" casuale unico per ogni utente, così due password uguali
    # producono impronte diverse nel database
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