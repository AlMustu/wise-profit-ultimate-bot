import numpy as np
import pandas as pd
from typing import Dict, List

class FractalGeometry:
    """
    Advanced Chaos Theory Analysis.
    Uses Hurst Exponent to determine Market State (Random vs Fractal).
    """

    def calculate_hurst_exponent(self, price_series: pd.Series, max_lag: int = 20) -> float:
        """
        Calculates the Hurst Exponent (H) to measure long-term memory.
        H = 0.5 -> Random Walk (Geometric Brownian Motion).
        H > 0.5 -> Persistent (Trend).
        H < 0.5 -> Anti-Persistent (Mean Reversion).
        """
        if len(price_series) < max_lag * 2: return 0.5
        
        lags = range(2, max_lag)
        tau = [np.sqrt(np.std(np.subtract(price_series[lag:], price_series[:-lag]))) for lag in lags]
        
        # Polyfit to find slope (H)
        # log(tau) = H * log(lag) + C
        try:
            # Filter zero values to avoid log(0)
            valid_indices = [i for i, t in enumerate(tau) if t > 1e-9]
            if len(valid_indices) < 2: return 0.5
            
            y = np.log([tau[i] for i in valid_indices])
            x = np.log([lags[i] for i in valid_indices])
            
            m = np.polyfit(x, y, 1)
            hurst = m[0] * 2.0 
            return float(hurst)
        except:
            return 0.5

    def analyze_fractal_dimension(self, price_series: pd.Series) -> Dict:
        """
        Returns the Fractal State of the market.
        """
        h = self.calculate_hurst_exponent(price_series)
        
        state = "RANDOM"
        confidence = 0.0
        
        if h > 0.55:
            state = "TRENDING"
            confidence = (h - 0.5) * 2 # map to 0-1 approx
        elif h < 0.45:
            state = "MEAN_REVERSION"
            confidence = (0.5 - h) * 2
            
        return {
            "hurst": h,
            "state": state,
            "fractal_confidence": min(1.0, confidence)
        }

fractal_math = FractalGeometry()
