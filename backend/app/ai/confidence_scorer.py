
import logging
from app.ai.regime_classifier import regime_classifier

logger = logging.getLogger("ConfidenceScorer")

class ConfidenceScorer:
    """
     AI-driven Confidence Scoring Engine.
     Aggregates multiple factors to produce a 0.0 - 1.0 confidence score for a signal.
    """
    
    def __init__(self):
        pass

    def calculate_score(self, signal: dict, regime: str, sentiment_score: int) -> float:
        """
        Calculates confidence score based on signal type, market regime, and sentiment.
        """
        base_score = 0.5 # Start neutral
        
        # 1. Regime Alignment (Weight: 30%)
        # Logic: Buy in Bull = Good, Sell in Bear = Good. Counter-trend = Bad.
        regime_score = 0
        signal_type = signal.get('signal', 'NEUTRAL')
        
        if regime == "BULLISH":
            if signal_type == "BUY": regime_score = 1.0
            elif signal_type == "SELL": regime_score = 0.2 # Risky counter-trend
        elif regime == "BEARISH":
            if signal_type == "SELL": regime_score = 1.0
            elif signal_type == "BUY": regime_score = 0.2
        elif regime == "SIDEWAYS":
            # Chop market, prefer mean reversion strategies (not trend)
            # Assuming standard signals are trend-following, penalize slightly
            regime_score = 0.5 
        elif regime == "VOLATILE":
             # Volatile, risky but high reward
             regime_score = 0.7

        base_score += (regime_score - 0.5) * 0.3

        # 2. Sentiment Alignment (Weight: 20%)
        # Sentiment 0-100 (Fear to Greed). 
        # Buy when Fear is high (Contrarian) OR Buy when Greed is high (Momentum)?
        # Let's assume Momentum for now: Greed supports Buys.
        
        # Normalized sentiment -1 to 1
        sent_norm = (sentiment_score - 50) / 50 
        
        if signal_type == "BUY":
            base_score += sent_norm * 0.2
        elif signal_type == "SELL":
            base_score -= sent_norm * 0.2

        # 3. Technical Confluence (Weight: 50%)
        # Checks how many indicators agreed. 
        # We assume the signal dict comes with a 'confluence' field (0-100)
        # If not, we estimate based on 'reason' list length
        
        confluence = signal.get('confluence_score', 50) / 100.0
        base_score += (confluence - 0.5) * 0.5

        # Clamp 0.0 to 1.0
        final_score = max(0.0, min(1.0, base_score))
        return round(final_score, 2)

confidence_scorer = ConfidenceScorer()
