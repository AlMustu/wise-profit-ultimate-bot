"""
Multi-Provider Price Service - Automatic Failover
Supports: Binance, CoinGecko (free), Yahoo Finance, Alpha Vantage
Falls back automatically if any provider fails.
"""
import httpx
import logging
import asyncio
import time
from typing import Dict, Optional, List, Tuple

logger = logging.getLogger("MultiProviderPrice")

class MultiProviderPriceService:
    """
    Fetches prices from multiple providers with automatic failover.
    Priority order: Binance (crypto) -> CoinGecko (crypto) -> Yahoo (stocks/forex)
    """
    
    def __init__(self):
        # Cache to avoid hammering APIs
        self._cache: Dict[str, Tuple[float, float]] = {}  # symbol -> (price, timestamp)
        self._cache_ttl = 30  # 30 second cache
        
        # Track provider health
        self._provider_failures: Dict[str, int] = {}
        self._max_failures = 3  # Skip provider after 3 consecutive failures
        
        # CoinGecko symbol mapping
        self._coingecko_ids = {
            "BTC": "bitcoin", "ETH": "ethereum", "SOL": "solana",
            "XRP": "ripple", "BNB": "binancecoin", "ADA": "cardano",
            "DOGE": "dogecoin", "AVAX": "avalanche-2", "DOT": "polkadot"
        }
    
    def _is_cache_valid(self, symbol: str) -> bool:
        if symbol not in self._cache:
            return False
        _, timestamp = self._cache[symbol]
        return time.time() - timestamp < self._cache_ttl
    
    def _should_skip_provider(self, provider: str) -> bool:
        return self._provider_failures.get(provider, 0) >= self._max_failures
    
    def _record_failure(self, provider: str):
        self._provider_failures[provider] = self._provider_failures.get(provider, 0) + 1
        logger.warning(f"Provider {provider} failure count: {self._provider_failures[provider]}")
    
    def _record_success(self, provider: str):
        self._provider_failures[provider] = 0
    
    async def get_crypto_price(self, symbol: str) -> float:
        """
        Get crypto price with failover: Binance -> CoinGecko -> Backup
        """
        base = symbol.upper().split("/")[0]
        cache_key = f"crypto_{base}"
        
        # Check cache
        if self._is_cache_valid(cache_key):
            return self._cache[cache_key][0]
        
        price = 0.0
        
        # Provider 1: Binance (via CCXT - already in system)
        if not self._should_skip_provider("binance"):
            try:
                from app.engine.crypto_exchange import crypto_service
                price = await crypto_service.get_current_price(symbol if "/" in symbol else f"{base}/USDT")
                if price and price > 0:
                    self._record_success("binance")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("binance")
                logger.warning(f"Binance failed for {symbol}: {e}")
        
        # Provider 2: CoinGecko (Free, no key needed)
        if not self._should_skip_provider("coingecko"):
            try:
                price = await self._fetch_coingecko(base)
                if price and price > 0:
                    self._record_success("coingecko")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("coingecko")
                logger.warning(f"CoinGecko failed for {symbol}: {e}")
        
        # Provider 3: Backup API (CryptoCompare - free tier)
        if not self._should_skip_provider("cryptocompare"):
            try:
                price = await self._fetch_cryptocompare(base)
                if price and price > 0:
                    self._record_success("cryptocompare")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("cryptocompare")
                logger.warning(f"CryptoCompare failed for {symbol}: {e}")
        
        return price
    
    async def get_stock_price(self, symbol: str) -> float:
        """
        Get stock price with failover: Yahoo -> Finnhub -> TwelveData -> AlphaVantage
        """
        cache_key = f"stock_{symbol}"
        
        if self._is_cache_valid(cache_key):
            return self._cache[cache_key][0]
        
        price = 0.0
        
        # Provider 1: Yahoo Finance
        if not self._should_skip_provider("yahoo"):
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                price = await yahoo_service.get_price(symbol, "EQUITY")
                if price and price > 0:
                    self._record_success("yahoo")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("yahoo")
                logger.warning(f"Yahoo failed for {symbol}: {e}")
        
        # Provider 2: Finnhub
        if not self._should_skip_provider("finnhub"):
            try:
                price = await self._fetch_finnhub(symbol)
                if price and price > 0:
                    self._record_success("finnhub")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("finnhub")
                logger.warning(f"Finnhub failed for {symbol}: {e}")
        
        # Provider 3: Twelve Data
        if not self._should_skip_provider("twelve_data"):
            try:
                from app.engine.all_markets.twelve_data_service import twelve_data_service
                price = await twelve_data_service.get_price(symbol, "EQUITY")
                if price and price > 0:
                    self._record_success("twelve_data")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("twelve_data")
                logger.warning(f"TwelveData failed for stock {symbol}: {e}")
        
        # Provider 4: Alpha Vantage
        if not self._should_skip_provider("alpha_vantage"):
            try:
                from app.engine.all_markets.alpha_vantage_service import alpha_vantage_service
                price = await alpha_vantage_service.get_price(symbol, "EQUITY")
                if price and price > 0:
                    self._record_success("alpha_vantage")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("alpha_vantage")
                logger.warning(f"AlphaVantage failed for stock {symbol}: {e}")
        
        return price
    
    async def get_forex_price(self, symbol: str) -> float:
        """
        Get forex price with failover: Yahoo -> ExchangeRate -> TwelveData -> AlphaVantage
        """
        cache_key = f"forex_{symbol}"
        
        if self._is_cache_valid(cache_key):
            return self._cache[cache_key][0]
        
        price = 0.0
        
        # Provider 1: Yahoo Finance
        if not self._should_skip_provider("yahoo"):
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                price = await yahoo_service.get_price(symbol, "FOREX")
                if price and price > 0:
                    self._record_success("yahoo")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("yahoo")
                logger.warning(f"Yahoo failed for {symbol}: {e}")
        
        # Provider 2: ExchangeRate-API (free tier)
        if not self._should_skip_provider("exchangerate"):
            try:
                price = await self._fetch_exchangerate(symbol)
                if price and price > 0:
                    self._record_success("exchangerate")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("exchangerate")
                logger.warning(f"ExchangeRate API failed for {symbol}: {e}")
        
        # Provider 3: Twelve Data
        if not self._should_skip_provider("twelve_data"):
            try:
                from app.engine.all_markets.twelve_data_service import twelve_data_service
                price = await twelve_data_service.get_price(symbol, "FOREX")
                if price and price > 0:
                    self._record_success("twelve_data")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("twelve_data")
                logger.warning(f"TwelveData failed for forex {symbol}: {e}")
        
        # Provider 4: Alpha Vantage
        if not self._should_skip_provider("alpha_vantage"):
            try:
                from app.engine.all_markets.alpha_vantage_service import alpha_vantage_service
                price = await alpha_vantage_service.get_price(symbol, "FOREX")
                if price and price > 0:
                    self._record_success("alpha_vantage")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("alpha_vantage")
                logger.warning(f"AlphaVantage failed for forex {symbol}: {e}")
        
        return price
    
    async def get_commodity_price(self, symbol: str) -> float:
        """
        Get commodity price (Gold, Silver, Oil) with failover: Yahoo -> TwelveData -> AlphaVantage
        """
        cache_key = f"commodity_{symbol}"
        
        if self._is_cache_valid(cache_key):
            return self._cache[cache_key][0]
        
        price = 0.0
        
        # Provider 1: Yahoo Finance (futures)
        if not self._should_skip_provider("yahoo"):
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                price = await yahoo_service.get_price(symbol, "COMMODITY")
                if price and price > 0:
                    self._record_success("yahoo")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("yahoo")
                logger.warning(f"Yahoo failed for {symbol}: {e}")
        
        # Provider 2: Twelve Data
        if not self._should_skip_provider("twelve_data"):
            try:
                from app.engine.all_markets.twelve_data_service import twelve_data_service
                price = await twelve_data_service.get_price(symbol, "COMMODITY")
                if price and price > 0:
                    self._record_success("twelve_data")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("twelve_data")
                logger.warning(f"TwelveData failed for commodity {symbol}: {e}")
        
        # Provider 3: Alpha Vantage
        if not self._should_skip_provider("alpha_vantage"):
            try:
                from app.engine.all_markets.alpha_vantage_service import alpha_vantage_service
                price = await alpha_vantage_service.get_price(symbol, "COMMODITY")
                if price and price > 0:
                    self._record_success("alpha_vantage")
                    self._cache[cache_key] = (price, time.time())
                    return price
            except Exception as e:
                self._record_failure("alpha_vantage")
                logger.warning(f"AlphaVantage failed for commodity {symbol}: {e}")
        
        return price
    
    async def _fetch_coingecko(self, coin: str) -> float:
        """Fetch from CoinGecko free API"""
        coin_id = self._coingecko_ids.get(coin.upper(), coin.lower())
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://api.coingecko.com/api/v3/simple/price",
                params={"ids": coin_id, "vs_currencies": "usd"}
            )
            if response.status_code == 200:
                data = response.json()
                return data.get(coin_id, {}).get("usd", 0.0)
        return 0.0
    
    async def _fetch_cryptocompare(self, coin: str) -> float:
        """Fetch from CryptoCompare free API"""
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"https://min-api.cryptocompare.com/data/price",
                params={"fsym": coin.upper(), "tsyms": "USD"}
            )
            if response.status_code == 200:
                data = response.json()
                return data.get("USD", 0.0)
        return 0.0
    
    async def _fetch_finnhub(self, symbol: str) -> float:
        """Fetch from Finnhub API (Requires Key)"""
        from app.core.settings_manager import settings
        api_key = settings.get("exchanges", "finnhub").get("api_key")
        
        if not api_key:
            return 0.0
            
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://finnhub.io/api/v1/quote",
                params={"symbol": symbol.upper(), "token": api_key}
            )
            if response.status_code == 200:
                data = response.json()
                return float(data.get("c", 0.0)) # 'c' is Current Price
        return 0.0

    async def _fetch_exchangerate(self, pair: str) -> float:
        """Fetch from ExchangeRate-API (free tier)"""
        # Parse pair like EURUSD -> EUR, USD
        base = pair[:3]
        quote = pair[3:6]
        
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"https://open.er-api.com/v6/latest/{base}"
            )
            if response.status_code == 200:
                data = response.json()
                return data.get("rates", {}).get(quote, 0.0)
        return 0.0
    
    async def get_price(self, symbol: str, asset_class: str = None) -> float:
        """
        Universal price getter with auto-detection and failover.
        """
        symbol = symbol.upper()
        
        # Auto-detect asset class if not provided
        if not asset_class:
            if "/" in symbol or symbol in ["BTC", "ETH", "SOL", "XRP"]:
                asset_class = "CRYPTO"
            elif symbol in ["XAUUSD", "XAGUSD", "GOLD", "SILVER", "OIL"]:
                asset_class = "COMMODITY"
            elif len(symbol) == 6 and symbol[:3] in ["EUR", "USD", "GBP", "JPY", "AUD"]:
                asset_class = "FOREX"
            else:
                asset_class = "EQUITY"
        
        if asset_class == "CRYPTO":
            return await self.get_crypto_price(symbol)
        elif asset_class == "FOREX":
            return await self.get_forex_price(symbol)
        elif asset_class == "COMMODITY":
            return await self.get_commodity_price(symbol)
        else:
            return await self.get_stock_price(symbol)
    
    def get_provider_status(self) -> Dict:
        """Returns health status of all providers"""
        return {
            provider: {
                "failures": count,
                "status": "healthy" if count < self._max_failures else "degraded"
            }
            for provider, count in self._provider_failures.items()
        }
    
    def reset_provider(self, provider: str):
        """Manually reset a provider's failure count"""
        self._provider_failures[provider] = 0

# Singleton
multi_provider_price = MultiProviderPriceService()
