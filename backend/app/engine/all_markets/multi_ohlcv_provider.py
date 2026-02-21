"""
Multi-Source OHLCV Provider — Resilient data fetching with 3+ sources per asset class.

Each asset class has a prioritized chain of data sources.  If the primary fails,
it automatically falls through to the next source.  A lightweight circuit-breaker
per provider prevents hammering down/rate-limited endpoints.

Source map (OHLCV):
  CRYPTO:    1) CCXT (11 exchanges)  2) TwelveData  3) AlphaVantage  4) CoinGecko OHLC
  FOREX:     1) YahooFinance         2) TwelveData  3) AlphaVantage  4) MT5
  EQUITY:    1) YahooFinance         2) Alpaca Bars 3) TwelveData    4) AlphaVantage
  COMMODITY: 1) YahooFinance         2) TwelveData  3) AlphaVantage  4) MT5

Source map (Price):
  CRYPTO:    1) CCXT/Binance  2) CoinGecko  3) CryptoCompare  4) TwelveData
  FOREX:     1) YahooFinance  2) ExchangeRateAPI  3) TwelveData  4) AlphaVantage
  EQUITY:    1) YahooFinance  2) Finnhub  3) Alpaca  4) TwelveData
  COMMODITY: 1) YahooFinance  2) TwelveData  3) AlphaVantage
"""
import logging
import time
import pandas as pd
from typing import Dict, Optional

logger = logging.getLogger("MultiOHLCV")


class _ProviderCircuit:
    """Tiny per-provider circuit breaker — trips after N failures, auto-resets after cooldown."""

    def __init__(self, max_failures: int = 3, cooldown_sec: float = 120):
        self._failures: Dict[str, int] = {}
        self._tripped_at: Dict[str, float] = {}
        self._max = max_failures
        self._cooldown = cooldown_sec

    def is_open(self, name: str) -> bool:
        if self._failures.get(name, 0) < self._max:
            return False
        # Check cooldown
        if time.time() - self._tripped_at.get(name, 0) > self._cooldown:
            # Auto-reset — let it try again
            self._failures[name] = 0
            return False
        return True

    def record_failure(self, name: str):
        self._failures[name] = self._failures.get(name, 0) + 1
        if self._failures[name] >= self._max:
            self._tripped_at[name] = time.time()
            logger.warning(f"[Circuit] {name} tripped after {self._max} failures — cooldown {self._cooldown}s")

    def record_success(self, name: str):
        self._failures[name] = 0

    def status(self) -> Dict:
        return {
            n: {"failures": c, "open": self.is_open(n)}
            for n, c in self._failures.items()
        }


