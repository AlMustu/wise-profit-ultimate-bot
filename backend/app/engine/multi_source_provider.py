"""
Multi-Source Data Provider
==========================
Resilient data fetching with automatic fallback across multiple providers.
Ensures the bot never fails due to a single API being down.

Data Sources:
- Market Cap Data: CoinGecko, CoinCap, CoinPaprika, CoinRanking
- Price/OHLCV Data: Binance, KuCoin, Bybit, OKX, Gate.io, MEXC, Kraken
- News/Sentiment: Multiple aggregators
"""

import aiohttp
import asyncio
import ccxt.async_support as ccxt
import pandas as pd
import logging
import re
import time
from typing import Dict, List, Optional, Tuple
from datetime import datetime, timedelta
import json

logger = logging.getLogger("MultiSourceProvider")

# ---------------------------------------------------------------------------
# Symbol validation – filters out junk / untradeable tokens from API results
# ---------------------------------------------------------------------------
_STABLECOIN_BLOCKLIST = frozenset([
    'USDT', 'USDC', 'DAI', 'BUSD', 'TUSD', 'USDP', 'FDUSD',
    'USDD', 'USDE', 'USDS', 'GUSD', 'FRAX', 'LUSD', 'SUSD',
    'PYUSD', 'CRVUSD', 'USD1', 'USDJ', 'USTC', 'CUSD', 'EUSD',
])

# Regex: only uppercase letters + digits, 2-10 chars (covers BTC, DOGE, SHIB etc.)
_VALID_SYMBOL_RE = re.compile(r'^[A-Z][A-Z0-9]{1,9}$')


def _is_valid_crypto_symbol(raw_symbol: str) -> bool:
    """Return True if *raw_symbol* looks like a real, tradeable ticker."""
    sym = raw_symbol.strip().upper()
    if sym in _STABLECOIN_BLOCKLIST:
        return False
    if not _VALID_SYMBOL_RE.match(sym):
        # Catches underscores (FIGR_HELOC), spaces, dashes, unicode, etc.
        return False
    return True


def _is_net_error(exc: Exception) -> bool:
    """Check if an exception indicates a network-level failure."""
    if isinstance(exc, (ccxt.NetworkError, ccxt.ExchangeNotAvailable, ccxt.RequestTimeout)):
        return True
    if isinstance(exc, (aiohttp.ClientConnectorError, aiohttp.ClientOSError,
                        aiohttp.ServerDisconnectedError, asyncio.TimeoutError,
                        ConnectionError, OSError)):
        return True
    msg = str(exc).lower()
    return any(s in msg for s in (
        'dns', 'cannot connect', 'unreachable', 'getaddrinfo', 'ssl:default',
        'connecttimeouterror', 'serverdisconnected', 'name or service not known',
    ))


