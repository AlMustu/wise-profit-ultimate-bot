import logging
import httpx
import asyncio
import time
import re
from typing import List, Dict, Optional
from fake_useragent import UserAgent

logger = logging.getLogger("SocialScraper")


class _CircuitBreaker:
    """Lightweight per-source circuit breaker with cooldown."""
    def __init__(self, threshold: int = 3, cooldown: int = 300):
        self._failures: Dict[str, int] = {}
        self._tripped_at: Dict[str, float] = {}
        self._threshold = threshold
        self._cooldown = cooldown          # seconds

    def is_open(self, key: str) -> bool:
        if key not in self._tripped_at:
            return False
        if time.time() - self._tripped_at[key] >= self._cooldown:
            # Cooldown expired → half-open (allow retry)
            self._failures[key] = 0
            del self._tripped_at[key]
            return False
        return True

    def record_failure(self, key: str):
        self._failures[key] = self._failures.get(key, 0) + 1
        if self._failures[key] >= self._threshold:
            self._tripped_at[key] = time.time()
            logger.warning(f"Circuit breaker OPEN for '{key}' — pausing for {self._cooldown}s")

    def record_success(self, key: str):
        self._failures[key] = 0
        if key in self._tripped_at:
            del self._tripped_at[key]


class SocialScraper:
    """
    Scrapes sentiment data from FREE public sources:
    1. Reddit  (Public .json endpoints)
    2. Twitter (Nitter RSS – multiple instance failover)
    3. Google Trends (pytrends – async-wrapped, cached)

    Resilience features:
    • Per-source circuit breaker (3 failures → 5 min cooldown)
    • Result cache with TTL (avoids hammering dead endpoints)
    • Async-wrapped Google Trends (no event-loop blocking)
    """

    def __init__(self):
        try:
            self.ua = UserAgent(fallback="WiseProfitBot/1.0")
        except Exception:
            self.ua = None

        self.subreddits = {
            "BTC":  ["Bitcoin", "CryptoCurrency"],
            "ETH":  ["ethereum", "CryptoCurrency"],
            "SOL":  ["solana", "CryptoCurrency"],
            "XRP":  ["XRP", "CryptoCurrency"],
            "ADA":  ["cardano", "CryptoCurrency"],
            "DOGE": ["dogecoin", "CryptoCurrency"],
            "AVAX": ["Avax", "CryptoCurrency"],
            "DOT":  ["dot", "CryptoCurrency"],
            "MATIC":["maticnetwork", "CryptoCurrency"],
            "LINK": ["Chainlink", "CryptoCurrency"],
        }

        # ── Nitter instances (tested Feb 2026) ──────────────────────
        self.nitter_instances = [
            "https://nitter.poast.org",
            "https://nitter.privacydev.net",
            "https://nitter.woodland.cafe",
            "https://nitter.io.lol",
            "https://nitter.1d4.us",
            "https://nitter.kavin.rocks",
            "https://nitter.unixfox.eu",
        ]

        # ── Circuit breakers ────────────────────────────────────────
        self._cb = _CircuitBreaker(threshold=3, cooldown=300)   # per-instance
        self._cb_trends = _CircuitBreaker(threshold=2, cooldown=600)  # Google Trends

        # ── Caches  (key → (timestamp, data)) ──────────────────────
        self._twitter_cache: Dict[str, tuple] = {}
        self._trends_cache: Dict[str, tuple] = {}
        self._reddit_cache: Dict[str, tuple] = {}
        self._TWITTER_TTL = 300   # 5 min
        self._TRENDS_TTL  = 900   # 15 min
        self._REDDIT_TTL  = 300   # 5 min

        # ── Google Trends keyword map ───────────────────────────────
        self._trends_keywords = {
            "BTC": "Bitcoin", "ETH": "Ethereum", "SOL": "Solana",
            "XRP": "Ripple",  "ADA": "Cardano",  "DOGE": "Dogecoin",
            "AVAX": "Avalanche", "DOT": "Polkadot", "MATIC": "Polygon",
            "LINK": "Chainlink", "BNB": "BNB", "SHIB": "Shiba Inu",
            "AAPL": "Apple stock", "MSFT": "Microsoft stock",
            "NVDA": "Nvidia stock", "TSLA": "Tesla stock",
            "GOLD": "Gold price", "XAUUSD": "Gold price",
        }

        self._pytrends = None     # lazy-loaded

    # ──────────── helpers ────────────────────────────────────────────
    def _ua_header(self) -> dict:
        try:
            return {"User-Agent": self.ua.random if self.ua else "WiseProfitBot/1.0"}
        except Exception:
            return {"User-Agent": "WiseProfitBot/1.0"}

    def _cache_get(self, cache: dict, key: str, ttl: int):
        entry = cache.get(key)
        if entry and (time.time() - entry[0]) < ttl:
            return entry[1]
        return None

    def _cache_set(self, cache: dict, key: str, data):
        cache[key] = (time.time(), data)

    # ──────────── Reddit ──────────────────────────────────────────────
    async def get_reddit_discussions(self, symbol: str) -> List[str]:
        base_asset = symbol.split("/")[0] if "/" in symbol else symbol
        cached = self._cache_get(self._reddit_cache, base_asset, self._REDDIT_TTL)
        if cached is not None:
            return cached

        if self._cb.is_open("reddit"):
            return []

        titles: List[str] = []
        subs = self.subreddits.get(base_asset, ["CryptoCurrency"])

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                for sub in subs:
                    try:
                        url = f"https://www.reddit.com/r/{sub}/hot.json?limit=10"
                        response = await client.get(url, headers=self._ua_header(), follow_redirects=True)
                        if response.status_code == 200:
                            data = response.json()
                            for p in data.get("data", {}).get("children", []):
                                title = p["data"].get("title", "")
                                if base_asset.lower() in title.lower():
                                    titles.append(title)
                            self._cb.record_success("reddit")
                        elif response.status_code == 429:
                            logger.debug(f"Reddit rate-limited on r/{sub}")
                            self._cb.record_failure("reddit")
                            break
                    except Exception as e:
                        logger.debug(f"Reddit r/{sub}: {e}")
        except Exception as e:
            logger.debug(f"Reddit client error: {e}")
            self._cb.record_failure("reddit")

        self._cache_set(self._reddit_cache, base_asset, titles)
        return titles

    # ──────────── Twitter / Nitter ────────────────────────────────────
    async def get_twitter_discussions(self, symbol: str) -> List[str]:
        base_asset = symbol.split("/")[0] if "/" in symbol else symbol
        cached = self._cache_get(self._twitter_cache, base_asset, self._TWITTER_TTL)
        if cached is not None:
            return cached

        query = f"%24{base_asset}"  # $BTC

        async with httpx.AsyncClient(timeout=6.0, follow_redirects=True) as client:
            for instance in self.nitter_instances:
                if self._cb.is_open(instance):
                    continue  # Skip tripped instances silently

                try:
                    url = f"{instance}/search/rss?f=tweets&q={query}"
                    response = await client.get(url)

                    if response.status_code == 200:
                        matches = re.findall(r"<title>(.*?)</title>", response.text)
                        clean = [m for m in matches
                                 if base_asset.lower() in m.lower()
                                 and "nitter" not in m.lower()]
                        if clean:
                            result = clean[:10]
                            self._cb.record_success(instance)
                            self._cache_set(self._twitter_cache, base_asset, result)
                            return result

                    # Non-200 but reachable → don't count as network failure
                    if response.status_code >= 500:
                        self._cb.record_failure(instance)

                except Exception:
                    # DNS / timeout / connection refused → circuit breaker
                    self._cb.record_failure(instance)
                    continue

        # All instances exhausted → cache empty so we don't retry for TTL
        self._cache_set(self._twitter_cache, base_asset, [])
        return []

    # ──────────── Google Trends (async-wrapped) ──────────────────────
    async def get_google_trends_score(self, symbol: str) -> float:
        """
        Fetch Google Trends 'Interest Over Time' for *symbol*.
        Returns 0–100 (50 = neutral).  Runs the synchronous pytrends
        call in a thread-pool executor so the event loop is not blocked.
        """
        base_asset = symbol.split("/")[0] if "/" in symbol else symbol
        cached = self._cache_get(self._trends_cache, base_asset, self._TRENDS_TTL)
        if cached is not None:
            return cached

        if self._cb_trends.is_open("google_trends"):
            return 50.0

        kw = self._trends_keywords.get(base_asset, base_asset)
        kw_list = [kw]

        loop = asyncio.get_event_loop()

        def _blocking_fetch() -> float:
            try:
                from pytrends.request import TrendReq
                pt = TrendReq(hl="en-US", tz=360, timeout=(4, 8),
                              retries=1, backoff_factor=0.5)
                pt.build_payload(kw_list, cat=0, timeframe="now 1-d", geo="", gprop="")
                data = pt.interest_over_time()
                if not data.empty:
                    return float(data[kw_list[0]].tail(3).mean())
            except Exception as e:
                logger.debug(f"Google Trends fetch error: {e}")
                raise
            return 50.0

        try:
            score = await asyncio.wait_for(
                loop.run_in_executor(None, _blocking_fetch),
                timeout=12.0,       # hard cap – don't wait forever
            )
            self._cb_trends.record_success("google_trends")
            self._cache_set(self._trends_cache, base_asset, score)
            return score
        except asyncio.TimeoutError:
            logger.warning("Google Trends timed out (12 s)")
            self._cb_trends.record_failure("google_trends")
        except Exception:
            self._cb_trends.record_failure("google_trends")

        self._cache_set(self._trends_cache, base_asset, 50.0)
        return 50.0


social_scraper = SocialScraper()
