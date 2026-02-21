"""
Alpha Vantage Service — Forex & Equity OHLCV + Price Provider
Free tier: 25 calls/day (standard), 500/day with free key
Supports: Forex (FX_INTRADAY, FX_DAILY), Stocks (TIME_SERIES_*), Crypto
https://www.alphavantage.co/documentation/
"""
import logging
import asyncio
import time
import pandas as pd
from typing import Dict, Optional

logger = logging.getLogger("AlphaVantage")

BASE_URL = "https://www.alphavantage.co/query"


class AlphaVantageService:
    """
    Connects to Alpha Vantage REST API.
    Reads API key from settings_manager (exchanges.alpha_vantage.api_key).
    """

    def __init__(self):
        self._api_key: str = ""
        self._cache: Dict[str, tuple] = {}
        self._cache_ttl = 180  # 3 min OHLCV cache (conserve rate limit)
        self._price_cache: Dict[str, tuple] = {}
        self._price_ttl = 60
        self._load_key()

    def _load_key(self):
        try:
            from app.core.settings_manager import settings
            av_cfg = settings.get("exchanges", "alpha_vantage") or {}
            self._api_key = av_cfg.get("api_key", "")
        except Exception:
            self._api_key = ""

    def _has_key(self) -> bool:
        return bool(self._api_key) and self._api_key not in ("", "ALPHAVANTAGE_KEY", "YOUR_KEY")

    # ------------------------------------------------------------------
    # Timeframe mapping
    # ------------------------------------------------------------------
    _INTRADAY_MAP = {
        "1m": "1min", "5m": "5min", "15m": "15min", "30m": "30min", "1h": "60min",
    }

    # ------------------------------------------------------------------
    # Core HTTP helper
    # ------------------------------------------------------------------
    async def _get(self, params: dict) -> Optional[dict]:
        if not self._has_key():
            return None
        params["apikey"] = self._api_key

        import httpx
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(BASE_URL, params=params)
                if resp.status_code == 200:
                    data = resp.json()
                    if "Error Message" in data or "Note" in data:
                        msg = data.get("Error Message") or data.get("Note", "")
                        logger.warning(f"AlphaVantage: {msg[:120]}")
                        return None
                    return data
                logger.warning(f"AlphaVantage HTTP {resp.status_code}")
        except Exception as e:
            logger.warning(f"AlphaVantage request failed: {e}")
        return None

    # ------------------------------------------------------------------
    # Forex OHLCV
    # ------------------------------------------------------------------
    async def get_forex_ohlcv(self, symbol: str, timeframe: str = "15m",
                              limit: int = 100) -> pd.DataFrame:
        pair = symbol.upper().replace("/", "")
        if len(pair) != 6:
            return pd.DataFrame()
        from_currency, to_currency = pair[:3], pair[3:]

        cache_key = f"fx_ohlcv_{pair}_{timeframe}"
        if cache_key in self._cache:
            cached, ts = self._cache[cache_key]
            if time.time() - ts < self._cache_ttl:
                return cached

        av_interval = self._INTRADAY_MAP.get(timeframe)
        if av_interval:
            data = await self._get({
                "function": "FX_INTRADAY", "from_symbol": from_currency,
                "to_symbol": to_currency, "interval": av_interval, "outputsize": "compact",
            })
            ts_key = "Time Series FX (Intraday)"
        elif timeframe in ("1d", "4h"):
            data = await self._get({
                "function": "FX_DAILY", "from_symbol": from_currency,
                "to_symbol": to_currency, "outputsize": "compact",
            })
            ts_key = "Time Series FX (Daily)"
        elif timeframe == "1w":
            data = await self._get({
                "function": "FX_WEEKLY", "from_symbol": from_currency,
                "to_symbol": to_currency,
            })
            ts_key = "Time Series FX (Weekly)"
        else:
            return pd.DataFrame()
        return self._parse_av_timeseries(data, ts_key, limit, cache_key)

    # ------------------------------------------------------------------
    # Equity OHLCV
    # ------------------------------------------------------------------
    async def get_equity_ohlcv(self, symbol: str, timeframe: str = "15m",
                               limit: int = 100) -> pd.DataFrame:
        symbol = symbol.upper()
        cache_key = f"eq_ohlcv_{symbol}_{timeframe}"
        if cache_key in self._cache:
            cached, ts = self._cache[cache_key]
            if time.time() - ts < self._cache_ttl:
                return cached

        av_interval = self._INTRADAY_MAP.get(timeframe)
        if av_interval:
            data = await self._get({
                "function": "TIME_SERIES_INTRADAY", "symbol": symbol,
                "interval": av_interval, "outputsize": "compact",
            })
            ts_key = f"Time Series ({av_interval})"
        elif timeframe in ("1d", "4h"):
            data = await self._get({
                "function": "TIME_SERIES_DAILY", "symbol": symbol, "outputsize": "compact",
            })
            ts_key = "Time Series (Daily)"
        elif timeframe == "1w":
            data = await self._get({
                "function": "TIME_SERIES_WEEKLY", "symbol": symbol,
            })
            ts_key = "Weekly Time Series"
        else:
            return pd.DataFrame()
        return self._parse_av_timeseries(data, ts_key, limit, cache_key)

    # ------------------------------------------------------------------
    # Crypto OHLCV
    # ------------------------------------------------------------------
    async def get_crypto_ohlcv(self, symbol: str, timeframe: str = "15m",
                               limit: int = 100) -> pd.DataFrame:
        coin = symbol.upper().split("/")[0].replace("USDT", "")
        cache_key = f"cr_ohlcv_{coin}_{timeframe}"
        if cache_key in self._cache:
            cached, ts = self._cache[cache_key]
            if time.time() - ts < self._cache_ttl:
                return cached

        av_interval = self._INTRADAY_MAP.get(timeframe)
        if av_interval:
            data = await self._get({
                "function": "CRYPTO_INTRADAY", "symbol": coin,
                "market": "USD", "interval": av_interval, "outputsize": "compact",
            })
            ts_key = f"Time Series Crypto ({av_interval})"
        elif timeframe in ("1d", "4h"):
            data = await self._get({
                "function": "DIGITAL_CURRENCY_DAILY", "symbol": coin, "market": "USD",
            })
            ts_key = "Time Series (Digital Currency Daily)"
        else:
            return pd.DataFrame()
        return self._parse_av_timeseries(data, ts_key, limit, cache_key)

    # ------------------------------------------------------------------
    # Universal OHLCV router
    # ------------------------------------------------------------------
    async def get_ohlcv(self, symbol: str, asset_class: str = "EQUITY",
                        timeframe: str = "15m", limit: int = 100) -> pd.DataFrame:
        if not self._has_key():
            return pd.DataFrame()
        if asset_class == "FOREX":
            return await self.get_forex_ohlcv(symbol, timeframe, limit)
        elif asset_class == "CRYPTO":
            return await self.get_crypto_ohlcv(symbol, timeframe, limit)
        elif asset_class in ("EQUITY", "COMMODITY"):
            sym = symbol
            if asset_class == "COMMODITY":
                _cm = {"XAUUSD": "GLD", "XAGUSD": "SLV", "GOLD": "GLD",
                        "SILVER": "SLV", "OIL": "USO", "WTIUSD": "USO"}
                sym = _cm.get(symbol.upper(), symbol)
            return await self.get_equity_ohlcv(sym, timeframe, limit)
        return pd.DataFrame()

    # ------------------------------------------------------------------
    # Price helpers
    # ------------------------------------------------------------------
    async def get_forex_rate(self, from_currency: str, to_currency: str) -> float:
        data = await self._get({
            "function": "CURRENCY_EXCHANGE_RATE",
            "from_currency": from_currency, "to_currency": to_currency,
        })
        if data:
            try:
                inner = data.get("Realtime Currency Exchange Rate", {})
                return float(inner.get("5. Exchange Rate", 0))
            except (ValueError, TypeError):
                pass
        return 0.0

    async def get_price(self, symbol: str, asset_class: str = "EQUITY") -> float:
        cache_key = f"price_{symbol}_{asset_class}"
        if cache_key in self._price_cache:
            p, ts = self._price_cache[cache_key]
            if time.time() - ts < self._price_ttl:
                return p
        if asset_class == "FOREX":
            pair = symbol.upper().replace("/", "")
            price = await self.get_forex_rate(pair[:3], pair[3:])
        else:
            data = await self._get({"function": "GLOBAL_QUOTE", "symbol": symbol.upper()})
            price = 0.0
            if data and "Global Quote" in data:
                try:
                    price = float(data["Global Quote"].get("05. price", 0))
                except (ValueError, TypeError):
                    pass
        if price > 0:
            self._price_cache[cache_key] = (price, time.time())
        return price

    # ------------------------------------------------------------------
    # Internal parser
    # ------------------------------------------------------------------
    def _parse_av_timeseries(self, data: Optional[dict], ts_key: str,
                             limit: int, cache_key: str) -> pd.DataFrame:
        if not data:
            return pd.DataFrame()
        ts_data = None
        for key in data:
            if "time series" in key.lower() or "weekly" in key.lower():
                ts_data = data[key]
                break
        if ts_data is None:
            ts_data = data.get(ts_key)
        if not ts_data:
            return pd.DataFrame()
        try:
            rows = []
            for dt_str, ohlcv in ts_data.items():
                row = {"timestamp": dt_str}
                for k, v in ohlcv.items():
                    kl = k.lower()
                    if "open" in kl:
                        row.setdefault("open", float(v))
                    elif "high" in kl:
                        row.setdefault("high", float(v))
                    elif "low" in kl:
                        row.setdefault("low", float(v))
                    elif "close" in kl and "adj" not in kl:
                        row.setdefault("close", float(v))
                    elif "volume" in kl:
                        row.setdefault("volume", float(v))
                rows.append(row)
            df = pd.DataFrame(rows)
            if df.empty:
                return df
            df["timestamp"] = pd.to_datetime(df["timestamp"])
            for col in ["open", "high", "low", "close", "volume"]:
                if col not in df.columns:
                    df[col] = 0.0
            df = df.sort_values("timestamp").reset_index(drop=True)
            df = df[["timestamp", "open", "high", "low", "close", "volume"]]
            df = df.dropna(subset=["close"]).tail(limit).reset_index(drop=True)
            if not df.empty:
                self._cache[cache_key] = (df, time.time())
                logger.info(f"AlphaVantage OHLCV: {cache_key} -> {len(df)} bars")
            return df
        except Exception as e:
            logger.warning(f"AlphaVantage parse error: {e}")
            return pd.DataFrame()


# Singleton
alpha_vantage_service = AlphaVantageService()
