import ccxt.async_support as ccxt
from typing import Dict, List, Optional
import pandas as pd
from datetime import datetime
import logging
import asyncio
import time
import aiohttp

logger = logging.getLogger("CryptoExchange")

# Priority list of exchanges for fallback (ordered by reliability/volume)
EXCHANGE_FALLBACK_ORDER = [
    'binance', 'kucoin', 'bybit', 'okx', 'gate', 'mexc', 
    'kraken', 'bitget', 'huobi', 'coinbase', 'bitstamp'
]

# Network-level errors that indicate no connectivity (DNS, TCP, SSL handshake)
_NETWORK_ERROR_STRINGS = [
    'could not contact dns',
    'name or service not known',
    'getaddrinfo failed',
    'cannot connect to host',
    'network is unreachable',
    'connection refused',
    'connecttimeouterror',
    'serverdisconnectederror',
    'nodename nor servname',
    'temporary failure in name resolution',
    'no address associated',
    'ssl:default',
]

def _is_network_error(exc: Exception) -> bool:
    """Check if an exception indicates a network-level failure (not exchange logic)."""
    # Check ccxt exception hierarchy first
    if isinstance(exc, (ccxt.NetworkError, ccxt.ExchangeNotAvailable, ccxt.RequestTimeout)):
        return True
    # Also check aiohttp-level connection errors
    if isinstance(exc, (aiohttp.ClientConnectorError, aiohttp.ClientOSError,
                        aiohttp.ServerDisconnectedError, asyncio.TimeoutError,
                        ConnectionError, OSError)):
        return True
    # Fallback: string match for wrapped messages
    msg = str(exc).lower()
    return any(s in msg for s in _NETWORK_ERROR_STRINGS)


async def _safe_close(exchange):
    """Safely close an exchange instance, suppressing errors."""
    if exchange is None:
        return
    try:
        await exchange.close()
    except Exception:
        pass


