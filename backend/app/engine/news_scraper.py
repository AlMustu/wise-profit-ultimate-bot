import feedparser
import logging
import asyncio
import time
from typing import List, Dict
from datetime import datetime, timedelta

logger = logging.getLogger("NewsScraper")

class NewsScraper:
    """
    Fetches real-time news from major crypto and finance RSS feeds.
    """
    
    def __init__(self):
        self.feeds = {
            "CoinDesk": "https://www.coindesk.com/arc/outboundfeeds/rss/",
            "CoinTelegraph": "https://cointelegraph.com/rss",
            "YahooFinance": "https://finance.yahoo.com/news/rssindex",
            "Decrypt": "https://decrypt.co/feed"
        }
        self._cache: List[Dict] = []
        self._cache_time: float = 0
        self._cache_ttl: float = 300  # 5 minute cache
        
    def _fetch_feed(self, source: str, url: str) -> List[Dict]:
        """Fetch a single RSS feed (synchronous)."""
        results = []
        try:
            feed = feedparser.parse(url)
            for entry in feed.entries[:5]:
                try:
                    pub_date = entry.get('published', datetime.now().isoformat())
                except:
                    pub_date = datetime.now().isoformat()
                results.append({
                    "source": source,
                    "title": entry.title,
                    "summary": entry.get('summary', ''),
                    "link": entry.link,
                    "published": pub_date
                })
        except Exception as e:
            logger.error(f"Error fetching {source}: {e}")
        return results

    def get_latest_news(self, limit: int = 20) -> List[Dict]:
        """
        Fetch and aggregate news from all sources (cached).
        """
        now = time.time()
        if self._cache and (now - self._cache_time) < self._cache_ttl:
            return self._cache[:limit]
        
        all_news = []
        for source, url in self.feeds.items():
            all_news.extend(self._fetch_feed(source, url))
                
        if all_news:
            self._cache = all_news
            self._cache_time = now
            
        return all_news[:limit]
    
    async def get_latest_news_async(self, limit: int = 20) -> List[Dict]:
        """
        Non-blocking version: fetches news in thread pool.
        """
        now = time.time()
        if self._cache and (now - self._cache_time) < self._cache_ttl:
            return self._cache[:limit]
        
        loop = asyncio.get_event_loop()
        try:
            result = await asyncio.wait_for(
                loop.run_in_executor(None, self.get_latest_news, limit),
                timeout=12
            )
            return result
        except asyncio.TimeoutError:
            logger.warning("News fetch timed out, returning cached data")
            return self._cache[:limit] if self._cache else []

news_scraper = NewsScraper()
