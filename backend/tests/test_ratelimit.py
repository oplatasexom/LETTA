from letta_assembly.ratelimit import RateLimiter


class FakeClock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def test_blocks_after_limit_until_window_ends() -> None:
    clock = FakeClock()
    limiter = RateLimiter(limit=2, window_s=60, clock=clock)
    assert limiter.hit("1.1.1.1") == 0
    assert limiter.hit("1.1.1.1") == 0
    clock.now += 15
    assert limiter.hit("1.1.1.1") == 45
    assert limiter.hit("2.2.2.2") == 0
    clock.now += 45
    assert limiter.hit("1.1.1.1") == 0


def test_retry_after_is_at_least_one_second() -> None:
    clock = FakeClock()
    limiter = RateLimiter(limit=1, window_s=1, clock=clock)
    limiter.hit("ip")
    clock.now += 0.999
    assert limiter.hit("ip") == 1
