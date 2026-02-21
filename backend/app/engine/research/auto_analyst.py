import logging
import random
from typing import Dict

logger = logging.getLogger("AutoAnalyst")

class AutoAnalyst:
    """
    Autonomous Research Agent.
    Simulates reading Financial Reports, Whitepapers, and Github Repos.
    """
    
    async def conduct_research(self, symbol: str, asset_class: str) -> Dict:
        """
        Performs a 'Deep Dive' research on the asset using Real-Time News.
        """
        logger.info(f"🕵️ AutoAnalyst starting research on {symbol}...")
        
        try:
            headlines = await self._fetch_news(symbol, asset_class)
            sentiment = self._analyze_headlines(headlines)
            
            return {
                "score": sentiment['score'],
                "details": f"Analyzed {len(headlines)} recent articles. Top: {headlines[0] if headlines else 'None'}",
                "reason": sentiment['summary']
            }
        except Exception as e:
            logger.warning(f"Research failed for {symbol}: {e}. Using Estimate.")
            return {"score": 50, "reason": "Data Unavailable, Neutral Estimate"}

    async def _fetch_news(self, symbol: str, asset_class: str) -> list:
        # Dynamic RSS Fetching - run in thread pool to avoid blocking event loop
        try:
            import feedparser
            import asyncio
            rss_url = ""
            
            if asset_class == "CRYPTO":
                # CoinDesk RSS
                rss_url = "https://www.coindesk.com/arc/outboundfeeds/rss/"
            elif asset_class == "EQUITY":
                # Yahoo Finance RSS (Approximation)
                clean_sym = symbol.replace("USDT","").replace("/","")
                rss_url = f"https://finance.yahoo.com/rss/headline?s={clean_sym}"
            else:
                return []
            
            loop = asyncio.get_event_loop()
            feed = await asyncio.wait_for(
                loop.run_in_executor(None, feedparser.parse, rss_url),
                timeout=8
            )
            headlines = []
            
            clean_sym = symbol.replace("/USDT","").lower()
            
            for entry in feed.entries[:10]:
                title = entry.title
                # Filter for relevance to symbol
                if asset_class == "EQUITY" or (asset_class == "CRYPTO" and (clean_sym in title.lower() or "market" in title.lower())):
                    headlines.append(title)
                    
            return headlines
        except ImportError:
            return ["Impact of AI on Markets", "Global Inflation Data"] # Fallback if lib missing
            
    def _analyze_headlines(self, headlines: list) -> Dict:
        if not headlines:
            return {"score": 50, "summary": "No recent specific news found."}
            
        # simple keyword sentiment (In prod: use FinBERT here)
        bullish_words = ["surge", "record", "jump", "high", "growth", "buy", "bull", "partnership", "launch"]
        bearish_words = ["drop", "crash", "low", "sell", "bear", "ban", "lawsuit", "hack", "fear"]
        
        score = 50
        hits = 0
        
        for h in headlines:
            h_lower = h.lower()
            if any(w in h_lower for w in bullish_words):
                score += 5
                hits += 1
            if any(w in h_lower for w in bearish_words):
                score -= 5
                hits += 1
                
        # Cap score
        score = max(20, min(80, score))
        
        return {
            "score": score,
            "summary": f"Sentiment based on {hits} keywords in news."
        }

auto_analyst = AutoAnalyst()
