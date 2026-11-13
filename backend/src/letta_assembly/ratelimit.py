import math
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass

_EVICT_THRESHOLD = 10_000


@dataclass(slots=True)
class _Window:
    count: int
    resets_at: float


class RateLimiter:
    """Фиксированное окно в памяти процесса: сервис работает одним процессом."""

    def __init__(
        self, limit: int, window_s: float, clock: Callable[[], float] = time.monotonic
    ) -> None:
        self.limit = limit
        self.window_s = window_s
        self._clock = clock
        self._windows: dict[str, _Window] = {}
        self._lock = threading.Lock()

    def hit(self, key: str) -> int:
        """Учитывает запрос. 0 — можно, иначе через сколько секунд повторить."""
        now = self._clock()
        with self._lock:
            if len(self._windows) > _EVICT_THRESHOLD:
                self._windows = {k: w for k, w in self._windows.items() if w.resets_at > now}
            window = self._windows.get(key)
            if window is None or window.resets_at <= now:
                self._windows[key] = _Window(count=1, resets_at=now + self.window_s)
                return 0
            window.count += 1
            if window.count <= self.limit:
                return 0
            return max(1, math.ceil(window.resets_at - now))
