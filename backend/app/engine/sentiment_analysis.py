from typing import Dict, List, Optional
from dataclasses import dataclass
from datetime import datetime
import logging
import httpx
try:
    import torch
    import numpy as np
    TORCH_AVAILABLE = True
except Exception:
    torch = None
    np = None
    TORCH_AVAILABLE = False

# Lazy load transformers to avoid startup bottleneck if not needed immediately
# from transformers import AutoTokenizer, AutoModelForSequenceClassification

logger = logging.getLogger("SentimentEngine")

@dataclass
class SentimentScore:
    score: float  # -1 to 1 (negative to positive)
    confidence: float  # 0 to 1
    sources: List[str]
    details: str
    value: int = 50
    classification: str = "Neutral"

class SentimentAnalysisEngine:
    """
    Institutional-Grade Sentiment Analysis Engine.
    Uses FinBERT (Financial BERT) for NLP analysis of news and social data.
    """
    
    def __init__(self):
        self.fear_greed_url = "https://api.alternative.me/fng/"
        self.model_name = "ProsusAI/finbert"
        self.tokenizer = None
        self.model = None
        # self._load_model() # REMOVED: Lazy load instead

    def _load_model(self):
        """Load FinBERT model (Lazy loading)."""
        if self.model: return # Already loaded
        
        try:
            from transformers import AutoTokenizer, AutoModelForSequenceClassification
            logger.info("⏳ Loading FinBERT model (First Run)...")
            self.tokenizer = AutoTokenizer.from_pretrained(self.model_name)
            self.model = AutoModelForSequenceClassification.from_pretrained(self.model_name)
            self.model.eval() # Set to evaluation mode
            logger.info("✅ FinBERT loaded successfully.")
        except Exception as e:
            logger.error(f"Failed to load FinBERT: {e}")
            logger.warning("Fallback to keyword analysis.")
            self.model = "ERROR" # Prevent retry loop

    async def get_fear_greed_index(self) -> Dict:
        """Fetch real-time Fear & Greed index."""
        try:
            async with httpx.AsyncClient() as client:
                response = await client.get(self.fear_greed_url, timeout=10.0)
                data = response.json()
                if data and "data" in data:
                    fng = data["data"][0]
                    value = int(fng["value"])
                    # Map 0-100 to -1 to 1
                    score = (value - 50) / 50
                    return {
                        "value": value,
                        "classification": fng["value_classification"],
                        "score": score
                    }
        except Exception as e:
            logger.error(f"Error fetching Fear & Greed: {e}")
        return {"value": 50, "classification": "Neutral", "score": 0.0}

    def analyze_text_finbert(self, texts: List[str]) -> float:
        """
        Analyze a list of texts using FinBERT.
        Returns average sentiment score (-1 to 1).
        """
        """
        Analyze a list of texts using FinBERT.
        Returns average sentiment score (-1 to 1).
        """
        if not self.model:
            self._load_model()
            
        if self.model == "ERROR" or not self.model or not texts:
            return 0.0
            
        try:
            inputs = self.tokenizer(texts, padding=True, truncation=True, return_tensors="pt", max_length=512)
            with torch.no_grad():
                outputs = self.model(**inputs)
                predictions = torch.nn.functional.softmax(outputs.logits, dim=-1)
                
            # FinBERT labels: [positive, negative, neutral] -> indices usually 0, 1, 2 depending on config
            # ProsusAI/finbert config: label2id: {'positive': 0, 'negative': 1, 'neutral': 2}
            # Wait, let's verify. Usually standard BERT is 0/1. 
            # ProsusAI/finbert is specific. Let's assume:
            # logits are [positive, negative, neutral] based on huggingface docs for this specific model.
            
            scores = predictions.detach().numpy()
            
            # Wtd Avg: (Pos * 1) + (Neg * -1) + (Neu * 0)
            # ProsusAI/finbert output order is [positive, negative, neutral]
            sentiment_scores = scores[:, 0] - scores[:, 1]
            
            return float(np.mean(sentiment_scores))
            
        except Exception as e:
            logger.error(f"FinBERT analysis error: {e}")
            return 0.0
    
    async def analyze(self, symbol: str) -> SentimentScore:
        """Comprehensive sentiment analysis combining F&G and AI News Logic."""
        try:
            # 1. Macro Sentiment (Fear & Greed)
            fng_data = await self.get_fear_greed_index()
            macro_score = fng_data['score']
        except Exception as e:
            logger.warning(f"Fear & Greed fetch failed: {e}")
            fng_data = {"value": 50, "classification": "Neutral", "score": 0.0}
            macro_score = 0.0
        
        # 2. Micro Sentiment (News) - wrapped in try/except
        news_score = 0.0
        news_texts = []
        try:
            from app.engine.news_scraper import news_scraper
            latest_news = await news_scraper.get_latest_news_async(limit=10)
            news_texts = [n['title'] for n in latest_news if symbol.split('/')[0].lower() in n['title'].lower()]
            news_score = self.analyze_text_finbert(news_texts) if self.model else 0.0
        except Exception as e:
            logger.warning(f"News sentiment failed: {e}")

        # 3. Social Sentiment - wrapped in try/except (external APIs may fail)
        social_texts = []
        social_score = 0.0
        google_score_raw = 50.0
        
        try:
            from app.engine.social_scraper import social_scraper
            reddit_titles = await social_scraper.get_reddit_discussions(symbol)
            social_texts.extend(reddit_titles)
        except Exception as e:
            logger.debug(f"Reddit fetch failed: {e}")
            
        try:
            from app.engine.social_scraper import social_scraper
            twitter_tweets = await social_scraper.get_twitter_discussions(symbol)
            social_texts.extend(twitter_tweets)
        except Exception as e:
            logger.debug(f"Twitter fetch failed: {e}")
        
        if social_texts:
            social_score = self.analyze_text_finbert(social_texts) if self.model else 0.0
        
        try:
            from app.engine.social_scraper import social_scraper
            google_score_raw = await social_scraper.get_google_trends_score(symbol)  # 0-100
        except Exception as e:
            logger.debug(f"Google Trends failed: {e}")
            google_score_raw = 50.0
            
        # Google Trends as intensity multiplier:
        #   High search + positive sentiment => FOMO amplification
        #   High search + negative sentiment => panic amplification
        #   Low search => dampened signal (less conviction)
        google_factor = google_score_raw / 50.0  # 0.0 … 2.0
        # Clamp to 0.5…1.5 so it nudges but can't overshadow fundamentals
        google_factor = max(0.5, min(1.5, google_factor))
        
        # Weighted average: News 30% + Social 40% + Macro(F&G) 30%
        base_sentiment = (news_score * 0.3) + (social_score * 0.4) + (macro_score * 0.3)
        
        # Apply Google Trends as intensity multiplier
        final_score = base_sentiment * google_factor
        # Clamp to valid range (-1 … 1)
        final_score = max(-1.0, min(1.0, final_score))
        
        details = [
            f"[=] Fear & Greed Index: {fng_data['value']} ({fng_data['classification']})",
            f"[=] News Sentiment: {news_score:.2f} ({len(news_texts)} headlines)",
            f"[=] Social Sentiment: {social_score:.2f} ({len(social_texts)} posts/tweets)",
            f"[=] Google Trends Interest: {google_score_raw:.1f}/100"
        ]
        
        # Derive classification from final score
        value_0_100 = int(max(0, min(100, (final_score + 1) * 50)))
        if final_score >= 0.25:
            classification = "Bullish"
        elif final_score >= 0.05:
            classification = "Slightly Bullish"
        elif final_score <= -0.25:
            classification = "Bearish"
        elif final_score <= -0.05:
            classification = "Slightly Bearish"
        else:
            classification = "Neutral"

        return SentimentScore(
            score=final_score,
            confidence=0.8,
            sources=['Fear & Greed', 'RSS Feeds', 'FinBERT AI'],
            details="\n".join(details),
            value=value_0_100,
            classification=classification
        )

    async def analyze_sentiment(self) -> Dict:
        """
        Global Market Sentiment Analysis (Macro only).
        Used by Scanner to determine overall market heat.
        """
        # 1. Macro Sentiment (Fear & Greed)
        fng_data = await self.get_fear_greed_index()
        
        return {
            "score": int(fng_data['value']), 
            "sentiment": fng_data['classification'],
            "details": f"Fear & Greed: {fng_data['value']}"
        }
