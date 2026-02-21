import logging
import numpy as np
import pandas as pd
from typing import Tuple, Dict, List

logger = logging.getLogger("PairsTrader")

class PairsTrader:
    """
    Statistical Arbitrage Engine for Correlated Assets (Stocks, ETFs).
    Uses Z-Score Reversion Strategy on Cointegrated Pairs.
    """
    
    def calculate_metrics(self, series_a: pd.Series, series_b: pd.Series, window: int = 20) -> Dict:
        """
        Calculates Spread, Z-Score, and Hedge Ratio.
        """
        if series_a.empty or series_b.empty: return {}
        
        # 1. Hedge Ratio (OLS Regression)
        # Simple static for now, usually dynamic (Rolling OLS)
        hedge_ratio = series_a.mean() / series_b.mean()
        
        # 2. Spread
        spread = series_a - (hedge_ratio * series_b)
        
        # 3. Z-Score
        rolling_mean = spread.rolling(window=window).mean()
        rolling_std = spread.rolling(window=window).std()
        z_score = (spread - rolling_mean) / rolling_std
        
        current_z = z_score.iloc[-1]
        
        return {
            "hedge_ratio": hedge_ratio,
            "z_score": current_z,
            "mean": rolling_mean.iloc[-1],
            "std": rolling_std.iloc[-1]
        }
        
    def generate_signal(self, ticker_a: str, ticker_b: str, prices_a: List[float], prices_b: List[float]) -> Dict:
        """
        Analyzes a pair for Mean Reversion opportunity.
        """
        sa = pd.Series(prices_a)
        sb = pd.Series(prices_b)
        
        metrics = self.calculate_metrics(sa, sb)
        if not metrics: return {}
        
        z = metrics['z_score']
        
        action = "WAIT"
        reason = f"Z-Score {z:.2f} within normal range"
        
        # Entry Thresholds (Standard: 2.0 Sigma)
        if z > 2.0:
            action = f"SHORT_SPREAD (Short {ticker_a}, Long {ticker_b})"
            reason = f"Z-Score {z:.2f} > 2.0 (Overextended Spread)"
        elif z < -2.0:
            action = f"LONG_SPREAD (Long {ticker_a}, Short {ticker_b})"
            reason = f"Z-Score {z:.2f} < -2.0 (Underextended Spread)"
        elif abs(z) < 0.5:
            action = "CLOSE_POSITIONS"
            reason = "Spread Reverted to Mean"
            
        return {
            "pair": f"{ticker_a}-{ticker_b}",
            "action": action,
            "z_score": z,
            "hedge_ratio": metrics['hedge_ratio'],
            "reason": reason
        }

pairs_trader = PairsTrader()