class MultiSourceDataProvider:
    """
    Unified data provider with automatic failover across multiple sources.
    """
    _instance = None
    
    # Market Data API Endpoints (Free Tier Compatible)
    MARKET_DATA_SOURCES = [
        {
            "name": "CoinGecko",
            "base_url": "https://api.coingecko.com/api/v3",
            "top_coins_endpoint": "/coins/markets",
            "top_coins_params": lambda limit: {
                "vs_currency": "usd",
                "order": "market_cap_desc",
                "per_page": str(limit),
                "page": "1",
                "sparkline": "false"
            },
            "parse_top_coins": lambda data: [
                {"symbol": f"{coin['symbol'].upper()}/USDT", "id": coin['id'], 
                 "name": coin['name'], "market_cap": coin.get('market_cap', 0),
                 "price": coin.get('current_price', 0), "volume": coin.get('total_volume', 0),
                 "change_24h": coin.get('price_change_percentage_24h', 0)}
                for coin in data if _is_valid_crypto_symbol(coin.get('symbol', ''))
            ]
        },
        {
            "name": "CoinCap",
            "base_url": "https://api.coincap.io/v2",
            "top_coins_endpoint": "/assets",
            "top_coins_params": lambda limit: {"limit": str(limit)},
            "parse_top_coins": lambda data: [
                {"symbol": f"{coin['symbol'].upper()}/USDT", "id": coin['id'],
                 "name": coin['name'], "market_cap": float(coin.get('marketCapUsd', 0) or 0),
                 "price": float(coin.get('priceUsd', 0) or 0), "volume": float(coin.get('volumeUsd24Hr', 0) or 0),
                 "change_24h": float(coin.get('changePercent24Hr', 0) or 0)}
                for coin in data.get('data', []) if _is_valid_crypto_symbol(coin.get('symbol', ''))
            ]
        },
        {
            "name": "CoinPaprika",
            "base_url": "https://api.coinpaprika.com/v1",
            "top_coins_endpoint": "/tickers",
            "top_coins_params": lambda limit: {},  # No limit param, we slice
            "parse_top_coins": lambda data: [
                {"symbol": f"{coin['symbol'].upper()}/USDT", "id": coin['id'],
                 "name": coin['name'], "market_cap": coin.get('quotes', {}).get('USD', {}).get('market_cap', 0),
                 "price": coin.get('quotes', {}).get('USD', {}).get('price', 0),
                 "volume": coin.get('quotes', {}).get('USD', {}).get('volume_24h', 0),
                 "change_24h": coin.get('quotes', {}).get('USD', {}).get('percent_change_24h', 0)}
                for coin in data[:250] if _is_valid_crypto_symbol(coin.get('symbol', ''))
            ]
        }
    ]
    
    # Exchange Priority for OHLCV/Ticker Data
    EXCHANGE_PRIORITY = [
        'binance', 'kucoin', 'bybit', 'okx', 'gate', 'mexc', 'kraken', 'bitget', 'huobi'
    ]
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance.initialized = False
        return cls._instance
    
    def __init__(self):
        if self.initialized:
            return
        self.session: Optional[aiohttp.ClientSession] = None
        self.initialized = True
        
        # Cache for top coins (refresh every 15 minutes)
        self._top_coins_cache: List[Dict] = []
        self._top_coins_cache_time: Optional[datetime] = None
        self._cache_duration = timedelta(minutes=15)
        
        # Exchange instances cache
        self._exchange_instances: Dict[str, ccxt.Exchange] = {}
        
        # Track which sources are healthy
        self._source_health: Dict[str, bool] = {}
        
        # Circuit breaker for exchange calls when network is down
        self._net_failures = 0
        self._circuit_open_until = 0.0
        self._CB_THRESHOLD = 3
        self._CB_COOLDOWN = 60  # seconds
        
    async def get_session(self) -> aiohttp.ClientSession:
        if self.session is None or self.session.closed:
            timeout = aiohttp.ClientTimeout(total=15)
            self.session = aiohttp.ClientSession(timeout=timeout)
        return self.session
    
    async def close(self):
        """Clean up all connections."""
        if self.session and not self.session.closed:
            await self.session.close()
        for exchange in self._exchange_instances.values():
            try:
                await exchange.close()
            except:
                pass
        self._exchange_instances.clear()
        
    async def _get_exchange(self, name: str) -> Optional[ccxt.Exchange]:
        """Get or create exchange instance with connection pooling."""
        if name in self._exchange_instances:
            return self._exchange_instances[name]
        
        try:
            exchange_class = getattr(ccxt, name)
            config = {'enableRateLimit': True}
            
            if name == 'binance':
                config['options'] = {'adjustForTimeDifference': True, 'recvWindow': 60000}
            
            exchange = exchange_class(config)
            self._exchange_instances[name] = exchange
            return exchange
        except Exception as e:
            logger.debug(f"Failed to create exchange {name}: {e}")
            return None
            
    # =========================================================================
    # TOP COINS BY MARKET CAP - Multi-Source with Fallback
    # =========================================================================
    
    async def get_top_coins_by_market_cap(self, limit: int = 200) -> List[Dict]:
        """
        Fetch top coins by market cap with automatic failover.
        Returns list of dicts: [{symbol, id, name, market_cap, price, volume, change_24h}, ...]
        """
        # Check cache first
        if self._is_cache_valid():
            return self._top_coins_cache[:limit]
        
        session = await self.get_session()
        
        for source in self.MARKET_DATA_SOURCES:
            source_name = source["name"]
            try:
                url = f"{source['base_url']}{source['top_coins_endpoint']}"
                params = source['top_coins_params'](limit)
                
                async with session.get(url, params=params) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        coins = source['parse_top_coins'](data)
                        
                        # ── Secondary validation pass ──
                        before_count = len(coins) if coins else 0
                        if coins:
                            validated = []
                            for c in coins:
                                raw = c.get('symbol', '')
                                base = raw.split('/')[0] if '/' in raw else raw
                                if _is_valid_crypto_symbol(base):
                                    validated.append(c)
                                else:
                                    logger.debug(f"⛔ Rejected invalid symbol: {raw}")
                            coins = validated
                            if before_count != len(coins):
                                logger.info(f"🔎 Filtered {before_count - len(coins)} invalid symbols from {source_name}")
                        
                        if coins and len(coins) >= 10:  # Sanity check
                            self._top_coins_cache = coins
                            self._top_coins_cache_time = datetime.utcnow()
                            self._source_health[source_name] = True
                            logger.info(f"✅ Fetched {len(coins)} coins from {source_name}")
                            return coins[:limit]
                    elif resp.status == 429:
                        logger.warning(f"⚠️ {source_name} rate limited, trying next source...")
                        self._source_health[source_name] = False
                    else:
                        logger.warning(f"⚠️ {source_name} returned {resp.status}, trying next...")
                        self._source_health[source_name] = False
                        
            except asyncio.TimeoutError:
                logger.warning(f"⚠️ {source_name} timeout, trying next source...")
                self._source_health[source_name] = False
            except Exception as e:
                logger.warning(f"⚠️ {source_name} failed: {e}, trying next source...")
                self._source_health[source_name] = False
                
        # All sources failed - return cached or fallback
        if self._top_coins_cache:
            logger.warning("All market data sources failed, using cached data")
            return self._top_coins_cache[:limit]
            
        logger.error("All market data sources failed, using hardcoded fallback")
        return self._get_fallback_top_coins()
    
    def _is_cache_valid(self) -> bool:
        if not self._top_coins_cache or not self._top_coins_cache_time:
            return False
        return datetime.utcnow() - self._top_coins_cache_time < self._cache_duration
    
    def _get_fallback_top_coins(self) -> List[Dict]:
        """Hardcoded fallback for when all APIs are down."""
        fallback_symbols = [
            "BTC", "ETH", "BNB", "SOL", "XRP", "DOGE", "ADA", "AVAX", "DOT", "LINK",
            "MATIC", "LTC", "UNI", "ATOM", "ETC", "XLM", "NEAR", "APT", "INJ", "FIL",
            "ARB", "OP", "IMX", "ALGO", "VET", "ICP", "AAVE", "GRT", "MKR", "SAND",
            "MANA", "AXS", "THETA", "FTM", "KAVA", "RUNE", "CRV", "LDO", "SNX", "COMP",
            "SUSHI", "YFI", "BAL", "1INCH", "ENJ", "GALA", "CHZ", "FLOW", "ROSE", "ZIL"
        ]
        return [
            {"symbol": f"{s}/USDT", "id": s.lower(), "name": s, 
             "market_cap": 0, "price": 0, "volume": 0, "change_24h": 0}
            for s in fallback_symbols
        ]
    
    async def get_top_coin_symbols(self, limit: int = 200) -> List[str]:
        """Get just the symbols (e.g., ['BTC/USDT', 'ETH/USDT', ...])"""
        coins = await self.get_top_coins_by_market_cap(limit)
        return [coin['symbol'] for coin in coins]
    
    # =========================================================================
    # PRICE DATA - Multi-Exchange with Fallback
    # =========================================================================
    
    async def get_ticker(self, symbol: str) -> Optional[Dict]:
        """
        Get ticker data with automatic exchange fallover.
        """
        # Circuit breaker: skip all exchanges if network is known to be down
        if self._circuit_open_until > 0 and time.time() < self._circuit_open_until:
            return None
        elif self._circuit_open_until > 0:
            self._circuit_open_until = 0.0
            self._net_failures = 0

        for exchange_name in self.EXCHANGE_PRIORITY:
            if self._circuit_open_until > 0:
                break
            try:
                exchange = await self._get_exchange(exchange_name)
                if not exchange:
                    continue
                    
                ticker = await exchange.fetch_ticker(symbol)
                if ticker and ticker.get('last'):
                    self._net_failures = 0
                    return {
                        'symbol': symbol,
                        'price': ticker['last'],
                        'high': ticker.get('high'),
                        'low': ticker.get('low'),
                        'volume': ticker.get('baseVolume', 0),
                        'change_24h': ticker.get('percentage', 0),
                        'source': exchange_name
                    }
            except Exception as e:
                logger.debug(f"Ticker {symbol} failed on {exchange_name}: {e}")
                if _is_net_error(e):
                    self._net_failures += 1
                    if self._net_failures >= self._CB_THRESHOLD:
                        self._circuit_open_until = time.time() + self._CB_COOLDOWN
                        logger.warning(f"\U0001F6D1 MultiSource circuit breaker OPEN for {self._CB_COOLDOWN}s")
                        break
                continue
                
        return None
    
    async def get_current_price(self, symbol: str) -> float:
        """Get just the current price."""
        ticker = await self.get_ticker(symbol)
        return ticker['price'] if ticker else 0.0
    
    async def get_ohlcv(self, symbol: str, timeframe: str = "1h", limit: int = 100) -> pd.DataFrame:
        """
        Get OHLCV data with automatic exchange fallover.
        """
        # Circuit breaker check
        if self._circuit_open_until > 0 and time.time() < self._circuit_open_until:
            return pd.DataFrame()
        elif self._circuit_open_until > 0:
            self._circuit_open_until = 0.0
            self._net_failures = 0

        for exchange_name in self.EXCHANGE_PRIORITY:
            if self._circuit_open_until > 0:
                break
            try:
                exchange = await self._get_exchange(exchange_name)
                if not exchange:
                    continue
                
                ohlcv = await exchange.fetch_ohlcv(symbol, timeframe, limit=limit)
                if ohlcv and len(ohlcv) > 10:
                    df = pd.DataFrame(ohlcv, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
                    df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
                    df['source'] = exchange_name
                    self._net_failures = 0
                    return df
                    
            except Exception as e:
                logger.debug(f"OHLCV {symbol} failed on {exchange_name}: {e}")
                if _is_net_error(e):
                    self._net_failures += 1
                    if self._net_failures >= self._CB_THRESHOLD:
                        self._circuit_open_until = time.time() + self._CB_COOLDOWN
                        logger.warning(f"\U0001F6D1 MultiSource circuit breaker OPEN for {self._CB_COOLDOWN}s")
                        break
                continue
                
        return pd.DataFrame()
    
    async def get_orderbook(self, symbol: str, limit: int = 20) -> Optional[Dict]:
        """
        Get orderbook with automatic exchange fallover.
        """
        if self._circuit_open_until > 0 and time.time() < self._circuit_open_until:
            return None

        for exchange_name in self.EXCHANGE_PRIORITY:
            try:
                exchange = await self._get_exchange(exchange_name)
                if not exchange:
                    continue
                    
                orderbook = await exchange.fetch_order_book(symbol, limit)
                if orderbook and orderbook.get('bids') and orderbook.get('asks'):
                    orderbook['source'] = exchange_name
                    self._net_failures = 0
                    return orderbook
                    
            except Exception as e:
                logger.debug(f"Orderbook {symbol} failed on {exchange_name}: {e}")
                continue
                
        return None
    
    # =========================================================================
    # BATCH OPERATIONS - Efficient Multi-Symbol Fetching
    # =========================================================================
    
    async def get_multiple_tickers(self, symbols: List[str]) -> Dict[str, Dict]:
        """
        Fetch tickers for multiple symbols efficiently.
        Uses asyncio.gather for parallelism with rate limiting.
        """
        results = {}
        
        # Process in batches to avoid overwhelming APIs
        batch_size = 10
        for i in range(0, len(symbols), batch_size):
            batch = symbols[i:i+batch_size]
            tasks = [self.get_ticker(sym) for sym in batch]
            batch_results = await asyncio.gather(*tasks, return_exceptions=True)
            
            for sym, result in zip(batch, batch_results):
                if isinstance(result, dict):
                    results[sym] = result
                    
            # Small delay between batches
            if i + batch_size < len(symbols):
                await asyncio.sleep(0.5)
                
        return results
    
    async def get_multiple_ohlcv(self, symbols: List[str], timeframe: str = "1h", limit: int = 100) -> Dict[str, pd.DataFrame]:
        """
        Fetch OHLCV for multiple symbols efficiently.
        """
        results = {}
        
        batch_size = 5  # Smaller batches for OHLCV (more data)
        for i in range(0, len(symbols), batch_size):
            batch = symbols[i:i+batch_size]
            tasks = [self.get_ohlcv(sym, timeframe, limit) for sym in batch]
            batch_results = await asyncio.gather(*tasks, return_exceptions=True)
            
            for sym, result in zip(batch, batch_results):
                if isinstance(result, pd.DataFrame) and not result.empty:
                    results[sym] = result
                    
            if i + batch_size < len(symbols):
                await asyncio.sleep(1.0)  # Longer delay for OHLCV
                
        return results
    
    # =========================================================================
    # HEALTH CHECK & STATUS
    # =========================================================================
    
    async def check_all_sources_health(self) -> Dict[str, bool]:
        """
        Check health of all data sources.
        """
        health = {}
        session = await self.get_session()
        
        # Check market data sources
        for source in self.MARKET_DATA_SOURCES:
            try:
                url = f"{source['base_url']}/ping" if 'coingecko' in source['base_url'].lower() else source['base_url']
                async with session.get(url, timeout=aiohttp.ClientTimeout(total=5)) as resp:
                    health[source['name']] = resp.status == 200
            except:
                health[source['name']] = False
                
        # Check exchanges
        for exchange_name in self.EXCHANGE_PRIORITY[:5]:  # Check top 5
            try:
                exchange = await self._get_exchange(exchange_name)
                if exchange:
                    await exchange.load_markets()
                    health[f"Exchange:{exchange_name}"] = True
                else:
                    health[f"Exchange:{exchange_name}"] = False
            except:
                health[f"Exchange:{exchange_name}"] = False
                
        return health
    
    def get_status(self) -> Dict:
        """Get provider status summary."""
        return {
            "cache_valid": self._is_cache_valid(),
            "cached_coins": len(self._top_coins_cache),
            "active_exchanges": len(self._exchange_instances),
            "source_health": self._source_health
        }


# Singleton Instance
multi_source_provider = MultiSourceDataProvider()
