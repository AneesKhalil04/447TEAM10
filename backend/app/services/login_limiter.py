"""Slows down password guessing by locking a username and address after repeated failures.

Kept in memory: enough for one server process, and a restart clears every lockout.
"""

import time
from collections import deque
from threading import Lock


class LoginLimiter:
    def __init__(self) -> None:
        self._failures: dict[tuple[str, str], deque[float]] = {}
        self._lock = Lock()

    def _recent(self, key: tuple[str, str], window: float, now: float) -> deque[float]:
        attempts = self._failures.get(key, deque())
        while attempts and now - attempts[0] >= window:
            attempts.popleft()
        return attempts

    def retry_after(self, username: str, address: str, max_failures: int, window: float) -> int:
        """Seconds until this pair may try again, or 0 if it is not locked out."""
        now = time.monotonic()
        with self._lock:
            attempts = self._recent((username, address), window, now)
            if len(attempts) < max_failures:
                return 0
            return max(1, int(attempts[0] + window - now) + 1)

    def record_failure(self, username: str, address: str, window: float) -> None:
        now = time.monotonic()
        with self._lock:
            key = (username, address)
            attempts = self._recent(key, window, now)
            attempts.append(now)
            self._failures[key] = attempts

    def clear(self, username: str, address: str) -> None:
        with self._lock:
            self._failures.pop((username, address), None)

    def reset(self) -> None:
        with self._lock:
            self._failures.clear()


login_limiter = LoginLimiter()
