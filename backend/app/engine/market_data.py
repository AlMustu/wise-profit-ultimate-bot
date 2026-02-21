from typing import Dict, List, Optional
import logging
import pandas as pd
from datetime import datetime

logger = logging.getLogger("MarketDataService")

class MarketDataService:
    """
    Unified Market Data Service - Routes to appropriate data provider.
    Supports: Crypto (CCXT), Forex/Metals (Yahoo/MT5), Stocks (Yahoo/Alpaca)
    """
    
    def __init__(self):
        self.sources = {}
        self._price_cache = {}
        self._cache_ttl = 5  # Cache TTL in seconds
        
    def _resolve_asset_class(self, symbol: str) -> str:
        """Determine asset class from symbol format."""
        symbol_upper = symbol.upper()
        
        # Crypto: Contains / or known crypto pairs
        if "/" in symbol or symbol_upper.endswith("USDT") or symbol_upper.endswith("USD"):
            if symbol_upper in ["XAUUSD", "XAGUSD", "EURUSD", "GBPUSD", "USDJPY"]:
                pass  # Fall through to forex/metals check
            else:
                return "CRYPTO"
        
        # Forex/Metals
        forex_pairs = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "NZDUSD", "USDCHF"]
        metals = ["XAUUSD", "XAGUSD", "GOLD", "SILVER"]
        if symbol_upper in forex_pairs or symbol_upper in metals:
            return "FOREX"
            
        # Default to Equity
        return "EQUITY"

    async def get_price(self, symbol: str, broker: str = "binance") -> float:
        """
        Get real-time price for a symbol from the appropriate source.
        Uses multi-provider fallback for resilience.
        """
        try:
            # Use Universal Adapter for routing
            from app.engine.macro.universal_adapter import universal_adapter
            price = await universal_adapter.get_price(symbol)
            if price and price > 0:
                logger.debug(f"Price for {symbol}: ${price:.4f}")
                return price
        except Exception as e:
            logger.warning(f"Universal adapter failed for {symbol}: {e}")
        
        # Direct fallback based on asset class
        asset_class = self._resolve_asset_class(symbol)
        
        if asset_class == "CRYPTO":
            try:
                from app.engine.crypto_exchange import crypto_service
                price = await crypto_service.get_current_price(symbol)
                if price and price > 0:
                    return price
            except Exception as e:
                logger.warning(f"Crypto exchange failed for {symbol}: {e}")
        
        elif asset_class in ["FOREX", "EQUITY"]:
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                price = await yahoo_service.get_price(symbol, asset_class)
                if price and price > 0:
                    return price
            except Exception as e:
                logger.warning(f"Yahoo Finance failed for {symbol}: {e}")
        
        logger.error(f"All price sources failed for {symbol}")
        return 0.0

    async def get_candles(self, symbol: str, timeframe: str = "1h", broker: str = "binance", limit: int = 100) -> List[Dict]:
        """
        Get OHLCV candles from the appropriate data source.
        Returns list of dicts with: time, open, high, low, close, volume
        """
        asset_class = self._resolve_asset_class(symbol)
        
        # CRYPTO: Use CCXT
        if asset_class == "CRYPTO":
            try:
                from app.engine.crypto_exchange import crypto_service
                df = await crypto_service.get_ohlcv(symbol, timeframe, limit)
                if not df.empty:
                    candles = df.to_dict('records')
                    # Convert timestamp to ISO string
                    for c in candles:
                        if isinstance(c.get('timestamp'), pd.Timestamp):
                            c['time'] = c['timestamp'].isoformat()
                        else:
                            c['time'] = str(c.get('timestamp', ''))
                    return candles
            except Exception as e:
                logger.warning(f"CCXT candle fetch failed for {symbol}: {e}")
        
        # FOREX/METALS: Try MT5, fallback to Yahoo
        elif asset_class == "FOREX":
            try:
                from app.engine.all_markets.mt5_service import mt5_service
                data = await mt5_service.get_historical_data(symbol, timeframe, limit)
                if data:
                    return data
            except Exception as e:
                logger.debug(f"MT5 failed for {symbol}: {e}")
            
            # Yahoo Finance fallback
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                df = await yahoo_service.get_ohlcv(symbol, timeframe, limit)
                if df is not None and not df.empty:
                    return df.to_dict('records')
            except Exception as e:
                logger.warning(f"Yahoo candle fetch failed for {symbol}: {e}")
        
        # EQUITY: Yahoo Finance
        else:
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                df = await yahoo_service.get_ohlcv(symbol, timeframe, limit)
                if df is not None and not df.empty:
                    return df.to_dict('records')
            except Exception as e:
                logger.warning(f"Yahoo candle fetch failed for {symbol}: {e}")
        
        logger.warning(f"No candle data available for {symbol}")
        return []
    
    async def get_ohlcv_dataframe(self, symbol: str, timeframe: str = "1h", limit: int = 100) -> pd.DataFrame:
        """
        Get OHLCV data as pandas DataFrame for technical analysis.
        """
        candles = await self.get_candles(symbol, timeframe, limit=limit)
        if candles:
            df = pd.DataFrame(candles)
            # Standardize column names
            column_map = {
                'time': 'timestamp',
                'Time': 'timestamp',
                'Open': 'open',
                'High': 'high',
                'Low': 'low',
                'Close': 'close',
                'Volume': 'volume'
            }
            df.rename(columns=column_map, inplace=True)
            return df
        return pd.DataFrame()

    async def get_multi_timeframe_data(self, symbol: str, timeframes: List[str] = ["5m", "1h", "4h"]) -> Dict[str, pd.DataFrame]:
        """
        Fetch data across multiple timeframes for MTF analysis.
        """
        result = {}
        for tf in timeframes:
            df = await self.get_ohlcv_dataframe(symbol, tf)
            if not df.empty:
                result[tf] = df
        return result

market_service = MarketDataService()
