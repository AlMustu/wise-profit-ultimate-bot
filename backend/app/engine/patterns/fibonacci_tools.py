import pandas as pd
import numpy as np
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass

@dataclass
class FibonacciLevel:
    level_name: str
    price: float
    ratio: float
    level_type: str  # 'retracement' or 'extension'

@dataclass
class FibonacciAnalysis:
    swing_high: float
    swing_low: float
    swing_high_index: int
    swing_low_index: int
    trend_direction: str  # 'uptrend' or 'downtrend'
    retracements: List[FibonacciLevel]
    extensions: List[FibonacciLevel]
    current_price: float
    nearest_level: Optional[FibonacciLevel] = None

class FibonacciTools:
    """
    Automatic Fibonacci retracement and extension calculation.
    
    Features:
    - Auto swing high/low detection
    - Standard retracement levels (23.6%, 38.2%, 50%, 61.8%, 78.6%)
    - Extension levels (127.2%, 161.8%, 200%, 261.8%)
    - Proximity detection (is price near a fib level?)
    """
    
    def __init__(self):
        # Standard Fibonacci ratios
        self.retracement_levels = [0.236, 0.382, 0.5, 0.618, 0.786]
        self.extension_levels = [1.272, 1.618, 2.0, 2.618]
        self.proximity_threshold = 0.01  # 1% proximity to consider "at level"
    
    def find_swing_high(self, data: pd.DataFrame, lookback: int = 20) -> Tuple[int, float]:
        """
        Find the most recent significant swing high.
        """
        recent_data = data.tail(lookback)
        max_idx = recent_data['high'].idxmax()
        max_price = recent_data['high'].max()
        
        # Convert to position in original dataframe
        position = len(data) - len(recent_data) + recent_data.index.get_loc(max_idx)
        
        return position, max_price
    
    def find_swing_low(self, data: pd.DataFrame, lookback: int = 20) -> Tuple[int, float]:
        """
        Find the most recent significant swing low.
        """
        recent_data = data.tail(lookback)
        min_idx = recent_data['low'].idxmin()
        min_price = recent_data['low'].min()
        
        position = len(data) - len(recent_data) + recent_data.index.get_loc(min_idx)
        
        return position, min_price
    
    def calculate_retracements(self, high: float, low: float, trend: str) -> List[FibonacciLevel]:
        """
        Calculate Fibonacci retracement levels.
        
        In uptrend: retracements from high back to low
        In downtrend: retracements from low back to high
        """
        levels = []
        range_size = high - low
        
        if trend == 'uptrend':
            # Retracement from high
            for ratio in self.retracement_levels:
                price = high - (range_size * ratio)
                levels.append(FibonacciLevel(
                    level_name=f'{ratio*100:.1f}%',
                    price=price,
                    ratio=ratio,
                    level_type='retracement'
                ))
        else:  # downtrend
            # Retracement from low
            for ratio in self.retracement_levels:
                price = low + (range_size * ratio)
                levels.append(FibonacciLevel(
                    level_name=f'{ratio*100:.1f}%',
                    price=price,
                    ratio=ratio,
                    level_type='retracement'
                ))
        
        return levels
    
    def calculate_extensions(self, high: float, low: float, trend: str) -> List[FibonacciLevel]:
        """
        Calculate Fibonacci extension levels (profit targets).
        
        In uptrend: extensions above high
        In downtrend: extensions below low
        """
        levels = []
        range_size = high - low
        
        if trend == 'uptrend':
            # Extensions above high
            for ratio in self.extension_levels:
                price = low + (range_size * ratio)
                levels.append(FibonacciLevel(
                    level_name=f'{ratio*100:.1f}%',
                    price=price,
                    ratio=ratio,
                    level_type='extension'
                ))
        else:  # downtrend
            # Extensions below low
            for ratio in self.extension_levels:
                price = high - (range_size * ratio)
                levels.append(FibonacciLevel(
                    level_name=f'{ratio*100:.1f}%',
                    price=price,
                    ratio=ratio,
                    level_type='extension'
                ))
        
        return levels
    
    def find_nearest_level(self, current_price: float, all_levels: List[FibonacciLevel]) -> Optional[FibonacciLevel]:
        """
        Find the nearest Fibonacci level to current price.
        """
        if not all_levels:
            return None
        
        nearest = min(all_levels, key=lambda l: abs(l.price - current_price))
        
        # Check if price is within proximity threshold
        distance_pct = abs(nearest.price - current_price) / current_price
        
        if distance_pct <= self.proximity_threshold:
            return nearest
        
        return None
    
    def analyze(self, data: pd.DataFrame, lookback: int = 50) -> FibonacciAnalysis:
        """
        Comprehensive Fibonacci analysis.
        
        1. Find recent swing high and low
        2. Determine trend direction
        3. Calculate all retracement levels
        4. Calculate extension levels
        5. Check if price is near any level
        """
        current_price = data['close'].iloc[-1]
        
        # Find swing points
        high_idx, swing_high = self.find_swing_high(data, lookback)
        low_idx, swing_low = self.find_swing_low(data, lookback)
        
        # Determine trend direction
        if high_idx > low_idx:
            # High came after low = uptrend
            trend = 'uptrend'
        else:
            # Low came after high = downtrend  
            trend = 'downtrend'
        
        # Calculate levels
        retracements = self.calculate_retracements(swing_high, swing_low, trend)
        extensions = self.calculate_extensions(swing_high, swing_low, trend)
        
        # Combine all levels
        all_levels = retracements + extensions
        
        # Find nearest level
        nearest = self.find_nearest_level(current_price, all_levels)
        
        return FibonacciAnalysis(
            swing_high=swing_high,
            swing_low=swing_low,
            swing_high_index=high_idx,
            swing_low_index=low_idx,
            trend_direction=trend,
            retracements=retracements,
            extensions=extensions,
            current_price=current_price,
            nearest_level=nearest
        )
    
    def get_key_levels(self, data: pd.DataFrame) -> Dict:
        """
        Get the most important Fibonacci levels for trade planning.
        Focus on 38.2%, 50%, 61.8% retracements and 127.2%, 161.8% extensions.
        """
        analysis = self.analyze(data)
        
        # Key retracement levels
        key_retracements = {
            '38.2%': next((l for l in analysis.retracements if abs(l.ratio - 0.382) < 0.01), None),
            '50.0%': next((l for l in analysis.retracements if abs(l.ratio - 0.5) < 0.01), None),
            '61.8%': next((l for l in analysis.retracements if abs(l.ratio - 0.618) < 0.01), None),
        }
        
        # Key extension levels
        key_extensions = {
            '127.2%': next((l for l in analysis.extensions if abs(l.ratio - 1.272) < 0.01), None),
            '161.8%': next((l for l in analysis.extensions if abs(l.ratio - 1.618) < 0.01), None),
        }
        
        return {
            'trend': analysis.trend_direction,
            'swing_high': analysis.swing_high,
            'swing_low': analysis.swing_low,
            'current_price': analysis.current_price,
            'retracements': {k: v.price if v else None for k, v in key_retracements.items()},
            'extensions': {k: v.price if v else None for k, v in key_extensions.items()},
            'nearest_level': analysis.nearest_level,
            'at_key_level': analysis.nearest_level is not None
        }
    
    def validate_pattern_at_fib(self, data: pd.DataFrame, pattern_index: int) -> bool:
        """
        Check if a pattern occurred at a key Fibonacci level.
        This adds context validation to patterns.
        """
        # Get Fibonacci analysis
        analysis = self.analyze(data)
        
        # Get price at pattern index
        pattern_price = data.iloc[pattern_index]['close']
        
        # Check if pattern price is near any key Fibonacci level
        key_ratios = [0.382, 0.5, 0.618]  # Most important levels
        
        for level in analysis.retracements:
            if level.ratio in key_ratios:
                distance = abs(level.price - pattern_price) / pattern_price
                if distance <= self.proximity_threshold:
                    return True
        
        return False
    
    def get_fibonacci_targets(self, data: pd.DataFrame, entry_price: float, direction: str) -> Dict:
        """
        Get profit targets and stop loss based on Fibonacci levels.
        
        For BUY: Targets are extension levels above, SL below retracement
        For SELL: Targets are extension levels below, SL above retracement
        """
        analysis = self.analyze(data)
        
        targets = {}
        
        if direction == 'buy' and analysis.trend_direction == 'uptrend':
            # Target 1: 127.2% extension
            # Target 2: 161.8% extension
            # Stop Loss: Below 78.6% retracement or swing low
            ext_127 = next((l for l in analysis.extensions if abs(l.ratio - 1.272) < 0.01), None)
            ext_161 = next((l for l in analysis.extensions if abs(l.ratio - 1.618) < 0.01), None)
            
            targets = {
                'target_1': ext_127.price if ext_127 else None,
                'target_2': ext_161.price if ext_161 else None,
                'stop_loss': analysis.swing_low * 0.99  # 1% below swing low
            }
        
        elif direction == 'sell' and analysis.trend_direction == 'downtrend':
            ext_127 = next((l for l in analysis.extensions if abs(l.ratio - 1.272) < 0.01), None)
            ext_161 = next((l for l in analysis.extensions if abs(l.ratio - 1.618) < 0.01), None)
            
            targets = {
                'target_1': ext_127.price if ext_127 else None,
                'target_2': ext_161.price if ext_161 else None,
                'stop_loss': analysis.swing_high * 1.01  # 1% above swing high
            }
        
        return targets
