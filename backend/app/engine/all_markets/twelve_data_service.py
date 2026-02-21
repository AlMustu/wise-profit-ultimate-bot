"""
Twelve Data Service — Universal OHLCV + Price Provider
Free tier: 800 calls/day, 8 calls/minute
Supports: Stocks, Forex, Crypto, Commodities, ETFs, Indices
https://twelvedata.com/docs
"""
import logging
import asyncio
import time
import pandas as pd
from typing import Dict, Optional

logger = logging.getLogger("TwelveData")

# Twelve Data free API (no key needed for some endpoints, key extends limits)
BASE_URL = "https://api.twelvedata.com"


class TwelveDataService:
    """
    Connects to Twelve Data REST API for OHLCV across all asset classes.
    Auto-reads API key from settings; works in limited mode without one.
    """

    def __init__(self):
        self._api_key: str = ""
        self._cache: Dict[str, tuple] = {}  # key -> (df, timestamp)
        self._cache_ttl = 120  # 2 min cache for OHLCV
        self._price_cache: Dict[str, tuple] = {}
        self._price_ttl = 30
        self._load_key()

    def _load_key(self):
        try:
            from app.core.settings_manager import settings
            td_cfg = settings.get("exchanges", "twelve_data") or {}
            self._api_key = td_cfg.get("api_key", "") or ""
        except Exception:
            self._api_key = ""

    def _has_key(self) -> bool:
        return bool(self._api_key) and self._api_key not in ("", "YOUR_KEY", "DEMO")

    # ------------------------------------------------------------------
    # Symbol conversion
    # ------------------------------------------------------------------
    _COMMODITY_MAP = {
        "XAUUSD": "XAU/USD", "XAGUSD": "XAG/USD",
        "GOLD": "XAU/USD", "SILVER": "XAG/USD",
        "OIL": "WTI/USD", "WTIUSD": "WTI/USD",
        "BRENT": "BRENT/USD",
    }

    def _convert_symbol(self, symbol: str, asset_class: str) -> str:
        symbol = symbol.upper()
        if asset_class == "COMMODITY":
            return self._COMMODITY_MAP.get(symbol, symbol)
        if asset_class == "FOREX":
            # EURUSD -> EUR/USD
            if "/" not in symbol and len(symbol) == 6:
                return f"{symbol[:3]}/{symbol[3:]}"
            return symbol
        if asset_class == "CRYPTO":
            # BTC/USDT -> BTC/USD  (TwelveData uses /USD)
            if "/USDT" in symbol:
                return symbol.replace("/USDT", "/USD")
            if "/" not in symbol:
                return f"{symbol}/USD"
            return symbol
        # EQUITY — use as-is
        return symbol

    # ------------------------------------------------------------------
    # Timeframe mapping
    # ------------------------------------------------------------------
    _TF_MAP = {
        "1m": "1min", "5m": "5min", "15m": "15min", "30m": "30min",
        "1h": "1h", "4h": "4h", "1d": "1day", "1w": "1week",
    }

    # ------------------------------------------------------------------
    # Core HTTP helper
    # ------------------------------------------------------------------
    async def _get(self, endpoint: str, params: dict) -> Optional[dict]:
        if not self._has_key():
            self._load_key()  # retry — key may have been added at runtime
            if not self._has_key():
                return None
        import httpx
        params["apikey"] = self._api_key
        url = f"{BASE_URL}{endpoint}"
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.get(url, params=params)
                if resp.status_code == 200:
                    data = resp.json()
                    if data.get("status") == "error":
                        logger.warning(f"TwelveData error: {data.get('message', '')}")
                        return None
                    return data
                logger.warning(f"TwelveData HTTP {resp.status_code} for {endpoint}")
        except Exception as e:
            logger.warning(f"TwelveData request failed: {e}")
        return None

    # ------------------------------------------------------------------
    # OHLCV
    # ------------------------------------------------------------------
    async def get_ohlcv(self, symbol: str, asset_class: str = "EQUITY",
                        timeframe: str = "15m", limit: int = 100) -> pd.DataFrame:
        """
        Fetch OHLCV candles from Twelve Data.
        Returns DataFrame with columns: timestamp, open, high, low, close, volume
        """
        td_symbol = self._convert_symbol(symbol, asset_class)
        td_interval = self._TF_MAP.get(timeframe, "15min")

        # Cache check
        cache_key = f"ohlcv_{td_symbol}_{td_interval}"
        if cache_key in self._cache:
            cached_df, ts = self._cache[cache_key]
            if time.time() - ts < self._cache_ttl:
                return cached_df

        data = await self._get("/time_series", {
            "symbol": td_symbol,
            "interval": td_interval,
            "outputsize": str(limit),
            "format": "JSON",
        })

        if not data or "values" not in data:
            return pd.DataFrame()

        try:
            rows = data["values"]
            df = pd.DataFrame(rows)
            # Columns from API: datetime, open, high, low, close, volume
            df = df.rename(columns={"datetime": "timestamp"})
            for col in ["open", "high", "low", "close", "volume"]:
                df[col] = pd.to_numeric(df[col], errors="coerce")
            df["timestamp"] = pd.to_datetime(df["timestamp"])
            df = df.sort_values("timestamp").reset_index(drop=True)
            df = df[["timestamp", "open", "high", "low", "close", "volume"]]
            df = df.dropna().tail(limit).reset_index(drop=True)

            if not df.empty:
                self._cache[cache_key] = (df, time.time())
                logger.info(f"TwelveData OHLCV: {symbol} ({td_symbol}) {timeframe} -> {len(df)} bars")
            return df
        except Exception as e:
            logger.warning(f"TwelveData parse error for {symbol}: {e}")
            return pd.DataFrame()

    # ------------------------------------------------------------------
    # Price
    # ------------------------------------------------------------------
    async def get_price(self, symbol: str, asset_class: str = "EQUITY") -> float:
        td_symbol = self._convert_symbol(symbol, asset_class)

        cache_key = f"price_{td_symbol}"
        if cache_key in self._price_cache:
            price, ts = self._price_cache[cache_key]
            if time.time() - ts < self._price_ttl:
                return price

        data = await self._get("/price", {"symbol": td_symbol})
        if data and "price" in data:
            price = float(data["price"])
            self._price_cache[cache_key] = (price, time.time())
            return price
        return 0.0

    # ------------------------------------------------------------------
    # 24h change (via quote endpoint)
    # ------------------------------------------------------------------
    async def get_24h_change(self, symbol: str, asset_class: str = "EQUITY") -> float:
        td_symbol = self._convert_symbol(symbol, asset_class)
        data = await self._get("/quote", {"symbol": td_symbol})
        if data and "percent_change" in data:
            try:
                return float(data["percent_change"])
            except (ValueError, TypeError):
                pass
        return 0.0


# Singleton
twelve_data_service = TwelveDataService()
