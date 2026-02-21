import logging
import asyncio
import time
import pandas as pd
from typing import Dict, List, Optional
from app.core.settings_manager import settings

logger = logging.getLogger("AlpacaStocks")

# Try to import alpaca-trade-api
try:
    import alpaca_trade_api as tradeapi
    ALPACA_AVAILABLE = True
except ImportError:
    ALPACA_AVAILABLE = False
    logger.warning("alpaca-trade-api not installed. Alpaca integration unavailable.")


class AlpacaService:
    """
    Connects to Alpaca Markets (Commission Free Stocks).
    Handles equities data and execution.
    Loads credentials from settings_manager for security.
    """
    
    def __init__(self):
        self.api = None
        self.connected = False
        self._load_credentials()
    
    def _load_credentials(self):
        """Load Alpaca credentials from settings manager."""
        try:
            alpaca_config = settings.get("exchanges", "alpaca") or {}
            
            self.api_key = alpaca_config.get("api_key", "")
            self.secret_key = alpaca_config.get("secret", "")
            self.is_paper = alpaca_config.get("paper", True)
            self.enabled = alpaca_config.get("enabled", False)
            
            # Set base URL based on paper/live mode
            if self.is_paper:
                self.base_url = "https://paper-api.alpaca.markets"
            else:
                self.base_url = "https://api.alpaca.markets"
            
            # Initialize API if credentials exist
            if ALPACA_AVAILABLE and self.api_key and self.secret_key and self.enabled:
                try:
                    self.api = tradeapi.REST(
                        self.api_key, 
                        self.secret_key, 
                        self.base_url, 
                        api_version='v2'
                    )
                    self.connected = True
                    logger.info(f"Alpaca connected ({'Paper' if self.is_paper else 'Live'} mode)")
                except Exception as e:
                    logger.error(f"Alpaca Connection Failed: {e}")
                    self.connected = False
            else:
                if not ALPACA_AVAILABLE:
                    logger.info("Alpaca API not available (library not installed)")
                elif not self.enabled:
                    logger.info("Alpaca is disabled in settings")
                else:
                    logger.info("Alpaca credentials not configured")
                self.connected = False
                
        except Exception as e:
            logger.error(f"Error loading Alpaca config: {e}")
            self.connected = False

    def reload_credentials(self):
        """Reload credentials (call after user updates settings)."""
        self._load_credentials()

    async def get_price(self, symbol: str) -> float:
        """
        Fetches latest trade price for a stock (e.g., AAPL).
        Falls back to Yahoo Finance if Alpaca unavailable.
        """
        if not self.connected:
            # Fallback to Yahoo Finance
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                return await yahoo_service.get_price(symbol, "EQUITY")
            except Exception as e:
                logger.warning(f"Yahoo fallback failed for {symbol}: {e}")
                return 0.0
        
        try:
            loop = asyncio.get_event_loop()
            trade = await loop.run_in_executor(
                None, 
                lambda: self.api.get_latest_trade(symbol)
            )
            return float(trade.price)
        except Exception as e:
            logger.error(f"Alpaca Price Error {symbol}: {e}")
            # Fallback to Yahoo
            try:
                from app.engine.all_markets.yahoo_finance_service import yahoo_service
                return await yahoo_service.get_price(symbol, "EQUITY")
            except:
                return 0.0

    async def place_order(self, symbol: str, qty: float, side: str, order_type: str = 'market') -> Dict:
        """
        Routes an order to Alpaca.
        """
        if not self.connected:
            logger.warning(f"[SIMULATED] Alpaca not connected. Order: {side} {qty} {symbol}")
            return {
                "status": "simulated", 
                "id": f"sim_{symbol}_{side}",
                "message": "Alpaca not connected - simulated execution"
            }
            
        try:
            loop = asyncio.get_event_loop()
            order = await loop.run_in_executor(
                None, 
                lambda: self.api.submit_order(
                    symbol=symbol,
                    qty=qty,
                    side=side.lower(),
                    type=order_type,
                    time_in_force='gtc'
                )
            )
            
            logger.info(f"Alpaca Order Placed: {side} {qty} {symbol} - Status: {order.status}")
            return {
                "status": order.status, 
                "id": order.id,
                "symbol": symbol,
                "qty": qty,
                "side": side
            }
        except Exception as e:
            logger.error(f"Alpaca Order Failed: {e}")
            return {"status": "failed", "error": str(e)}

    async def get_account(self) -> Dict:
        """Get account information."""
        if not self.connected: 
            return {
                "equity": 0, 
                "buying_power": 0,
                "status": "disconnected",
                "connected": False
            }
        
        try:
            loop = asyncio.get_event_loop()
            account = await loop.run_in_executor(None, self.api.get_account)
            return {
                "equity": float(account.equity),
                "buying_power": float(account.buying_power),
                "status": account.status,
                "connected": True
            }
        except Exception as e:
            logger.error(f"Alpaca account fetch failed: {e}")
            return {"equity": 0, "buying_power": 0, "status": "error", "connected": False}

    async def get_positions(self) -> List[Dict]:
        """Get all open positions."""
        if not self.connected:
            return []
        
        try:
            loop = asyncio.get_event_loop()
            positions = await loop.run_in_executor(None, self.api.list_positions)
            return [
                {
                    "symbol": p.symbol,
                    "qty": float(p.qty),
                    "avg_entry_price": float(p.avg_entry_price),
                    "market_value": float(p.market_value),
                    "unrealized_pl": float(p.unrealized_pl),
                    "unrealized_plpc": float(p.unrealized_plpc)
                }
                for p in positions
            ]
        except Exception as e:
            logger.error(f"Alpaca positions fetch failed: {e}")
            return []

    async def close_position(self, symbol: str) -> Dict:
        """Close a specific position."""
        if not self.connected:
            return {"status": "failed", "error": "Not connected"}
        
        try:
            loop = asyncio.get_event_loop()
            result = await loop.run_in_executor(
                None,
                lambda: self.api.close_position(symbol)
            )
            return {"status": "closed", "symbol": symbol}
        except Exception as e:
            logger.error(f"Failed to close position {symbol}: {e}")
            return {"status": "failed", "error": str(e)}

    # ------------------------------------------------------------------
    # OHLCV via Alpaca Bars API
    # ------------------------------------------------------------------
    _TF_MAP = {
        "1m": "1Min", "5m": "5Min", "15m": "15Min", "30m": "30Min",
        "1h": "1Hour", "4h": "4Hour", "1d": "1Day", "1w": "1Week",
    }

    async def get_ohlcv(self, symbol: str, timeframe: str = "15m",
                        limit: int = 100) -> pd.DataFrame:
        """
        Fetch stock OHLCV bars from Alpaca Data API.
        Works for US equities. Returns standard columns:
        timestamp, open, high, low, close, volume
        """
        if not self.connected:
            return pd.DataFrame()

        alpaca_tf = self._TF_MAP.get(timeframe, "15Min")
        symbol = symbol.upper()

        try:
            from datetime import datetime, timedelta

            loop = asyncio.get_event_loop()

            def _fetch_bars():
                try:
                    bars = self.api.get_bars(
                        symbol,
                        alpaca_tf,
                        limit=limit,
                    )
                    rows = []
                    for bar in bars:
                        rows.append({
                            "timestamp": bar.t,
                            "open": float(bar.o),
                            "high": float(bar.h),
                            "low": float(bar.l),
                            "close": float(bar.c),
                            "volume": float(bar.v),
                        })
                    return rows
                except Exception as e:
                    logger.warning(f"Alpaca bars error for {symbol}: {e}")
                    return []

            rows = await loop.run_in_executor(None, _fetch_bars)

            if not rows:
                return pd.DataFrame()

            df = pd.DataFrame(rows)
            df["timestamp"] = pd.to_datetime(df["timestamp"])
            df = df.sort_values("timestamp").reset_index(drop=True)
            df = df.tail(limit).reset_index(drop=True)
            logger.info(f"Alpaca OHLCV: {symbol} {timeframe} -> {len(df)} bars")
            return df

        except Exception as e:
            logger.warning(f"Alpaca get_ohlcv failed for {symbol}: {e}")
            return pd.DataFrame()


alpaca_service = AlpacaService()
