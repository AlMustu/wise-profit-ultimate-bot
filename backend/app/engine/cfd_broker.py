try:
    import MetaTrader5 as mt5
    MT5_AVAILABLE = True
except Exception:
    MT5_AVAILABLE = False
    class MockMT5:
        def initialize(self, **kwargs): return False
        def last_error(self): return "MetaTrader5 module not installed"
        def login(self, **kwargs): return False
        def account_info(self): return None
        # Add constants needed
        TIMEFRAME_M1 = 1
        TIMEFRAME_M5 = 5
        TIMEFRAME_M15 = 15
        TIMEFRAME_M30 = 30
        TIMEFRAME_H1 = 60
        TIMEFRAME_H4 = 240
        TIMEFRAME_D1 = 1440
        ORDER_TYPE_BUY = 0
        ORDER_TYPE_SELL = 1
        TRADE_ACTION_DEAL = 1
        ORDER_TIME_GTC = 0
        ORDER_FILLING_IOC = 1
        TRADE_RETCODE_DONE = 10009
    mt5 = MockMT5()

import pandas as pd
from datetime import datetime
import logging
from typing import Dict, Optional, List, Any

logger = logging.getLogger("CFDBroker")

class CFDBrokerService:
    """
    Interface for MetaTrader 5 (MT5) Trading.
    Enables execution of Forex, Commodities, Indices, and Stocks.
    """

    
    def __init__(self):
        self.connected = False
        self.account_info = None

    def connect(self, login: int, password: str, server: str, path: str = None) -> bool:
        """
        Initialize MT5 connection.
        If 'path' is provided, it launches the specific MT5 terminal.
        """
        try:
            # 1. Initialize
            if path:
                initialized = mt5.initialize(path=path)
            else:
                initialized = mt5.initialize()
                
            if not initialized:
                logger.error(f"MT5 Initialization failed: {mt5.last_error()}")
                return False

            # 2. Login
            item = int(login)
            authorized = mt5.login(item, password=password, server=server)
            
            if authorized:
                self.connected = True
                self.account_info = mt5.account_info()
                logger.info(f"Connected to MT5 account: {login}")
                return True
            else:
                logger.error(f"MT5 Login failed: {mt5.last_error()}")
                return False
                
        except Exception as e:
            logger.error(f"MT5 Connection Exception: {e}")
            return False

    def get_account_summary(self) -> Dict[str, Any]:
        """Returns balance, equity, margin, etc."""
        if not self.connected:
            return {}
            
        info = mt5.account_info()
        if info:
            return {
                "balance": info.balance,
                "equity": info.equity,
                "margin": info.margin,
                "free_margin": info.margin_free,
                "leverage": info.leverage,
                "profit": info.profit,
                "currency": info.currency
            }
        return {}

    def get_market_data(self, symbol: str, timeframe: str = "1h", limit: int = 200) -> pd.DataFrame:
        """Fetch OHLCV data from MT5."""
        if not self.connected:
            return pd.DataFrame()

        # Map timeframe string to MT5 constant
        tf_map = {
            "1m": mt5.TIMEFRAME_M1,
            "5m": mt5.TIMEFRAME_M5,
            "15m": mt5.TIMEFRAME_M15,
            "30m": mt5.TIMEFRAME_M30,
            "1h": mt5.TIMEFRAME_H1,
            "4h": mt5.TIMEFRAME_H4,
            "1d": mt5.TIMEFRAME_D1,
        }
        
        mt5_tf = tf_map.get(timeframe, mt5.TIMEFRAME_H1)
        
        rates = mt5.copy_rates_from_pos(symbol, mt5_tf, 0, limit)
        
        if rates is None or len(rates) == 0:
            logger.warning(f"No data for {symbol}")
            return pd.DataFrame()
            
        df = pd.DataFrame(rates)
        df['time'] = pd.to_datetime(df['time'], unit='s')
        df.rename(columns={'tick_volume': 'volume'}, inplace=True)
        return df[['time', 'open', 'high', 'low', 'close', 'volume']]

    def place_order(self, symbol: str, signal_type: str, volume: float, sl: float = 0.0, tp: float = 0.0) -> Dict:
        """
        Execute a market order.
        signal_type: 'BUY' or 'SELL'
        """
        if not self.connected:
            return {"status": "error", "message": "Not connected"}
            
        # Ensure symbol is valid
        symbol_info = mt5.symbol_info(symbol)
        if symbol_info is None:
            return {"status": "error", "message": f"Symbol {symbol} not found"}
            
        if not symbol_info.visible:
            if not mt5.symbol_select(symbol, True):
                return {"status": "error", "message": f"Symbol {symbol} not selected"}
                
        order_type = mt5.ORDER_TYPE_BUY if signal_type == 'BUY' else mt5.ORDER_TYPE_SELL
        price = mt5.symbol_info_tick(symbol).ask if signal_type == 'BUY' else mt5.symbol_info_tick(symbol).bid
        
        request = {
            "action": mt5.TRADE_ACTION_DEAL,
            "symbol": symbol,
            "volume": float(volume),
            "type": order_type,
            "price": price,
            "sl": float(sl),
            "tp": float(tp),
            "deviation": 20,
            "magic": 123456,
            "comment": "Wise Profit AI",
            "type_time": mt5.ORDER_TIME_GTC,
            "type_filling": mt5.ORDER_FILLING_IOC,
        }
        
        result = mt5.order_send(request)
        
        if result.retcode != mt5.TRADE_RETCODE_DONE:
            logger.error(f"Order failed: {result.comment}")
            return {"status": "error", "message": result.comment, "retcode": result.retcode}
            
        logger.info(f"Order Executed: {symbol} {signal_type} {volume} @ {price}")
        return {
            "status": "success",
            "ticket": result.order,
            "price": result.price,
            "volume": result.volume
        }

    async def close_position(self, symbol: str, volume: float, side: str, ticket: int = None) -> Dict:
        """
        Close a specific position by placing an opposite order.
        
        Args:
            symbol: Trading symbol
            volume: Volume to close
            side: Side of the CLOSING order (opposite to open position)
            ticket: Optional position ticket for precise closing
        """
        if not self.connected:
            logger.warning(f"MT5 not connected - simulating close for {symbol}")
            return {"status": "simulated", "message": "MT5 not connected"}
        
        try:
            # Get symbol info
            symbol_info = mt5.symbol_info(symbol)
            if symbol_info is None:
                # Try with common suffixes
                for suffix in ['', 'm', 't', '.a', '.b']:
                    test_symbol = symbol + suffix
                    symbol_info = mt5.symbol_info(test_symbol)
                    if symbol_info:
                        symbol = test_symbol
                        break
                
                if symbol_info is None:
                    return {"status": "error", "message": f"Symbol {symbol} not found"}
            
            if not symbol_info.visible:
                mt5.symbol_select(symbol, True)
            
            # Get current tick
            tick = mt5.symbol_info_tick(symbol)
            if tick is None:
                return {"status": "error", "message": "Cannot get current tick"}
            
            # Determine order type and price
            order_type = mt5.ORDER_TYPE_BUY if side.upper() == 'BUY' else mt5.ORDER_TYPE_SELL
            price = tick.ask if side.upper() == 'BUY' else tick.bid
            
            request = {
                "action": mt5.TRADE_ACTION_DEAL,
                "symbol": symbol,
                "volume": float(volume),
                "type": order_type,
                "price": price,
                "deviation": 30,  # Higher slippage tolerance for close
                "magic": 123456,
                "comment": "Wise Profit Close",
                "type_time": mt5.ORDER_TIME_GTC,
                "type_filling": mt5.ORDER_FILLING_IOC,
            }
            
            # If we have a ticket, add position reference
            if ticket:
                request["position"] = ticket
            
            result = mt5.order_send(request)
            
            if result.retcode == mt5.TRADE_RETCODE_DONE:
                logger.info(f"Position closed: {symbol} {volume} @ {result.price}")
                return {
                    "status": "success",
                    "ticket": result.order,
                    "price": result.price,
                    "volume": result.volume
                }
            else:
                logger.error(f"Close failed: {result.comment}")
                return {
                    "status": "error", 
                    "message": result.comment,
                    "retcode": result.retcode
                }
                
        except Exception as e:
            logger.error(f"MT5 close_position error: {e}")
            return {"status": "error", "message": str(e)}

    def get_open_positions(self) -> List[Dict]:
        """Get all open positions."""
        if not self.connected:
            return []
        
        try:
            positions = mt5.positions_get()
            if positions is None:
                return []
            
            return [
                {
                    "ticket": pos.ticket,
                    "symbol": pos.symbol,
                    "type": "BUY" if pos.type == mt5.ORDER_TYPE_BUY else "SELL",
                    "volume": pos.volume,
                    "open_price": pos.price_open,
                    "current_price": pos.price_current,
                    "profit": pos.profit,
                    "sl": pos.sl,
                    "tp": pos.tp,
                    "time": datetime.fromtimestamp(pos.time).isoformat()
                }
                for pos in positions
            ]
        except Exception as e:
            logger.error(f"Error getting positions: {e}")
            return []

    def close_all_positions(self) -> List[Dict]:
        """Close all open positions (Panic button)."""
        if not self.connected:
            return []
            
        positions = mt5.positions_get()
        closed_orders = []
        
        for pos in positions:
            tick = mt5.symbol_info_tick(pos.symbol)
            
            # Close Buy with Sell, Close Sell with Buy
            type_close = mt5.ORDER_TYPE_SELL if pos.type == mt5.ORDER_TYPE_BUY else mt5.ORDER_TYPE_BUY
            price_close = tick.bid if pos.type == mt5.ORDER_TYPE_BUY else tick.ask
            
            request = {
                "action": mt5.TRADE_ACTION_DEAL,
                "symbol": pos.symbol,
                "volume": pos.volume,
                "type": type_close,
                "position": pos.ticket,
                "price": price_close,
                "deviation": 20,
                "magic": 123456,
                "comment": "Wise Profit Close All",
                "type_time": mt5.ORDER_TIME_GTC,
                "type_filling": mt5.ORDER_FILLING_IOC,
            }
            
            res = mt5.order_send(request)
            if res.retcode == mt5.TRADE_RETCODE_DONE:
                closed_orders.append({"ticket": pos.ticket, "symbol": pos.symbol, "profit": pos.profit})
                
        return closed_orders

cfd_service = CFDBrokerService()
