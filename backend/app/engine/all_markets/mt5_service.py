import MetaTrader5 as mt5
import logging
import asyncio
from typing import Dict, Optional, List
from datetime import datetime
from app.core.settings_manager import settings

logger = logging.getLogger("MT5Connector")

class MT5Service:
    """
    Direct Connection to MetaTrader 5 Terminal.
    Optimized for Exness, IC Markets, and other MT5 brokers.
    """
    
    def __init__(self):
        self.connected = False
        self.account_info = None
        
    def initialize(self) -> bool:
        """
        Initializes connection to the MT5 Terminal.
        User must have the terminal installed.
        """
        if not mt5.initialize():
            # Retry with explicit path if provided in settings
            mt5_config = settings.get("exchanges", "mt5")
            path = mt5_config.get("path") if mt5_config else None
            
            if path:
                if not mt5.initialize(path=path):
                    logger.warning(f"MT5 Init Failed with path {path}: {mt5.last_error()}")
                    return False
            else:
                logger.warning(f"MT5 Init Failed (Auth-Detect): {mt5.last_error()}")
                return False
            
        # Try Login if credentials exist
        mt5_config = settings.get("exchanges", "mt5")
        if mt5_config and mt5_config.get("enabled"):
            login = int(mt5_config.get("login", 0))
            password = mt5_config.get("password", "")
            server = mt5_config.get("server", "")
            
            if login and password and server:
                authorized = mt5.login(login, password=password, server=server)
                if authorized:
                    logger.info(f"MT5 Connected to {server} (Account: {login})")
                    self.connected = True
                    self.account_info = mt5.account_info()
                    return True
                else:
                    logger.error(f"MT5 Login Failed: {mt5.last_error()}")
        
        # If no login, just init (allows data fetching if terminal is already logged in)
        self.connected = True 
        return True

    async def get_price(self, symbol: str) -> float:
        """
        Fetches current Bid price.
        """
        if not self.connected: 
            if not self.initialize(): return 0.0
            
        tick = mt5.symbol_info_tick(symbol)
        if tick:
            return tick.bid
        return 0.0

    async def place_order(self, symbol: str, side: str, volume: float, sl: float = 0.0, tp: float = 0.0) -> Dict:
        """
        places a Market Order.
        """
        if not self.connected:
            if not self.initialize():
                # FALLBACK: Simulate execution if MT5 is not available (Paper Mode)
                logger.warning(f"MT5 Not Executing. Simulating {side} {symbol} (Paper)")
                return {"status": "filled", "id": f"sim_mt5_{int(datetime.now().timestamp())}", "price": 0.0, "comment": "Simulated"}
            
        order_type = mt5.ORDER_TYPE_BUY if side == "BUY" else mt5.ORDER_TYPE_SELL
        price = mt5.symbol_info_tick(symbol).ask if side == "BUY" else mt5.symbol_info_tick(symbol).bid
        
        request = {
            "action": mt5.TRADE_ACTION_DEAL,
            "symbol": symbol,
            "volume": volume,
            "type": order_type,
            "price": price,
            "sl": sl,
            "tp": tp,
            "deviation": 20,
            "magic": 123456,
            "comment": "WiseProfit AI",
            "type_time": mt5.ORDER_TIME_GTC,
            "type_filling": mt5.ORDER_FILLING_IOC,
        }
        
        # Blocking call, run in executor
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, lambda: mt5.order_send(request))
        
        if result.retcode != mt5.TRADE_RETCODE_DONE:
            logger.error(f"MT5 Order Failed: {result.comment}")
            return {"status": "failed", "error": result.comment}
            
        return {"status": "filled", "id": result.order}

    async def get_historical_data(self, symbol: str, timeframe_str: str, limit: int = 500):
        """
        Fetches OHLCV from MT5.
        """
        if not self.connected: self.initialize()
        
        # Map timeframe
        tf = mt5.TIMEFRAME_M5
        if timeframe_str == '1m': tf = mt5.TIMEFRAME_M1
        elif timeframe_str == '1h': tf = mt5.TIMEFRAME_H1
        elif timeframe_str == '4h': tf = mt5.TIMEFRAME_H4
        elif timeframe_str == '1d': tf = mt5.TIMEFRAME_D1
        
        rates = mt5.copy_rates_from_pos(symbol, tf, 0, limit)
        if rates is None: return []
        
        # Return as list of dicts consistent with other services
        data = []
        for r in rates:
            data.append({
                'time': int(r['time']), # Unix timestamp
                'open': r['open'],
                'high': r['high'],
                'low': r['low'],
                'close': r['close'],
                'volume': float(r['tick_volume'])
            })
        return data

mt5_service = MT5Service()
