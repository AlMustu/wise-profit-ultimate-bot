import logging
import random
from typing import Dict, Any

logger = logging.getLogger("Oracle")

class OracleService:
    """
    The Oracle: Social Alpha & Narrative Scanner.
    Monitors 'Social Sentiment' (Twitter/X, Reddit) to detect 'Hype'.
    """
    
    def __init__(self):
        self.narratives = {
            "AI": ["ai", "gpt", "nvidia", "render", "fet"],
            "MEME": ["doge", "shib", "pepe", "bonk", "wif"],
            "GAMEFI": ["axie", "gala", "sand", "mana"]
        }
        # Simulation Mode: In real prod, this connects to Twitter API v2
        self.mock_mode = True

    async def get_social_sentiment(self, symbol: str) -> Dict[str, Any]:
        """
        Get the 'Social Hype Score' for a generic symbol.
        """
        score = 50 # Neutral
        narrative = "None"
        
        # 1. Check if symbol belongs to a Hype Narrative
        symbol_lower = symbol.split("/")[0].lower() # BTC from BTC/USDT
        
        for category, keywords in self.narratives.items():
            if any(k in symbol_lower for k in keywords):
                narrative = category
                # Boost score for active narratives
                # In simulation, we randomize "Trend Strength"
                hype_boost = random.randint(10, 30)
                score += hype_boost
        
        # 2. Mock 'Breaking News' spike
        # Small chance of viral sentiment 
        if random.random() < 0.05:
            score = 95
            narrative = "VIRAL_BREAKOUT"
        
        return {
            "hype_score": score,
            "narrative": narrative,
            "social_volume": "High" if score > 70 else "Normal"
        }

# Singleton
oracle = OracleService()
