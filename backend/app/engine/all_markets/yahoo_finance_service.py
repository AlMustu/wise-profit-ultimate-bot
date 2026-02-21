"""
Yahoo Finance Service - Free price data for stocks and forex.
No API key required. Uses yfinance library.
"""
import logging
import asyncio
from typing import Dict, Optional

logger = logging.getLogger("YahooFinance")

class YahooFinanceService:
    """
    Free price data provider using Yahoo Finance.
    Works for stocks (AAPL, NVDA), forex (EURUSD=X), and commodities (GC=F for gold).
    """
    
    def __init__(self):
        self._cache: Dict[str, float] = {}
        self._cache_time: Dict[str, float] = {}
        self._cache_ttl = 60  # Cache prices for 60 seconds

    def _get_session(self):
        """Let yfinance manage its own session (requires curl_cffi in newer versions).
        We do NOT pass a custom session — yfinance handles session lifecycle internally."""
        return None
        
    def _convert_symbol(self, symbol: str, asset_class: str) -> str:
        """Convert symbol to Yahoo Finance format."""
        symbol = symbol.upper()
        
        if asset_class == "FOREX":
            # EURUSD -> EURUSD=X
            if not symbol.endswith("=X"):
                return f"{symbol}=X"
            return symbol
            
        elif asset_class == "COMMODITY":
            # Map common commodity symbols
            commodity_map = {
                "XAUUSD": "GC=F",      # Gold futures
                "XAGUSD": "SI=F",      # Silver futures
                "GOLD": "GC=F",
                "SILVER": "SI=F",
                "XAU": "GC=F",
                "XAG": "SI=F",
                "OIL": "CL=F",         # Crude oil
                "WTIUSD": "CL=F",
                "BRENT": "BZ=F",
            }
            return commodity_map.get(symbol, symbol)
        
        elif asset_class == "CRYPTO":
            # BTC/USDT -> BTC-USD, ALGO/USDT -> ALGO-USD
            base = symbol.split("/")[0] if "/" in symbol else symbol
            return f"{base}-USD"
            
        # Stocks - use as-is
        return symbol
    
    async def get_price(self, symbol: str, asset_class: str = "EQUITY") -> float:
        """
        Get current price for a symbol.
        
        Args:
            symbol: The ticker symbol
            asset_class: EQUITY, FOREX, or COMMODITY
            
        Returns:
            Current price as float, or 0.0 if failed
        """
        import time
        
        # Check cache first
        cache_key = f"{symbol}_{asset_class}"
        if cache_key in self._cache:
            if time.time() - self._cache_time.get(cache_key, 0) < self._cache_ttl:
                return self._cache[cache_key]
        
        yahoo_symbol = self._convert_symbol(symbol, asset_class)
        print(f"[YahooFinance] Fetching {symbol} -> {yahoo_symbol} ({asset_class})")
        
        try:
            import yfinance as yf
            
            # Run in executor to not block async loop
            loop = asyncio.get_event_loop()
            
            def fetch_price():
                print(f"[YahooFinance] Creating ticker for {yahoo_symbol}")
                ticker = yf.Ticker(yahoo_symbol)
                # Try fast_info first (faster) - use bracket notation not .get()
                try:
                    price = ticker.fast_info['lastPrice']
                    print(f"[YahooFinance] fast_info.lastPrice for {yahoo_symbol}: {price}")
                    if price and price > 0:
                        return float(price)
                except Exception as e:
                    print(f"[YahooFinance] fast_info error for {yahoo_symbol}: {e}")
                
                # Fallback to history (use 5d to handle weekends)
                try:
                    print(f"[YahooFinance] Trying history for {yahoo_symbol}")
                    hist = ticker.history(period="5d")
                    if not hist.empty:
                        price = float(hist['Close'].iloc[-1])
                        print(f"[YahooFinance] history.Close for {yahoo_symbol}: {price}")
                        return price
                    else:
                        print(f"[YahooFinance] History empty for {yahoo_symbol}")
                except Exception as e:
                    print(f"[YahooFinance] history error for {yahoo_symbol}: {e}")
                    
                return 0.0
            
            price = await asyncio.wait_for(loop.run_in_executor(None, fetch_price), timeout=15)
            
            if price > 0:
                self._cache[cache_key] = price
                self._cache_time[cache_key] = time.time()
                logger.info(f"Yahoo Finance: {symbol} ({yahoo_symbol}) = ${price:.4f}")
                return price
                
        except asyncio.TimeoutError:
            logger.warning(f"Yahoo Finance TIMEOUT for {symbol} (15s)")
        except ImportError as e:
            print(f"[YahooFinance] IMPORT ERROR: {e}")
            logger.warning("yfinance not installed. Run: pip install yfinance")
        except Exception as e:
            print(f"[YahooFinance] EXCEPTION for {symbol}: {e}")
            logger.warning(f"Yahoo Finance error for {symbol}: {e}")
            
        return 0.0
    
    async def get_24h_change(self, symbol: str, asset_class: str = "EQUITY") -> float:
        """Get 24h percentage change."""
        yahoo_symbol = self._convert_symbol(symbol, asset_class)
        
        try:
            import yfinance as yf
            
            loop = asyncio.get_event_loop()
            
            def fetch_change():
                ticker = yf.Ticker(yahoo_symbol)
                hist = ticker.history(period="2d")
                if len(hist) >= 2:
                    prev_close = float(hist['Close'].iloc[-2])
                    curr_close = float(hist['Close'].iloc[-1])
                    if prev_close > 0:
                        return ((curr_close - prev_close) / prev_close) * 100
                return 0.0
            
            return await loop.run_in_executor(None, fetch_change)
            
        except Exception as e:
            logger.warning(f"Yahoo Finance 24h change error: {e}")
            return 0.0

    async def get_price_data(self, symbol: str, asset_class: str = "EQUITY") -> Dict:
        """
        Get price AND currency for a symbol.
        Returns: {"price": float, "currency": str}
        """
        import time
        yahoo_symbol = self._convert_symbol(symbol, asset_class)
        # Check cache logic could be added here similar to get_price but get_price returns float only.
        
        try:
            import yfinance as yf
            loop = asyncio.get_event_loop()
            
            def fetch_data():
                print(f"[YahooData] Fetching {yahoo_symbol}")
                ticker = yf.Ticker(yahoo_symbol)
                data = {"price": 0.0, "currency": "USD"}
                
                # Fast Info
                try:
                    price = ticker.fast_info['lastPrice']
                    if price and float(price) > 0:
                        data["price"] = float(price)
                        
                        # Try currency separately so it doesn't break price fetch
                        try:
                            # ticker.fast_info is a dict-like object
                            curr = ticker.fast_info['currency']
                            if curr: data["currency"] = curr
                        except:
                            pass 
                        
                        return data
                except Exception as e:
                    print(f"[YahooData] fast_info failed for {yahoo_symbol}: {e}")
                
                # History fallback
                try:
                    hist = ticker.history(period="5d")
                    if not hist.empty:
                        data["price"] = float(hist['Close'].iloc[-1])
                        # Currency fallback if fast_info failed? 
                        return data
                except Exception as e:
                    print(f"[YahooData] history failed for {yahoo_symbol}: {e}")
                    
                return data

            return await loop.run_in_executor(None, fetch_data)
            
        except Exception as e:
            logger.warning(f"Yahoo Data Error: {e}")
            return {"price": 0.0, "currency": "USD"}

    async def get_ohlcv(self, symbol: str, asset_class: str = "EQUITY",
                        timeframe: str = "15m", limit: int = 100):
        """
        Fetch OHLCV data via yfinance.
        Returns pandas DataFrame with columns: timestamp, open, high, low, close, volume.

        Supported timeframes: 1m, 5m, 15m, 1h, 4h, 1d, 1w
        """
        import pandas as pd

        yahoo_symbol = self._convert_symbol(symbol, asset_class)

        # Map our timeframe strings to yfinance interval + period
        tf_map = {
            "1m":  {"interval": "1m",  "period": "1d"},
            "5m":  {"interval": "5m",  "period": "5d"},
            "15m": {"interval": "15m", "period": "5d"},
            "30m": {"interval": "30m", "period": "5d"},
            "1h":  {"interval": "1h",  "period": "30d"},
            "4h":  {"interval": "1h",  "period": "60d"},   # yfinance has no 4h; fetch 1h and resample
            "1d":  {"interval": "1d",  "period": "6mo"},
            "1w":  {"interval": "1wk", "period": "2y"},
        }

        cfg = tf_map.get(timeframe, {"interval": "15m", "period": "5d"})
        resample_4h = (timeframe == "4h")

        try:
            import yfinance as yf
            loop = asyncio.get_event_loop()

            def _fetch():
                ticker = yf.Ticker(yahoo_symbol)
                hist = ticker.history(period=cfg["period"], interval=cfg["interval"])
                if hist is None or hist.empty:
                    return pd.DataFrame()

                # Standardise column names
                hist = hist.rename(columns={
                    "Open": "open", "High": "high", "Low": "low",
                    "Close": "close", "Volume": "volume"
                })
                hist["timestamp"] = hist.index

                if resample_4h:
                    hist = hist.set_index("timestamp")
                    hist = hist.resample("4h").agg({
                        "open": "first", "high": "max",
                        "low": "min", "close": "last", "volume": "sum"
                    }).dropna()
                    hist["timestamp"] = hist.index

                df = hist[["timestamp", "open", "high", "low", "close", "volume"]].copy()
                df = df.dropna().tail(limit).reset_index(drop=True)
                return df

            df = await asyncio.wait_for(loop.run_in_executor(None, _fetch), timeout=20)
            if not df.empty:
                logger.info(f"Yahoo OHLCV: {symbol} ({yahoo_symbol}) {timeframe} -> {len(df)} bars")
            return df

        except asyncio.TimeoutError:
            logger.warning(f"Yahoo OHLCV TIMEOUT for {symbol} (20s)")
            return pd.DataFrame()
        except ImportError:
            logger.warning("yfinance not installed. Run: pip install yfinance")
            return pd.DataFrame()
        except Exception as e:
            logger.warning(f"Yahoo OHLCV error for {symbol}: {e}")
            return pd.DataFrame()


# Singleton
yahoo_service = YahooFinanceService()
