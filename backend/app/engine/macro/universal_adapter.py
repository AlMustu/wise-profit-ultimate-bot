import logging
from typing import Dict
import re
from datetime import datetime

logger = logging.getLogger("UniversalAdapter")

class UniversalAdapter:
    """
    Unified Interface for Multi-Asset Trading.
    Routes commands to the correct venue (Crypto Exchange, Stock Broker, Forex Broker).
    """
    
    def normalize_symbol(self, symbol: str) -> str:
        """
        Remove broker-specific suffixes (m, t, pro, mini, micro) from symbols.
        Example: XAUUSDm -> XAUUSD, EURUSDt -> EURUSD
        """
        if not symbol:
            return symbol
        
        # SKIP normalization for Crypto USDT pairs (prevents BTC/USDT -> BTC/USD)
        if symbol.endswith("USDT") or symbol.endswith("usdt"):
             return symbol
        
        # Only normalize if length > 6 (Likely Forex/Pro tickers like EURUSDm)
        # Avoid stripping valid stocks like IBM, WMT, MSFT
        if len(symbol) > 6:
            # Remove common broker suffixes (case-insensitive)
            normalized = re.sub(r'[mt]$|pro$|mini$|micro$', '', symbol, flags=re.IGNORECASE)
            if normalized != symbol:
                logger.info(f"Normalized {symbol} -> {normalized}")
            return normalized
            
        return symbol
    
    def resolve_listing(self, symbol: str) -> Dict:
        """
        Determines Asset Class and Venue based on symbol format.
        """
        symbol = symbol.upper()
        # Normalize symbol to remove broker suffixes
        symbol = self.normalize_symbol(symbol)
        
        # Commodities (Gold, Silver, etc.)
        if symbol in ["XAUUSD", "XAGUSD", "GOLD", "SILVER", "OIL", "WTIUSD", "BRENT", "XAU", "XAG"]:
            return {"class": "COMMODITY", "venue": "YAHOO", "normalized": symbol}
        
        # Commodity Slash Variants (XAU/USD -> XAUUSD)
        if symbol in ["XAU/USD", "XAG/USD", "WTI/USD"]:
             normalized = symbol.replace("/", "")
             return {"class": "COMMODITY", "venue": "YAHOO", "normalized": normalized}

        # Crypto (Usually contains / or - or is known coin)
        if "/" in symbol or "-" in symbol or symbol in ["BTC", "ETH", "SOL", "XRP"]:
            return {"class": "CRYPTO", "venue": "BINANCE", "normalized": symbol}
            
        # Forex (6 chars, no separator usually, or /)
        if len(symbol) == 6 and symbol.isalpha() and symbol not in ["NVIDIA", "AMAZON"]:
             # Heuristic check
             if symbol[:3] in ["EUR", "USD", "GBP", "JPY", "AUD", "NZD", "CAD", "CHF"]:
                 return {"class": "FOREX", "venue": "YAHOO", "normalized": symbol}
                 
        # Stocks (Ticker symbols)
        return {"class": "EQUITY", "venue": "YAHOO", "normalized": symbol}

    def is_market_open(self, symbol: str) -> bool:
        """
        Checks if the market for the given symbol is currently open.
        """
        now = datetime.now()
        info = self.resolve_listing(symbol)
        asset_class = info['class']
        
        # 1. Crypto is 24/7
        if asset_class == 'CRYPTO':
            return True
            
        # 2. Traditional Markets (Forex, Metals, Stocks)
        # Closed on Weekends (Saturday=5, Sunday=6)
        if now.weekday() >= 5:
            return False
            
        # TODO: Add specific hourly checks (e.g., NYSE 9:30-16:00 EST) if needed.
        # For now, strict weekend filtering covers the major issue.
        return True

    async def get_price(self, symbol: str) -> float:
        """
        Fetch price with multi-provider failover.
        Priority: Primary provider -> Backup providers
        """
        info = self.resolve_listing(symbol)
        asset_class = info['class']
        
        # Try the multi-provider service first (automatic failover)
        try:
            from app.engine.multi_provider_price import multi_provider_price
            price = await multi_provider_price.get_price(info['normalized'], asset_class)
            if price and price > 0:
                logger.info(f"MultiProvider price for {symbol}: ${price:.4f}")
                return price
        except ImportError:
            logger.warning("MultiProvider not available, using direct fetch")
        except Exception as e:
            logger.warning(f"MultiProvider failed for {symbol}: {e}")
        
        # Fallback: Direct provider calls
        if asset_class == 'CRYPTO':
            from app.engine.crypto_exchange import crypto_service
            try:
                price = await crypto_service.get_current_price(info['normalized'])
                if price and price > 0:
                    return price
            except Exception as e:
                logger.warning(f"Crypto price fetch failed for {symbol}: {e}")
            return 0.0
        
        # For EQUITY, FOREX, COMMODITY - Use Yahoo Finance 
        try:
            from app.engine.all_markets.yahoo_finance_service import yahoo_service
            price = await yahoo_service.get_price(info['normalized'], asset_class)
            if price and price > 0:
                logger.info(f"Yahoo price for {symbol}: ${price:.4f}")
                return price
        except Exception as e:
            logger.warning(f"Yahoo Finance failed for {symbol}: {e}")
        
        # Ultimate fallback
        return 0.0

    async def get_price_data(self, symbol: str) -> Dict:
        """
        Fetch price + currency metadata.
        """
        info = self.resolve_listing(symbol)
        asset_class = info['class']
        
        # Default
        result = {"price": 0.0, "currency": "USD"}
        
        if asset_class == 'CRYPTO':
            result["price"] = await self.get_price(symbol)
            result["currency"] = "USD" # Crypto exchange usually returns USDT/USD prices
            return result
            
        # For EQUITY, FOREX, COMMODITY
        try:
            from app.engine.all_markets.yahoo_finance_service import yahoo_service
            data = await yahoo_service.get_price_data(info['normalized'], asset_class)
            if data["price"] > 0:
                return data
        except Exception as e:
            logger.warning(f"Universal adapter data fetch failed: {e}")
            
        return result

    async def execute_order(self, symbol: str, side: str, amount_usd: float, sl_price: float = 0.0, tp_price: float = 0.0) -> Dict:
        """
        Routes execution to the correct venue.
        Supports: Crypto (CCXT), Forex/Metals (MT5), Stocks (Alpaca)
        """
        info = self.resolve_listing(symbol)
        asset_class = info['class']
        normalized_symbol = info['normalized']
        
        logger.info(f"[UniversalAdapter] Executing {side} {amount_usd} USD of {symbol} ({asset_class})")
        
        # 1. FOREX/METALS/COMMODITIES -> MT5
        if asset_class in ['FOREX', 'METALS', 'COMMODITY']:
            from app.engine.all_markets.mt5_service import mt5_service
            price = await self.get_price(symbol)
            if price == 0: 
                return {"status": "failed", "error": "No Price Available"}
            
            # Convert USD Amount to Lots
            # Standard Lot = 100,000 units (Forex)
            # Mini Lot = 10,000 units, Micro Lot = 1,000 units
            # For Gold (XAUUSD): 1 lot = 100 oz
            if 'XAU' in normalized_symbol or 'GOLD' in normalized_symbol:
                # Gold: 1 lot = 100 oz, price is per oz
                volume = round(amount_usd / (price * 100), 2)
            else:
                # Forex: rough calc - volume based on margin
                volume = round(amount_usd / 10000, 2)  # Approximate for micro lots
            
            if volume < 0.01: 
                volume = 0.01
            
            return await mt5_service.place_order(normalized_symbol, side, volume, sl_price, tp_price)
            
        # 2. STOCKS -> ALPACA
        elif asset_class == 'EQUITY':
            from app.engine.all_markets.alpaca_service import alpaca_service
            price = await self.get_price(symbol)
            if price == 0:
                return {"status": "failed", "error": "No Price Available"}
            
            # Calculate quantity (fractional shares supported)
            qty = round(amount_usd / price, 4)
            if qty < 0.001:
                return {"status": "failed", "error": "Order too small"}
            
            return await alpaca_service.place_order(normalized_symbol, qty, side)
            
        # 3. CRYPTO -> CCXT (Binance/KuCoin/etc)
        elif asset_class == 'CRYPTO':
            from app.engine.crypto_exchange import crypto_service
            
            # Get current price
            price = await self.get_price(normalized_symbol)
            if price == 0:
                return {"status": "failed", "error": "No Price Available"}
            
            # Calculate quantity
            quantity = round(amount_usd / price, 8)
            
            # Execute via crypto exchange service
            try:
                order_result = await crypto_service.place_order(
                    symbol=normalized_symbol,
                    side=side.lower(),
                    order_type='market',
                    amount=quantity
                )
                
                if "error" in order_result:
                    return {
                        "status": "failed",
                        "error": order_result.get("error", "Unknown error")
                    }
                
                return {
                    "status": "filled",
                    "id": order_result.get("id", "unknown"),
                    "price": order_result.get("price", price),
                    "quantity": quantity,
                    "side": side,
                    "symbol": normalized_symbol
                }
            except Exception as e:
                logger.error(f"Crypto execution failed: {e}")
                return {"status": "failed", "error": str(e)}
            
        return {"status": "skipped", "reason": f"No venue found for {asset_class}"}

universal_adapter = UniversalAdapter()
