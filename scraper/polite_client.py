from __future__ import annotations

import hashlib
import json
import os
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from urllib import error, request, robotparser
from urllib.parse import urlparse

DEFAULT_USER_AGENT = "CPNSMatcherBot/0.1 (public-data-check; +https://github.com/cpns-matcher/cpns-matcher)"


class ScraperDisabledError(RuntimeError):
    """Raised when the kill switch disables live scraping."""


class RobotsDisallowedError(PermissionError):
    """Raised when robots.txt forbids fetching a target URL."""


@dataclass
class FetchResult:
    url: str
    status: int
    body: str
    fetched_at: str
    from_cache: bool


class PoliteHttpClient:
    """Rate-limited, robots.txt-compliant HTTP client with disk cache and backoff."""

    def __init__(
        self,
        cache_dir: Path,
        user_agent: str = DEFAULT_USER_AGENT,
        min_interval_sec: float = 1.0,
        max_retries: int = 3,
        timeout_sec: float = 12.0,
    ) -> None:
        self.cache_dir = cache_dir
        self.cache_dir.mkdir(parents=True, exist_ok=True)
        self.user_agent = user_agent
        self.min_interval_sec = max(1.0, min_interval_sec)
        self.max_retries = max_retries
        self.timeout_sec = timeout_sec
        self._last_request_at = 0.0
        self._robots_cache: dict[str, robotparser.RobotFileParser] = {}

    @staticmethod
    def ensure_enabled() -> None:
        flag = os.environ.get("SCRAPER_ENABLED", "true").strip().lower()
        if flag in {"0", "false", "no", "off"}:
            raise ScraperDisabledError("Scraper dinonaktifkan melalui SCRAPER_ENABLED=false.")

    def _wait_rate_limit(self) -> None:
        elapsed = time.monotonic() - self._last_request_at
        if elapsed < self.min_interval_sec:
            time.sleep(self.min_interval_sec - elapsed)
        self._last_request_at = time.monotonic()

    def get_robot_parser(self, base_url: str, raw_robots: str | None = None) -> robotparser.RobotFileParser:
        parsed = urlparse(base_url)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if origin in self._robots_cache and raw_robots is None:
            return self._robots_cache[origin]

        rp = robotparser.RobotFileParser()
        robots_url = f"{origin}/robots.txt"
        rp.set_url(robots_url)

        if raw_robots is not None:
            rp.parse(raw_robots.splitlines())
        else:
            self.ensure_enabled()
            self._wait_rate_limit()
            req = request.Request(robots_url, headers={"User-Agent": self.user_agent})
            with request.urlopen(req, timeout=self.timeout_sec) as resp:
                text = resp.read().decode("utf-8", errors="replace")
            rp.parse(text.splitlines())

        self._robots_cache[origin] = rp
        return rp

    def is_allowed(self, url: str, raw_robots: str | None = None) -> bool:
        rp = self.get_robot_parser(url, raw_robots=raw_robots)
        return rp.can_fetch(self.user_agent, url)

    def _cache_path(self, url: str) -> Path:
        digest = hashlib.sha256(url.encode("utf-8")).hexdigest()[:24]
        return self.cache_dir / f"{digest}.json"

    def fetch_text(self, url: str, cache_ttl_sec: int = 3600) -> FetchResult:
        self.ensure_enabled()
        if not self.is_allowed(url):
            raise RobotsDisallowedError(f"robots.txt melarang akses ke {url}")

        cache_file = self._cache_path(url)
        if cache_file.exists():
            cached = json.loads(cache_file.read_text(encoding="utf-8"))
            age = time.time() - cached.get("cached_epoch", 0)
            if age <= cache_ttl_sec:
                return FetchResult(
                    url=url,
                    status=int(cached["status"]),
                    body=str(cached["body"]),
                    fetched_at=str(cached["fetched_at"]),
                    from_cache=True,
                )

        last_err: Exception | None = None
        for attempt in range(self.max_retries):
            self._wait_rate_limit()
            req = request.Request(url, headers={"User-Agent": self.user_agent})
            try:
                with request.urlopen(req, timeout=self.timeout_sec) as resp:
                    body = resp.read().decode("utf-8", errors="replace")
                    fetched_at = datetime.now(timezone.utc).isoformat()
                    payload = {
                        "url": url,
                        "status": resp.status,
                        "body": body,
                        "fetched_at": fetched_at,
                        "cached_epoch": time.time(),
                    }
                    cache_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
                    return FetchResult(
                        url=url,
                        status=resp.status,
                        body=body,
                        fetched_at=fetched_at,
                        from_cache=False,
                    )
            except error.HTTPError as exc:
                last_err = exc
                if exc.code in {429, 500, 502, 503, 504} and attempt < self.max_retries - 1:
                    time.sleep(min(30.0, 2.0 ** (attempt + 1)))
                    continue
                raise
            except error.URLError as exc:
                last_err = exc
                if attempt < self.max_retries - 1:
                    time.sleep(min(15.0, 2.0 ** (attempt + 1)))
                    continue
                raise

        raise RuntimeError(f"Gagal mengambil {url}: {last_err}")
