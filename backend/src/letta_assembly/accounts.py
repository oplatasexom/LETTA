"""Учетные записи админки. Создаются из CLI, в самой админке не редактируются"""

import hashlib
from dataclasses import dataclass
from functools import cache

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from letta_assembly.models import AdminUser

MIN_PASSWORD_LENGTH = 10

_hasher = PasswordHasher()


@dataclass(frozen=True, slots=True)
class SessionUser:
    id: int
    username: str
    stamp: str


def session_stamp(password_hash: str) -> str:
    """Меняется вместе с паролем — старые сессии после смены пароля недействительны."""
    return hashlib.sha256(password_hash.encode()).hexdigest()[:16]


def set_password(session: Session, username: str, password: str) -> bool:
    """Создаёт пользователя или меняет ему пароль. True — пользователь новый."""
    username = username.strip()
    if not username:
        raise ValueError("Имя пользователя не может быть пустым.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"Пароль короче {MIN_PASSWORD_LENGTH} символов.")
    user = session.scalar(select(AdminUser).where(AdminUser.username == username))
    created = user is None
    if user is None:
        user = AdminUser(username=username, password_hash="")
        session.add(user)
    user.password_hash = _hasher.hash(password)
    session.commit()
    return created


def verify_login(session: Session, username: str, password: str) -> SessionUser | None:
    user = session.scalar(select(AdminUser).where(AdminUser.username == username.strip()))
    if user is None:
        # Хэшируем и для несуществующего имени, чтобы время ответа его не выдавало
        _verify(_dummy_hash(), password)
        return None
    if not _verify(user.password_hash, password):
        return None
    if _hasher.check_needs_rehash(user.password_hash):
        user.password_hash = _hasher.hash(password)
        session.commit()
    return SessionUser(id=user.id, username=user.username, stamp=session_stamp(user.password_hash))


def session_is_valid(session: Session, user_id: int, stamp: str) -> bool:
    user = session.get(AdminUser, user_id)
    return user is not None and session_stamp(user.password_hash) == stamp


def _verify(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerificationError, InvalidHashError:
        return False


@cache
def _dummy_hash() -> str:
    return _hasher.hash("letta-assembly-dummy-password")
