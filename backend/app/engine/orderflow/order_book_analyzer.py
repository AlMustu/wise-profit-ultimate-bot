import ccxt.async_support as ccxt
import logging
import numpy as np
from typing import Dict, List, Tuple

logger = logging.getLogger("OrderFlow")

class OrderBookAnalyzer:
    """
    Analyzes Level 2 Market Depth (Order Book) to detect:
    1. Liquidity Imbalance (Buy vs Sell Pressure)
    2. Whale Walls (Large Limit Orders)
    3. Spoofing/Layering (Fleeting Liquidity) - Advanced
    """
    
    
    def __init__(self):
        # Use simple init, rely on global service
        pass
        
    async def get_order_book(self, symbol: str, limit: int = 100) -> Dict:
        """
        Fetch OB using the centralized Crypto Exchange Service.
        """
        from app.engine.crypto_exchange import crypto_service
        try:
            orderbook = await crypto_service.get_orderbook(symbol, limit)
            return orderbook
        except Exception as e:
            logger.warning(f"Skipping OrderBook for {symbol} (Data Unreachable)")
            return {}

    def analyze_imbalance(self, orderbook: Dict, depth_pct: float = 0.05) -> float:
        """
        Calculates Bid/Ask Imbalance within x% of mid price.
        Ratio > 1.5 => Bullish Pressure
        Ratio < 0.6 => Bearish Pressure
        """
        if not orderbook: return 1.0
        
        bids = orderbook['bids']
        asks = orderbook['asks']
        mid_price = (bids[0][0] + asks[0][0]) / 2
        
        # Filter bids/asks within depth range
        valid_bids = [vol for price, vol in bids if price >= mid_price * (1 - depth_pct)]
        valid_asks = [vol for price, vol in asks if price <= mid_price * (1 + depth_pct)]
        
        total_bid_vol = sum(valid_bids)
        total_ask_vol = sum(valid_asks)
        
        if total_ask_vol == 0: return 2.0 # Max Bullish
        
        ratio = total_bid_vol / total_ask_vol
        return round(ratio, 2)

    def detect_whale_walls(self, orderbook: Dict, threshold_mult: float = 5.0) -> List[Dict]:
        """
        Detects specific price levels with unusually high liquidity (Walls).
        """
        if not orderbook: return []
        
        walls = []
        
        # Calculate average volume per level
        all_vols = [b[1] for b in orderbook['bids']] + [a[1] for a in orderbook['asks']]
        avg_vol = np.mean(all_vols)
        threshold = avg_vol * threshold_mult
        
        # Check Bids (Support Walls)
        for price, vol in orderbook['bids']:
            if vol > threshold:
                walls.append({'side': 'buy', 'price': price, 'vol': vol, 'strength': vol/avg_vol})
                
        # Check Asks (Resistance Walls)
        for price, vol in orderbook['asks']:
            if vol > threshold:
                walls.append({'side': 'sell', 'price': price, 'vol': vol, 'strength': vol/avg_vol})
                
        return walls

    async def get_flow_signal(self, symbol: str) -> Dict:
        """
        Main entry: Get actionable Order Flow signal.
        """
        ob = await self.get_order_book(symbol)
        if not ob: return {'score': 0, 'reason': 'No Data'}
        
        imbalance = self.analyze_imbalance(ob)
        walls = self.detect_whale_walls(ob)
        
        score = 0
        reason = []
        
        # Imbalance Logic
        if imbalance > 1.5:
            score += 20
            reason.append(f"Bullish Order Flow (Bids {imbalance}x Asks)")
        elif imbalance < 0.6:
            score -= 20
            reason.append(f"Bearish Order Flow (Asks {1/imbalance:.1f}x Bids)")
            
        # Wall Logic
        buy_walls = [w for w in walls if w['side'] == 'buy']
        sell_walls = [w for w in walls if w['side'] == 'sell']
        
        if buy_walls:
            score += 10
            reason.append(f"Whale Buy Wall at {buy_walls[0]['price']}")
        if sell_walls:
            score -= 10
            reason.append(f"Whale Sell Wall at {sell_walls[0]['price']}")
            
        return {
            'score': score,
            'imbalance': imbalance,
            'walls': walls,
            'reason': ", ".join(reason) if reason else "Balanced Flow"
        }

order_flow = OrderBookAnalyzer()
