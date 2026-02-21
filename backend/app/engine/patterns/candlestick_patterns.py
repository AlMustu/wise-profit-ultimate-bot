import pandas as pd
import numpy as np
from typing import List, Dict, Optional
from dataclasses import dataclass

@dataclass
class CandlestickPattern:
    pattern_name: str
    index: int
    direction: str  # 'bullish' or 'bearish'
    confidence: float
    candle_data: Dict
    context_valid: bool = False  # True if at key S/R level

class CandlestickPatterns:
    """
    Detect major candlestick patterns with context validation.
    
    Patterns implemented:
    - Engulfing (Bullish & Bearish)
    - Pin Bar (Hammer & Shooting Star)
    - Doji (Standard, Dragonfly, Gravestone)
    - Inside Bar
    - Morning Star & Evening Star
    """
    
    def __init__(self):
        self.min_body_size = 0.003  # Minimum 0.3% body size
        
    def is_bullish_candle(self, candle: pd.Series) -> bool:
        """Check if candle is bullish (close > open)."""
        return candle['close'] > candle['open']
    
    def is_bearish_candle(self, candle: pd.Series) -> bool:
        """Check if candle is bearish (close < open)."""
        return candle['close'] < candle['open']
    
    def body_size(self, candle: pd.Series) -> float:
        """Calculate body size as percentage of range."""
        return abs(candle['close'] - candle['open'])
    
    def upper_wick(self, candle: pd.Series) -> float:
        """Calculate upper wick/shadow length."""
        return candle['high'] - max(candle['open'], candle['close'])
    
    def lower_wick(self, candle: pd.Series) -> float:
        """Calculate lower wick/shadow length."""
        return min(candle['open'], candle['close']) - candle['low']
    
    def total_range(self, candle: pd.Series) -> float:
        """Calculate total candle range."""
        return candle['high'] - candle['low']
    
    def detect_bullish_engulfing(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Bullish Engulfing: Large bullish candle completely engulfs previous bearish candle.
        Strong reversal pattern at support.
        """
        patterns = []
        
        for i in range(1, len(data)):
            prev = data.iloc[i-1]
            current = data.iloc[i]
            
            # Previous must be bearish, current must be bullish
            if self.is_bearish_candle(prev) and self.is_bullish_candle(current):
                # Current body must engulf previous body
                if (current['open'] <= prev['close'] and 
                    current['close'] >= prev['open']):
                    
                    # Current body should be significantly larger
                    if self.body_size(current) > self.body_size(prev) * 1.5:
                        patterns.append(CandlestickPattern(
                            pattern_name='bullish_engulfing',
                            index=i,
                            direction='bullish',
                            confidence=0.75,
                            candle_data={
                                'prev_close': prev['close'],
                                'current_close': current['close'],
                                'engulf_ratio': self.body_size(current) / self.body_size(prev)
                            }
                        ))
        
        return patterns
    
    def detect_bearish_engulfing(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Bearish Engulfing: Large bearish candle engulfs previous bullish candle.
        Strong reversal pattern at resistance.
        """
        patterns = []
        
        for i in range(1, len(data)):
            prev = data.iloc[i-1]
            current = data.iloc[i]
            
            if self.is_bullish_candle(prev) and self.is_bearish_candle(current):
                if (current['open'] >= prev['close'] and 
                    current['close'] <= prev['open']):
                    
                    if self.body_size(current) > self.body_size(prev) * 1.5:
                        patterns.append(CandlestickPattern(
                            pattern_name='bearish_engulfing',
                            index=i,
                            direction='bearish',
                            confidence=0.75,
                            candle_data={
                                'prev_close': prev['close'],
                                'current_close': current['close'],
                                'engulf_ratio': self.body_size(current) / self.body_size(prev)
                            }
                        ))
        
        return patterns
    
    def detect_hammer(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Hammer (Bullish Pin Bar): Small body at top, long lower wick.
        Valid at support - indicates rejection of lower prices.
        """
        patterns = []
        
        for i in range(len(data)):
            candle = data.iloc[i]
            
            body = self.body_size(candle)
            lower_wick = self.lower_wick(candle)
            upper_wick = self.upper_wick(candle)
            total = self.total_range(candle)
            
            if total > 0:
                # Lower wick should be at least 2x the body
                # Upper wick should be small
                if (lower_wick >= body * 2 and 
                    upper_wick < body * 0.5 and
                    lower_wick >= total * 0.6):  # Lower wick is 60%+ of range
                    
                    patterns.append(CandlestickPattern(
                        pattern_name='hammer',
                        index=i,
                        direction='bullish',
                        confidence=0.70,
                        candle_data={
                            'lower_wick_ratio': lower_wick / total,
                            'body_position': 'top'
                        }
                    ))
        
        return patterns
    
    def detect_shooting_star(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Shooting Star (Bearish Pin Bar): Small body at bottom, long upper wick.
        Valid at resistance - indicates rejection of higher prices.
        """
        patterns = []
        
        for i in range(len(data)):
            candle = data.iloc[i]
            
            body = self.body_size(candle)
            lower_wick = self.lower_wick(candle)
            upper_wick = self.upper_wick(candle)
            total = self.total_range(candle)
            
            if total > 0:
                if (upper_wick >= body * 2 and 
                    lower_wick < body * 0.5 and
                    upper_wick >= total * 0.6):
                    
                    patterns.append(CandlestickPattern(
                        pattern_name='shooting_star',
                        index=i,
                        direction='bearish',
                        confidence=0.70,
                        candle_data={
                            'upper_wick_ratio': upper_wick / total,
                            'body_position': 'bottom'
                        }
                    ))
        
        return patterns
    
    def detect_doji(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Doji: Open and close are nearly the same.
        Indicates indecision. Can signal reversal at extremes.
        """
        patterns = []
        
        for i in range(len(data)):
            candle = data.iloc[i]
            
            body = self.body_size(candle)
            total = self.total_range(candle)
            
            if total > 0:
                # Body is less than 10% of total range
                if body / total < 0.1:
                    lower_wick = self.lower_wick(candle)
                    upper_wick = self.upper_wick(candle)
                    
                    # Classify doji type
                    if lower_wick > upper_wick * 2:
                        doji_type = 'dragonfly'  # Long lower wick = bullish
                        direction = 'bullish'
                    elif upper_wick > lower_wick * 2:
                        doji_type = 'gravestone'  # Long upper wick = bearish
                        direction = 'bearish'
                    else:
                        doji_type = 'standard'
                        direction = 'neutral'
                    
                    patterns.append(CandlestickPattern(
                        pattern_name=f'doji_{doji_type}',
                        index=i,
                        direction=direction,
                        confidence=0.60,
                        candle_data={
                            'body_ratio': body / total,
                            'doji_type': doji_type
                        }
                    ))
        
        return patterns
    
    def detect_inside_bar(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Inside Bar: Current candle is completely inside previous candle's range.
        Indicates consolidation. Breakout direction determines trade.
        """
        patterns = []
        
        for i in range(1, len(data)):
            prev = data.iloc[i-1]
            current = data.iloc[i]
            
            # Current candle must be inside previous
            if (current['high'] <= prev['high'] and 
                current['low'] >= prev['low']):
                
                # Determine likely breakout direction from trend
                if i >= 5:
                    # Look at trend before the inside bar
                    trend_data = data.iloc[i-5:i]
                    if trend_data['close'].iloc[-1] > trend_data['close'].iloc[0]:
                        direction = 'bullish'
                    else:
                        direction = 'bearish'
                else:
                    direction = 'neutral'
                
                patterns.append(CandlestickPattern(
                    pattern_name='inside_bar',
                    index=i,
                    direction=direction,
                    confidence=0.65,
                    candle_data={
                        'mother_bar_range': prev['high'] - prev['low'],
                        'inside_bar_range': current['high'] - current['low']
                    }
                ))
        
        return patterns
    
    def detect_morning_star(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Morning Star: 3-candle bullish reversal pattern.
        1. Large bearish candle
        2. Small-bodied candle (star)
        3. Large bullish candle
        """
        patterns = []
        
        for i in range(2, len(data)):
            first = data.iloc[i-2]
            star = data.iloc[i-1]
            third = data.iloc[i]
            
            # First candle must be bearish
            if self.is_bearish_candle(first):
                # Star must have small body
                if self.body_size(star) < self.body_size(first) * 0.3:
                    # Third must be bullish and close above first's midpoint
                    if self.is_bullish_candle(third):
                        first_mid = (first['open'] + first['close']) / 2
                        if third['close'] > first_mid:
                            patterns.append(CandlestickPattern(
                                pattern_name='morning_star',
                                index=i,
                                direction='bullish',
                                confidence=0.80,
                                candle_data={
                                    'star_size': self.body_size(star),
                                    'recovery': third['close'] - first['close']
                                }
                            ))
        
        return patterns
    
    def detect_evening_star(self, data: pd.DataFrame) -> List[CandlestickPattern]:
        """
        Evening Star: 3-candle bearish reversal pattern.
        Mirror of Morning Star.
        """
        patterns = []
        
        for i in range(2, len(data)):
            first = data.iloc[i-2]
            star = data.iloc[i-1]
            third = data.iloc[i]
            
            if self.is_bullish_candle(first):
                if self.body_size(star) < self.body_size(first) * 0.3:
                    if self.is_bearish_candle(third):
                        first_mid = (first['open'] + first['close']) / 2
                        if third['close'] < first_mid:
                            patterns.append(CandlestickPattern(
                                pattern_name='evening_star',
                                index=i,
                                direction='bearish',
                                confidence=0.80,
                                candle_data={
                                    'star_size': self.body_size(star),
                                    'decline': first['close'] - third['close']
                                }
                            ))
        
        return patterns
    
    def analyze_all_patterns(self, data: pd.DataFrame) -> Dict:
        """
        Run all candlestick pattern detectors.
        """
        all_patterns = []
        
        all_patterns.extend(self.detect_bullish_engulfing(data))
        all_patterns.extend(self.detect_bearish_engulfing(data))
        all_patterns.extend(self.detect_hammer(data))
        all_patterns.extend(self.detect_shooting_star(data))
        all_patterns.extend(self.detect_doji(data))
        all_patterns.extend(self.detect_inside_bar(data))
        all_patterns.extend(self.detect_morning_star(data))
        all_patterns.extend(self.detect_evening_star(data))
        
        # Filter to recent patterns (last 5 candles)
        recent_patterns = [p for p in all_patterns if len(data) - p.index <= 5]
        
        # Categorize
        bullish = [p for p in recent_patterns if p.direction == 'bullish']
        bearish = [p for p in recent_patterns if p.direction == 'bearish']
        
        return {
            'all_patterns': recent_patterns,
            'bullish_patterns': bullish,
            'bearish_patterns': bearish,
            'pattern_count': len(recent_patterns)
        }
