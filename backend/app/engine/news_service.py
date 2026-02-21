import httpx
import logging
import json
import os
from typing import List, Dict, Optional
from datetime import datetime
from textblob import TextBlob

logger = logging.getLogger("NewsService")
HEADLINES_FILE = "headlines_db.json"

class NewsService:
    """
    Singleton service for fetching and analyzing market news.
    Sources: CryptoCompare (Public API)
    Features: AI Sentiment Analysis (TextBlob), deduplication, persistence.
    """
    _instance = None
    BASE_URL = "https://min-api.cryptocompare.com/data/v2"

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(NewsService, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        self.initialized = True
        self._cache = {
            "headlines": [],
            "last_fetch": None
        }
        self._load_headlines()

    def _save_headlines(self):
        """Persist headlines to disk."""
        try:
            with open(HEADLINES_FILE, 'w') as f:
                json.dump(self._cache, f, default=str)
        except Exception as e:
            logger.error(f"Failed to save headlines: {e}")

    def _load_headlines(self):
        """Load headlines from disk."""
        if os.path.exists(HEADLINES_FILE):
            try:
                with open(HEADLINES_FILE, 'r') as f:
                    data = json.load(f)
                    self._cache["headlines"] = data.get("headlines", [])
                    # Reset last_fetch to force refresh on restart if needed, or parse datetime
                    self._cache["last_fetch"] = None 
            except Exception as e:
                logger.error(f"Failed to load headlines: {e}")

    async def fetch_news(self, limit: int = 10) -> List[Dict]:
        """Fetch latest crypto news with AI Analysis."""
        
        # Simple cache check (5 min TTL to respect API limits)
        now = datetime.utcnow()
        if self._cache["last_fetch"] and (now - self._cache["last_fetch"]).total_seconds() < 300:
            return self._cache["headlines"][:limit]

        headlines = []
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get(f"{self.BASE_URL}/news/?lang=EN")
                if resp.status_code == 200:
                    data = resp.json()
                    
                    for item in data.get('Data', [])[:20]: # Fetch 20, return limited
                        # AI Sentiment Analysis using TextBlob
                        title = item['title']
                        analysis = TextBlob(title)
                        polarity = analysis.sentiment.polarity
                        
                        sentiment = "NEUTRAL"
                        if polarity > 0.1: sentiment = "POSITIVE"
                        elif polarity < -0.1: sentiment = "NEGATIVE"
                        
                        # Keyword Boost (Hybrid Approach)
                        lower_title = title.lower()
                        if any(w in lower_title for w in ['hack', 'ban', 'crash', 'scam']):
                            sentiment = "NEGATIVE"
                            polarity = -0.5
                        
                        headlines.append({
                            "title": item['title'],
                            "url": item['url'],
                            "source": item['source_info']['name'],
                            "published_on": item['published_on'],
                            "sentiment": sentiment,
                            "score": polarity, # Store raw score for aggregation
                            "categories": item['categories'].split("|") if 'categories' in item else []
                        })
                    
                    # Update cache
                    self._cache["headlines"] = headlines
                    self._cache["last_fetch"] = now
                    self._save_headlines()
        except Exception as e:
            logger.error(f"News fetch failed: {e}")
            if not self._cache["headlines"]:
                 # Return mock if completely offline
                 return [{
                     "title": "Market data unavailable. Please check connection.",
                     "url": "#",
                     "source": "System",
                     "published_on": int(now.timestamp()),
                     "sentiment": "NEUTRAL"
                 }]

        return headlines[:limit]

    def get_latest_sentiment(self) -> Dict:
        """Calculate overall sentiment from latest news."""
        if not self._cache["headlines"]:
            return {"score": 50, "label": "NEUTRAL"}
            
        total_score = 0
        count = 0
        for item in self._cache["headlines"]:
            # Normalize polarity (-1 to 1) to (0 to 100)
            # 0 -> 50
            # 1 -> 100
            # -1 -> 0
            raw_score = item.get('score', 0)
            normalized = 50 + (raw_score * 50)
            total_score += normalized
            count += 1
            
        avg_score = total_score / count if count > 0 else 50
        
        label = "NEUTRAL"
        if avg_score > 55: label = "BULLISH"
        if avg_score > 75: label = "EXTREME BULLISH"
        if avg_score < 45: label = "BEARISH"
        if avg_score < 25: label = "EXTREME BEARISH"
        
        return {"score": round(avg_score, 1), "label": label}

news_service = NewsService()
