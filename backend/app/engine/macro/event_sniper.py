import logging
import asyncio
from typing import Dict, Optional

logger = logging.getLogger("EventSniper")

class EventSniper:
    """
    High-Frequency News Trading Engine.
    Snipes Forex/Commodity pairs based on Macroeconomic Data Releases.
    """
    
    def __init__(self):
        # Definitions of high impact events
        self.impact_events = {
            "CPI_YOY": {"asset": "XAUUSD", "impact": "INVERSE", "threshold": 0.2}, # Inflation up -> Gold Down (Rates fear)
            "NFP": {"asset": "USDJPY", "impact": "DIRECT", "threshold": 50}, # Jobs up -> USD Up
            "FED_RATE": {"asset": "BTC/USDT", "impact": "INVERSE", "threshold": 0.25} # Rates up -> Risk Down
        }

    async def on_news_release(self, event_name: str, actual: float, consensus: float) -> Optional[Dict]:
        """
        Called instantly when data provider pushes news.
        """
        config = self.impact_events.get(event_name)
        if not config: return None
        
        deviation = actual - consensus
        
        signal = None
        
        if abs(deviation) >= config['threshold']:
            # Significant Surprise
            direction = "BUY"
            
            if config['impact'] == "DIRECT":
                direction = "BUY" if deviation > 0 else "SELL"
            else: # INVERSE
                direction = "SELL" if deviation > 0 else "BUY"
                
            signal = {
                "type": "NEWS_SNIPE",
                "event": event_name,
                "symbol": config['asset'],
                "action": direction,
                "reason": f"News Surprise: {event_name} Actual {actual} vs {consensus} (Dev: {deviation})"
            }
            
            logger.info(f"⚡ SNIPER SIGNAL: {signal['action']} {signal['symbol']} | {signal['reason']}")
            return signal
            
        return None

event_sniper = EventSniper()
