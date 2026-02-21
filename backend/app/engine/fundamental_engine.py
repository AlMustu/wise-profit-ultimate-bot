import httpx
import logging
from typing import Dict, Any, Optional
from app.engine.macro_service import macro_service
from app.engine.whale_alert import whale_alert

logger = logging.getLogger("FundamentalEngine")

class FundamentalEngine:
    """
    Analyzes Tokenomics (Crypto), Market Cap, Macroeconomics (Global),
    and On-Chain Flows (Whale Alert).
    """
    def __init__(self):
        self.base_url = "https://api.coingecko.com/api/v3"

    async def get_market_data(self, symbol: str) -> Dict[str, Any]:
        """
        Fetches market cap, FDV, liquidity, Macro, and On-Chain data.
        """
        coin_id = self._map_symbol_to_id(symbol)
        
        # Base fundamental data — run FRED fetch in thread pool to avoid blocking event loop
        import asyncio
        loop = asyncio.get_event_loop()
        try:
            macro_data = await asyncio.wait_for(
                loop.run_in_executor(None, macro_service.get_macro_data),
                timeout=10  # 10s max
            )
        except Exception:
            macro_data = {}
        
        fund_data = {
            "macro": macro_data,
            "on_chain": {} 
        }
        
        if not coin_id:
            # Forex/Stocks -> No Whale Alert
            return fund_data

        # Fetch On-Chain Data (Async parallel would be better but keeping simple)
        try:
            txs = await whale_alert.get_latest_transactions(symbol)
            flow_analysis = whale_alert.analyze_flow_sentiment(txs)
            fund_data["on_chain"] = flow_analysis
        except Exception as e:
            logger.error(f"On-Chain Fetch Error: {e}")

        try:
            url = f"{self.base_url}/coins/{coin_id}"
            params = {
                "localization": "false",
                "tickers": "false",
                "market_data": "true",
                "community_data": "false",
                "developer_data": "false",
                "sparkline": "false"
            }
            async with httpx.AsyncClient() as client:
                response = await client.get(url, params=params)
                if response.status_code == 200:
                    data = response.json()
                    market_data = data.get('market_data', {})
                    
                    fund_data.update({
                        "market_cap": market_data.get('market_cap', {}).get('usd', 0),
                        "fdv": market_data.get('fully_diluted_valuation', {}).get('usd', 0),
                        "circulating_supply": market_data.get('circulating_supply', 0),
                        "total_supply": market_data.get('total_supply', 0),
                        "volume_24h": market_data.get('total_volume', {}).get('usd', 0),
                        "market_cap_rank": data.get('market_cap_rank', 0),
                        "ath": market_data.get('ath', {}).get('usd', 0),
                        "ath_change_percentage": market_data.get('ath_change_percentage', {}).get('usd', 0)
                    })
        except Exception as e:
            logger.error(f"Error fetching fundamental data for {symbol}: {e}")
        
        return fund_data

    def calculate_fundamental_score(self, market_data: Dict[str, Any]) -> float:
        """
        Calculates a score (0-1) based on Tokenomics, Macro, and On-Chain Flow.
        """
        if not market_data:
            return 0.5 

        score = 0.5
        
        # --- 1. Macro Impact (+/- 0.3) ---
        macro = market_data.get("macro", {})
        macro_score = 0
        if macro:
            for indicator, info in macro.items():
                if info["sentiment"] == "Bearish": macro_score -= 0.1
                elif info["sentiment"] == "Bullish": macro_score += 0.1
            score += max(-0.3, min(0.3, macro_score))

        # --- 2. On-Chain Impact (+/- 0.2) ---
        on_chain = market_data.get("on_chain", {})
        if on_chain:
            flow_score = on_chain.get("score", 0) # -0.8 to 0.8 usually
            # Map full flow score to a +/- 0.2 impact
            score += (flow_score * 0.25) 
            
        # --- 3. Tokenomics (+/- 0.4) ---
        if "market_cap" in market_data:
            # Liquidity
            mcap = market_data.get('market_cap', 0)
            vol = market_data.get('volume_24h', 0)
            if mcap > 0:
                ratio = vol / mcap
                if ratio > 0.10: score += 0.15
                elif ratio < 0.02: score -= 0.15
                
            # Rank
            rank = market_data.get('market_cap_rank', 999)
            if rank < 50: score += 0.05
            elif rank > 300: score -= 0.05

            # Inflation check
            fdv = market_data.get('fdv', 0)
            if fdv > 0 and mcap > 0:
                inflation_factor = fdv / mcap
                if inflation_factor > 3: score -= 0.1
                elif inflation_factor < 1.2: score += 0.05

        return max(0.1, min(0.9, score))

    def _map_symbol_to_id(self, symbol: str) -> Optional[str]:
        """Maps 'BTC/USDT' -> 'bitcoin'"""
        try:
            base = symbol.split('/')[0].lower()
        except:
            base = symbol.lower()
            
        mapping = {
            "btc": "bitcoin",
            "eth": "ethereum",
            "sol": "solana",
            "bnb": "binancecoin",
            "xrp": "ripple",
            "ada": "cardano",
            "doge": "dogecoin",
            "dot": "polkadot",
            "matic": "polygon",
            "link": "chainlink",
            "trx": "tron",
            "uni": "uniswap",
            "ltc": "litecoin",
            "shib": "shiba-inu",
            "avax": "avalanche-2"
        }
        return mapping.get(base)

fundamental_engine = FundamentalEngine()