class CryptoExchangeService:
    """
    Unified crypto exchange interface using CCXT Async.
    Supports Binance, KuCoin, and other exchanges in Non-Blocking mode.
    All fallback exchanges are properly closed to prevent leaked aiohttp sessions.
    """
    
    def __init__(self, exchange_name: str = "binance", api_key: str = None, api_secret: str = None):
        self.exchange_name = exchange_name
        
        # Load params from Settings if not provided
        if not api_key or not api_secret:
            from app.core.settings_manager import settings
            exchange_config = settings.get("exchanges", exchange_name)
            if exchange_config and exchange_config.get("enabled"):
                self.api_key = api_key or exchange_config.get("api_key")
                self.api_secret = api_secret or exchange_config.get("secret")
                logger.info(f"Loaded credentials for {exchange_name}")
            else:
                 self.api_key = api_key
                 self.api_secret = api_secret
        else:
            self.api_key = api_key
            self.api_secret = api_secret

        self.exchange = None
        self._markets_loaded = False
        
        # Circuit breaker: if N consecutive calls fail with network errors,
        # skip all exchange calls for a cooldown period to avoid 550+ timeouts
        self._consecutive_net_failures = 0
        self._circuit_open_until = 0.0  # timestamp when circuit closes
        self._CIRCUIT_THRESHOLD = 3     # failures before tripping
        self._CIRCUIT_COOLDOWN = 60     # seconds to wait before retrying
        
        self._init_exchange()

    def _init_exchange(self):
        # Initialize exchange instance
        try:
            exchange_class = getattr(ccxt, self.exchange_name)
            
            # Ensure keys are clean
            clean_key = self.api_key.strip() if self.api_key else None
            clean_secret = self.api_secret.strip() if self.api_secret else None
            
            config = {
                'apiKey': clean_key,
                'secret': clean_secret,
                'enableRateLimit': True,
                'timeout': 30000,
                'options': {'defaultType': 'spot'}
            }
            
            if self.exchange_name == 'binance':
                 # Adjust options for Binance specifically to fix -1022 (Timestamp drift)
                 config['options']['adjustForTimeDifference'] = True 
                 config['options']['recvWindow'] = 60000 # Max tolerance for latency

            # Only add keys if they exist (avail errors if empty strings passed)
            if not clean_key:
                del config['apiKey']
                del config['secret']
                
            self.exchange = exchange_class(config)
        except Exception as e:
            logger.error(f"Failed to init exchange {self.exchange_name}: {e}")
        
    def _trip_circuit(self):
        """Record a network failure. Trip the circuit breaker after threshold."""
        self._consecutive_net_failures += 1
        if self._consecutive_net_failures >= self._CIRCUIT_THRESHOLD:
            # Only log + reset timer on the exact trip, not on every subsequent call
            if self._circuit_open_until <= 0 or time.time() >= self._circuit_open_until:
                self._circuit_open_until = time.time() + self._CIRCUIT_COOLDOWN
                logger.warning(
                    f"\U0001F6D1 CIRCUIT BREAKER OPEN: {self._consecutive_net_failures} consecutive network failures. "
                    f"Skipping all exchange calls for {self._CIRCUIT_COOLDOWN}s."
                )
            # Cap the counter so it doesn't grow unbounded
            self._consecutive_net_failures = self._CIRCUIT_THRESHOLD

    def _reset_circuit(self):
        """A successful call resets the circuit breaker."""
        if self._consecutive_net_failures > 0:
            logger.info("\u2705 Network restored — circuit breaker reset.")
        self._consecutive_net_failures = 0
        self._circuit_open_until = 0.0

    def _is_circuit_open(self) -> bool:
        """Check if circuit breaker is tripped (network assumed down)."""
        if self._circuit_open_until <= 0:
            return False
        if time.time() >= self._circuit_open_until:
            # Cooldown expired — allow one probe attempt
            logger.info("\U0001F50C Circuit breaker cooldown expired — probing network...")
            self._circuit_open_until = 0.0
            self._consecutive_net_failures = 0
            return False
        return True

    async def _ensure_markets(self):
        """Load markets once for the primary exchange (required before fetch_ticker etc.)."""
        if self._markets_loaded or self.exchange is None:
            return
        try:
            await self.exchange.load_markets()
            self._markets_loaded = True
            logger.info(f"Markets loaded for {self.exchange_name}")
        except Exception as e:
            logger.warning(f"Failed to load markets for {self.exchange_name}: {e}")
            self._markets_loaded = True  # prevent retry loops
            await _safe_close(self.exchange)
            self.exchange = None
            # If it was a network error, trip the circuit immediately —
            # no point trying 10 fallback exchanges if DNS is down
            if _is_network_error(e):
                self._consecutive_net_failures = self._CIRCUIT_THRESHOLD - 1
                self._trip_circuit()
                logger.info(f"Primary exchange {self.exchange_name} unreachable (network down) — circuit breaker tripped")
            else:
                logger.info(f"Primary exchange {self.exchange_name} unavailable — will try fallback exchanges")

    async def close(self):
        """Close the exchange connection."""
        await _safe_close(self.exchange)
        self.exchange = None
        self._markets_loaded = False

    def reload_config(self):
        """Reload credentials from SettingsManager and re-init exchange."""
        from app.core.settings_manager import settings
        exchange_config = settings.get("exchanges", self.exchange_name)
        if exchange_config:
            self.api_key = exchange_config.get("api_key")
            self.api_secret = exchange_config.get("secret")
            logger.info(f"Reloading credentials for {self.exchange_name}...")
            self._markets_loaded = False
            self._init_exchange()
            logger.info(f"Exchange {self.exchange_name} re-initialized.")

    async def get_ticker(self, symbol: str) -> Dict:
        """Get latest ticker data with fallback across multiple exchanges."""
        # Fast-fail if network is known to be down
        if self._is_circuit_open():
            return {}

        # Ensure markets are loaded on the primary exchange first
        await self._ensure_markets()
        try:
            if self.exchange:
                ticker = await self.exchange.fetch_ticker(symbol)
                self._reset_circuit()
                return ticker
        except Exception as e:
            logger.warning(f"Error fetching ticker for {symbol} on {self.exchange_name}: {e}")
            if _is_network_error(e):
                self._trip_circuit()
                if self._is_circuit_open():
                    return {}
        
        # Fallback to alternative exchanges — always close to prevent leaked sessions
        for exchange_name in EXCHANGE_FALLBACK_ORDER:
            if exchange_name == self.exchange_name:
                continue
            if self._is_circuit_open():
                break
            fallback = None
            try:
                exchange_class = getattr(ccxt, exchange_name)
                fallback = exchange_class({'enableRateLimit': True, 'timeout': 5000})
                ticker = await fallback.fetch_ticker(symbol)
                if ticker:
                    self._reset_circuit()
                    logger.info(f"Got ticker for {symbol} from fallback {exchange_name}")
                    return ticker
            except Exception as e2:
                logger.debug(f"Fallback {exchange_name} failed for {symbol}: {e2}")
                if _is_network_error(e2):
                    self._trip_circuit()
                    if self._is_circuit_open():
                        break
            finally:
                await _safe_close(fallback)
        return {}
    
    async def get_current_price(self, symbol: str) -> float:
        """Get current price for a symbol."""
        try:
            ticker = await self.get_ticker(symbol)
            if ticker and 'last' in ticker:
                return float(ticker['last'])
            return 0.0
        except Exception as e:
            logger.warning(f"Error fetching price for {symbol}: {e}")
            return 0.0
    
    async def get_24h_change(self, symbol: str) -> float:
        """Get 24h percentage change for a symbol."""
        try:
            ticker = await self.get_ticker(symbol)
            if ticker and 'percentage' in ticker:
                return float(ticker['percentage'] or 0)
            return 0.0
        except Exception as e:
            logger.warning(f"Error fetching 24h change for {symbol}: {e}")
            return 0.0
    
    async def get_ohlcv(self, symbol: str, timeframe: str = "1h", limit: int = 100) -> pd.DataFrame:
        """
        Get OHLCV data as pandas DataFrame (Async).
        Falls back to alternative exchanges if primary fails.
        """
        # Fast-fail if network is known to be down
        if self._is_circuit_open():
            return pd.DataFrame()

        # Ensure markets are loaded on the primary exchange first
        await self._ensure_markets()

        # Try primary exchange first
        try:
            if self.exchange:
                ohlcv = await self.exchange.fetch_ohlcv(symbol, timeframe, limit=limit)
                df = pd.DataFrame(ohlcv, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
                df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
                self._reset_circuit()
                return df
        except Exception as e:
            logger.warning(f"Error fetching OHLCV for {symbol}: {e}")
            if _is_network_error(e):
                self._trip_circuit()
                if self._is_circuit_open():
                    return pd.DataFrame()
        
        # Fallback: Try alternative exchanges — always close to prevent leaked sessions
        for exchange_name in EXCHANGE_FALLBACK_ORDER:
            if exchange_name == self.exchange_name:
                continue
            if self._is_circuit_open():
                break
            fallback = None
            try:
                exchange_class = getattr(ccxt, exchange_name)
                fallback = exchange_class({'enableRateLimit': True, 'timeout': 5000})
                ohlcv = await fallback.fetch_ohlcv(symbol, timeframe, limit=limit)
                if ohlcv:
                    df = pd.DataFrame(ohlcv, columns=['timestamp', 'open', 'high', 'low', 'close', 'volume'])
                    df['timestamp'] = pd.to_datetime(df['timestamp'], unit='ms')
                    self._reset_circuit()
                    logger.info(f"Got OHLCV for {symbol} from fallback {exchange_name}")
                    return df
            except Exception as e2:
                logger.debug(f"Fallback {exchange_name} failed for {symbol}: {e2}")
                if _is_network_error(e2):
                    self._trip_circuit()
                    if self._is_circuit_open():
                        break
            finally:
                await _safe_close(fallback)
        
        return pd.DataFrame()
    
    async def get_orderbook(self, symbol: str, limit: int = 20) -> Dict:
        """Get order book data."""
        if self._is_circuit_open():
            return {}
        await self._ensure_markets()
        try:
            if self.exchange:
                orderbook = await self.exchange.fetch_order_book(symbol, limit)
                self._reset_circuit()
                return orderbook
        except Exception as e:
            logger.warning(f"Error fetching orderbook for {symbol}: {e}")
            if _is_network_error(e):
                self._trip_circuit()
        return {}
    
    async def place_order(self, symbol: str, side: str, order_type: str, amount: float, price: float = None) -> Dict:
        """
        Place an order (Async).
        side: 'buy' or 'sell'
        order_type: 'market' or 'limit'
        """
        try:
            if order_type == 'market':
                order = await self.exchange.create_market_order(symbol, side, amount)
            else:
                order = await self.exchange.create_limit_order(symbol, side, amount, price)
            return order
        except Exception as e:
            logger.error(f"Error placing order: {e}")
            return {"error": str(e)}
    
    async def get_balance(self) -> Dict:
        """Get account balance."""
        try:
            balance = await self.exchange.fetch_balance()
            return balance
        except Exception as e:
            logger.error(f"Error fetching balance: {e}")
            return {}

# Singleton Instance — respects config exchange_priority order
def _resolve_default_exchange() -> str:
    """Pick the best default exchange from config, falling back to 'binance'."""
    try:
        from app.core.settings_manager import settings
        # Check if config has a preferred exchange priority list
        ds = settings.config.get("data_sources", {})
        priority = ds.get("exchange_priority", [])
        if priority:
            # Pick first exchange from priority that has a matching ccxt class
            for name in priority:
                if hasattr(ccxt, name):
                    return name
        # Check if binance is explicitly enabled
        ex_cfg = settings.config.get("exchanges", {}).get("binance", {})
        if ex_cfg.get("enabled", False):
            return "binance"
        # Default: use kucoin (no geo-blocking, works without API keys)
        return "kucoin"
    except Exception:
        return "kucoin"


crypto_service = CryptoExchangeService(exchange_name=_resolve_default_exchange())
