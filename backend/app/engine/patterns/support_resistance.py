import pandas as pd
import numpy as np
from typing import List, Dict

class SupportResistance:
    """
    Detects Support and Resistance Levels:
    1. Psychological Levels (Round Numbers)
    2. Dynamic Structure (Swing Highs/Lows)
    3. Volume Nodes (High Volume Levels) - Placeholder
    """
    
    def get_psychological_levels(self, current_price: float, range_pct: float = 0.05) -> List[float]:
        """Returns round numbers near price."""
        import math
        # Determine magnitude
        magnitude = 10 ** int(math.log10(current_price))
        step = magnitude / 10 # break into 10 steps
        if step == 0: step = 1
        
        base = round(current_price / step) * step
        levels = [base, base + step, base - step, base + (2*step), base - (2*step)]
        return sorted(levels)

    def get_dynamic_levels(self, data: pd.DataFrame, lookback: int = 50) -> Dict:
        """Finds support/resistance from price clusters."""
        recent = data.tail(lookback)
        
        # Simple clustering: Round prices to nearest bin and count
        # Bin size = ATR or percentage
        price_range = recent['high'].max() - recent['low'].min()
        bin_size = price_range / 20 # 20 bins
        
        if bin_size == 0: return {}
        
        bins = {}
        for price in recent['close']:
            b = round(price / bin_size) * bin_size
            bins[b] = bins.get(b, 0) + 1
            
        # Filter significant levels (more than x occurrences)
        threshold = lookback * 0.1 # 10% of time spent here
        significant = [p for p, count in bins.items() if count > threshold]
        
        # Classify as S or R based on current price
        current = data['close'].iloc[-1]
        support = [l for l in significant if l < current]
        resistance = [l for l in significant if l > current]
        
        return {
            "support": sorted(support)[-3:], # closest 3 below
            "resistance": sorted(resistance)[:3] # closest 3 above
        }
        
    def analyze(self, data: pd.DataFrame) -> Dict:
        current_price = data['close'].iloc[-1]
        return {
            "psychological": self.get_psychological_levels(current_price),
            "dynamic": self.get_dynamic_levels(data)
        }