class MultiOHLCVProvider:
    """Unified OHLCV + price provider with automatic multi-source failover."""

    def __init__(self):
        self._cb = _ProviderCircuit(max_failures=3, cooldown_sec=120)

    # ==================================================================
    # OHLCV — main entry point
    # ==================================================================
    async def get_ohlcv(self, symbol: str, asset_class: str,
                        timeframe: str = "15m", limit: int = 100) -> pd.DataFrame:
        """
        Fetch OHLCV candles using the best available source for the asset class.
        Automatically falls through the provider chain on failure.
        """
        asset_class = asset_class.upper()
        chain = self._ohlcv_chain(asset_class)

        for provider_name, fetch_fn in chain:
            if self._cb.is_open(provider_name):
                continue
            try:
                df = await fetch_fn(symbol, asset_class, timeframe, limit)
                if df is not None and not df.empty and len(df) >= 5:
                    self._cb.record_success(provider_name)
                    logger.info(f"[OHLCV] {symbol} ({asset_class}) via {provider_name}: {len(df)} bars")
                    return df
            except Exception as e:
                self._cb.record_failure(provider_name)
                logger.warning(f"[OHLCV] {provider_name} failed for {symbol}: {e}")

        logger.error(f"[OHLCV] ALL sources exhausted for {symbol} ({asset_class})")
        return pd.DataFrame()

    # ==================================================================
    # Price — main entry point
    # ==================================================================
    async def get_price(self, symbol: str, asset_class: str) -> float:
        asset_class = asset_class.upper()
        chain = self._price_chain(asset_class)

        for provider_name, fetch_fn in chain:
            if self._cb.is_open(provider_name):
                continue
            try:
                price = await fetch_fn(symbol, asset_class)
                if price and price > 0:
                    self._cb.record_success(provider_name)
                    return price
            except Exception as e:
                self._cb.record_failure(provider_name)
                logger.warning(f"[Price] {provider_name} failed for {symbol}: {e}")
        return 0.0

    # ==================================================================
    # 24h change — main entry point
    # ==================================================================
    async def get_24h_change(self, symbol: str, asset_class: str) -> float:
        asset_class = asset_class.upper()
        chain = self._change_chain(asset_class)

        for provider_name, fetch_fn in chain:
            if self._cb.is_open(provider_name):
                continue
            try:
                change = await fetch_fn(symbol, asset_class)
                if change is not None and change != 0.0:
                    self._cb.record_success(provider_name)
                    return change
            except Exception as e:
                self._cb.record_failure(provider_name)
        return 0.0

    # ==================================================================
    # Provider health
    # ==================================================================
    def get_provider_status(self) -> Dict:
        return self._cb.status()

    # ==================================================================
    # OHLCV provider chains
    # ==================================================================
    def _ohlcv_chain(self, asset_class: str):
        if asset_class == "CRYPTO":
            return [
                ("ccxt", self._ohlcv_ccxt),
                ("yahoo", self._ohlcv_yahoo),
                ("coingecko_ohlc", self._ohlcv_coingecko),
                ("twelve_data", self._ohlcv_twelve),
                ("alpha_vantage", self._ohlcv_alphavantage),
            ]
        elif asset_class == "FOREX":
            return [
                ("yahoo", self._ohlcv_yahoo),
                ("twelve_data", self._ohlcv_twelve),
                ("alpha_vantage", self._ohlcv_alphavantage),
                ("mt5", self._ohlcv_mt5),
            ]
        elif asset_class == "EQUITY":
            return [
                ("yahoo", self._ohlcv_yahoo),
                ("alpaca", self._ohlcv_alpaca),
                ("twelve_data", self._ohlcv_twelve),
                ("alpha_vantage", self._ohlcv_alphavantage),
            ]
        elif asset_class == "COMMODITY":
            return [
                ("yahoo", self._ohlcv_yahoo),
                ("twelve_data", self._ohlcv_twelve),
                ("alpha_vantage", self._ohlcv_alphavantage),
                ("mt5", self._ohlcv_mt5),
            ]
        # Unknown — try everything
        return [
            ("yahoo", self._ohlcv_yahoo),
            ("twelve_data", self._ohlcv_twelve),
            ("alpha_vantage", self._ohlcv_alphavantage),
        ]

    # ------------------------------------------------------------------
    # Individual OHLCV fetchers
    # ------------------------------------------------------------------
    async def _ohlcv_ccxt(self, symbol, asset_class, timeframe, limit):
        from app.engine.crypto_exchange import crypto_service
        return await crypto_service.get_ohlcv(symbol, timeframe=timeframe, limit=limit)

    async def _ohlcv_yahoo(self, symbol, asset_class, timeframe, limit):
        from app.engine.all_markets.yahoo_finance_service import yahoo_service
        return await yahoo_service.get_ohlcv(symbol, asset_class, timeframe, limit)

    async def _ohlcv_twelve(self, symbol, asset_class, timeframe, limit):
        from app.engine.all_markets.twelve_data_service import twelve_data_service
        return await twelve_data_service.get_ohlcv(symbol, asset_class, timeframe, limit)

    async def _ohlcv_alphavantage(self, symbol, asset_class, timeframe, limit):
        from app.engine.all_markets.alpha_vantage_service import alpha_vantage_service
        return await alpha_vantage_service.get_ohlcv(symbol, asset_class, timeframe, limit)

    async def _ohlcv_alpaca(self, symbol, asset_class, timeframe, limit):
        from app.engine.all_markets.alpaca_service import alpaca_service
        return await alpaca_service.get_ohlcv(symbol, timeframe, limit)

    async def _ohlcv_coingecko(self, symbol, asset_class, timeframe, limit):
        """CoinGecko OHLC — free, no key, but limited to 1/7/14/30 day windows."""
        import httpx
        # Map symbol → coingecko id
        base = symbol.upper().split("/")[0]
        _CG_IDS = {
            "BTC": "bitcoin", "ETH": "ethereum", "SOL": "solana",
            "XRP": "ripple", "BNB": "binancecoin", "ADA": "cardano",
            "DOGE": "dogecoin", "AVAX": "avalanche-2", "DOT": "polkadot",
            "MATIC": "matic-network", "LINK": "chainlink", "UNI": "uniswap",
            "ALGO": "algorand", "SAND": "the-sandbox", "THETA": "theta-token",
            "SHIB": "shiba-inu", "FTM": "fantom", "ATOM": "cosmos",
            "NEAR": "near", "APT": "aptos", "ARB": "arbitrum",
            "OP": "optimism", "LTC": "litecoin", "FIL": "filecoin",
            "HBAR": "hedera-hashgraph", "ICP": "internet-computer",
            "VET": "vechain", "MANA": "decentraland", "IMX": "immutable-x",
            "ETC": "ethereum-classic", "XLM": "stellar", "INJ": "injective-protocol",
            "AAVE": "aave", "GRT": "the-graph", "MKR": "maker",
            "AXS": "axie-infinity", "KAVA": "kava", "RUNE": "thorchain",
            "CRV": "curve-dao-token", "LDO": "lido-dao", "SNX": "synthetix-network-token",
            "COMP": "compound-governance-token", "SUSHI": "sushi",
            "YFI": "yearn-finance", "BAL": "balancer", "1INCH": "1inch",
            "ENJ": "enjincoin", "GALA": "gala", "CHZ": "chiliz",
            "FLOW": "flow", "ROSE": "oasis-network", "ZIL": "zilliqa",
            "TRX": "tron", "TON": "the-open-network", "SUI": "sui",
            "SEI": "sei-network", "TIA": "celestia", "JUP": "jupiter-exchange-solana",
            "WIF": "dogwifcoin", "PEPE": "pepe", "BONK": "bonk",
        }
        cg_id = _CG_IDS.get(base, base.lower())
        # Map timeframe → days param  (CoinGecko OHLC supports 1, 7, 14, 30, 90, 180, 365)
        tf_days = {"1m": 1, "5m": 1, "15m": 1, "30m": 1, "1h": 7, "4h": 30, "1d": 90, "1w": 365}
        days = tf_days.get(timeframe, 7)

        try:
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                "Accept": "application/json",
            }
            async with httpx.AsyncClient(timeout=15.0, headers=headers) as client:
                resp = await client.get(
                    f"https://api.coingecko.com/api/v3/coins/{cg_id}/ohlc",
                    params={"vs_currency": "usd", "days": str(days)}
                )
                if resp.status_code == 429:
                    logger.warning(f"CoinGecko rate limited for {symbol} — backing off")
                    return pd.DataFrame()
                if resp.status_code != 200:
                    logger.debug(f"CoinGecko HTTP {resp.status_code} for {symbol} ({cg_id})")
                    return pd.DataFrame()
                data = resp.json()
                if not data or not isinstance(data, list) or len(data) < 5:
                    return pd.DataFrame()
                df = pd.DataFrame(data, columns=["timestamp", "open", "high", "low", "close"])
                df["timestamp"] = pd.to_datetime(df["timestamp"], unit="ms")
                df["volume"] = 0  # CoinGecko OHLC doesn't include volume
                df = df.tail(limit).reset_index(drop=True)
                logger.info(f"CoinGecko OHLC: {symbol} ({cg_id}) -> {len(df)} bars")
                return df
        except Exception as e:
            logger.warning(f"CoinGecko OHLC failed for {symbol}: {e}")
            return pd.DataFrame()

    async def _ohlcv_mt5(self, symbol, asset_class, timeframe, limit):
        from app.engine.all_markets.mt5_service import mt5_service
        data = await mt5_service.get_historical_data(symbol, timeframe, limit)
        if data:
            import pandas as pd
            df = pd.DataFrame(data)
            if not df.empty and "time" in df.columns:
                df = df.rename(columns={"time": "timestamp"})
                df["timestamp"] = pd.to_datetime(df["timestamp"], unit="s")
            return df
        return pd.DataFrame()

    # ==================================================================
    # Price provider chains
    # ==================================================================
    def _price_chain(self, asset_class: str):
        if asset_class == "CRYPTO":
            return [
                ("ccxt_price", self._price_ccxt),
                ("coingecko_price", self._price_coingecko),
                ("twelve_data_price", self._price_twelve),
            ]
        elif asset_class == "FOREX":
            return [
                ("yahoo_price", self._price_yahoo),
                ("exchangerate_price", self._price_exchangerate),
                ("twelve_data_price", self._price_twelve),
                ("alpha_vantage_price", self._price_alphavantage),
            ]
        elif asset_class == "EQUITY":
            return [
                ("yahoo_price", self._price_yahoo),
                ("finnhub_price", self._price_finnhub),
                ("alpaca_price", self._price_alpaca),
                ("twelve_data_price", self._price_twelve),
            ]
        elif asset_class == "COMMODITY":
            return [
                ("yahoo_price", self._price_yahoo),
                ("twelve_data_price", self._price_twelve),
                ("alpha_vantage_price", self._price_alphavantage),
            ]
        return [("yahoo_price", self._price_yahoo), ("twelve_data_price", self._price_twelve)]

    # Individual price fetchers
    async def _price_ccxt(self, symbol, asset_class):
        from app.engine.crypto_exchange import crypto_service
        return await crypto_service.get_current_price(symbol if "/" in symbol else f"{symbol}/USDT")

    async def _price_coingecko(self, symbol, asset_class):
        from app.engine.multi_provider_price import multi_provider_price
        base = symbol.upper().split("/")[0]
        return await multi_provider_price._fetch_coingecko(base)

    async def _price_yahoo(self, symbol, asset_class):
        from app.engine.all_markets.yahoo_finance_service import yahoo_service
        return await yahoo_service.get_price(symbol, asset_class)

    async def _price_twelve(self, symbol, asset_class):
        from app.engine.all_markets.twelve_data_service import twelve_data_service
        return await twelve_data_service.get_price(symbol, asset_class)

    async def _price_alphavantage(self, symbol, asset_class):
        from app.engine.all_markets.alpha_vantage_service import alpha_vantage_service
        return await alpha_vantage_service.get_price(symbol, asset_class)

    async def _price_finnhub(self, symbol, asset_class):
        from app.engine.multi_provider_price import multi_provider_price
        return await multi_provider_price._fetch_finnhub(symbol)

    async def _price_alpaca(self, symbol, asset_class):
        from app.engine.all_markets.alpaca_service import alpaca_service
        return await alpaca_service.get_price(symbol)

    async def _price_exchangerate(self, symbol, asset_class):
        from app.engine.multi_provider_price import multi_provider_price
        return await multi_provider_price._fetch_exchangerate(symbol)

    # ==================================================================
    # 24h change provider chains
    # ==================================================================
    def _change_chain(self, asset_class: str):
        if asset_class == "CRYPTO":
            return [
                ("ccxt_change", self._change_ccxt),
                ("twelve_data_change", self._change_twelve),
            ]
        else:
            return [
                ("yahoo_change", self._change_yahoo),
                ("twelve_data_change", self._change_twelve),
            ]

    async def _change_ccxt(self, symbol, asset_class):
        from app.engine.crypto_exchange import crypto_service
        return await crypto_service.get_24h_change(symbol)

    async def _change_yahoo(self, symbol, asset_class):
        from app.engine.all_markets.yahoo_finance_service import yahoo_service
        return await yahoo_service.get_24h_change(symbol, asset_class)

    async def _change_twelve(self, symbol, asset_class):
        from app.engine.all_markets.twelve_data_service import twelve_data_service
        return await twelve_data_service.get_24h_change(symbol, asset_class)


# Singleton
multi_ohlcv_provider = MultiOHLCVProvider()
