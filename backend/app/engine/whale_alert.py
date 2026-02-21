import httpx
import logging
import time
from typing import List, Dict, Optional

logger = logging.getLogger("WhaleAlert")

class WhaleAlertService:
    """
    Monitors On-Chain Large Transactions via Whale Alert API.
    Identifies 'Exchange Inflow' (Dump Risk) vs 'Exchange Outflow' (Accumulation).
    """
    
    def __init__(self, api_key: str = None):
        self.api_key = api_key
        
        # Load from Settings if available
        if not self.api_key:
            try:
                from app.core.settings_manager import settings
                # Assuming key is stored in 'exchanges' or a new 'services' section
                # For now, let's look for 'whale_alert' in 'exchanges' or 'system'
                self.api_key = settings.get("exchanges", {}).get("whale_alert", {}).get("api_key")
            except: pass
            
        self.base_url = "https://api.whale-alert.io/v1"
        self.min_value_usd = 1000000 # Track txs > $1M

    async def get_latest_transactions(self, symbol: str = "btc", limit: int = 10) -> List[Dict]:
        """
        Fetch latest large transactions for a specific coin.
        """
        if not self.api_key:
            # Mock Data for demonstration if no key provided
            # In production, this would return empty or error
            return self._generate_mock_data(symbol)

        try:
            # Real implementation w/ API Key
            # Endpoint: /transactions?api_key=...&min_value=1000000...
            # Note: Whale Alert uses 'bitcoin', 'ethereum' slugs, not symbols
            slug = self._map_symbol_to_slug(symbol)
            current_time = int(time.time())
            
            params = {
                "api_key": self.api_key,
                "start": current_time - 3600, # Last hour
                "min_value": self.min_value_usd,
                "currency": slug,
                "limit": limit
            }
            
            async with httpx.AsyncClient() as client:
                response = await client.get(f"{self.base_url}/transactions", params=params)
                if response.status_code == 200:
                    data = response.json()
                    return data.get("transactions", [])
                else:
                    logger.error(f"Whale Alert API Error: {response.text}")
                    
        except Exception as e:
            logger.error(f"Connection Error: {e}")
            
        return []

    def analyze_flow_sentiment(self, transactions: List[Dict]) -> Dict:
        """
        Analyze the net flow sentiment.
        Inflow to Exchange = Bearish (Dump Risk)
        Outflow from Exchange = Bullish (Accumulation)
        """
        net_flow_usd = 0
        sentiment = "Neutral"
        score = 0.0 # -1 to 1
        
        exchanges = ['binance', 'coinbase', 'kraken', 'kucoin', 'bitfinex', 'huobi']
        
        for tx in transactions:
            amount_usd = tx.get('amount_usd', 0)
            from_wallet = tx.get('from', {}).get('owner', 'unknown').lower()
            to_wallet = tx.get('to', {}).get('owner', 'unknown').lower()
            
            # Logic: 
            # Unknown -> Exchange = INFLOW (Bearish)
            # Exchange -> Unknown = OUTFLOW (Bullish)
            
            is_to_exchange = any(ex for ex in exchanges if ex in to_wallet)
            is_from_exchange = any(ex for ex in exchanges if ex in from_wallet)
            
            if is_to_exchange and not is_from_exchange:
                net_flow_usd -= amount_usd
            elif is_from_exchange and not is_to_exchange:
                net_flow_usd += amount_usd
                
        # Scoring Logic (Simple heuristic)
        # > $10M net outflow = Bullish
        # > $10M net inflow = Bearish
        
        if net_flow_usd > 50000000: # $50M
             sentiment = "Very Bullish"
             score = 0.8
        elif net_flow_usd > 10000000:
             sentiment = "Bullish"
             score = 0.4
        elif net_flow_usd < -50000000:
             sentiment = "Very Bearish"
             score = -0.8
        elif net_flow_usd < -10000000:
             sentiment = "Bearish"
             score = -0.4
             
        return {
            "net_flow_usd": net_flow_usd,
            "sentiment": sentiment,
            "score": score
        }

    def _generate_mock_data(self, symbol: str) -> List[Dict]:
        """Mock data for testing UI/Logic without API Key."""
        import random
        txs = []
        for _ in range(5):
            is_inflow = random.choice([True, False])
            amount = random.randint(1000000, 50000000)
            ex = "binance"
            
            txs.append({
                "blockchain": symbol,
                "amount_usd": amount,
                "transaction_type": "transfer",
                "from": {"owner": "unknown" if is_inflow else ex},
                "to": {"owner": ex if is_inflow else "unknown"},
                "timestamp": int(time.time())
            })
        return txs

    def _map_symbol_to_slug(self, symbol: str) -> str:
        s = symbol.lower().split('/')[0]
        mapping = {
            "btc": "bitcoin",
            "eth": "ethereum",
            "xrp": "ripple",
            "sol": "solana"
        }
        return mapping.get(s, s)

whale_alert = WhaleAlertService()
