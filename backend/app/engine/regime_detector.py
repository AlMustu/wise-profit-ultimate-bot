import pandas as pd
import numpy as np
from typing import Dict, List, Optional, Tuple, Any
from dataclasses import dataclass

@dataclass
class MarketRegime:
    trend: str  # 'bullish', 'bearish', 'ranging'
    volatility: str  # 'high', 'normal', 'low'
    liquidity: str  # 'high', 'normal', 'low'
    is_event_driven: bool # True if high vol + high volume
    description: str
    strength: float  # 0-1

class RegimeDetector:
    """
    Classifies the current market state to optimize strategy selection and risk parameters.
    
    Detects:
    - Trend (Bull/Bear/Sideways)
    - Volatility (High/Normal/Low)
    - Liquidity (Based on volume)
    """
    
    def __init__(self):
        self.volatility_short_window = 14
        self.volatility_long_window = 50
        
    def detect_trend(self, data: pd.DataFrame) -> Tuple[str, float]:
        """Detect trend using EMA alignment and Slope."""
        ema20 = data['close'].ewm(span=20).mean()
        ema50 = data['close'].ewm(span=50).mean()
        ema200 = data['close'].ewm(span=200).mean()
        
        curr_price = data['close'].iloc[-1]
        
        # EMA Alignment
        if curr_price > ema20.iloc[-1] > ema50.iloc[-1] > ema200.iloc[-1]:
            trend = 'bullish'
            strength = 0.8
        elif curr_price < ema20.iloc[-1] < ema50.iloc[-1] < ema200.iloc[-1]:
            trend = 'bearish'
            strength = 0.8
        else:
            # Check slope of EMA50 over last 10 candles
            slope = (ema50.iloc[-1] - ema50.iloc[-10]) / ema50.iloc[-10]
            if slope > 0.005:
                trend = 'bullish'
                strength = 0.5
            elif slope < -0.005:
                trend = 'bearish'
                strength = 0.5
            else:
                trend = 'ranging'
                strength = 0.3
                
        return trend, strength

    def detect_volatility(self, data: pd.DataFrame) -> str:
        """Detect volatility using ATR relative to historical ATR."""
        high_low = data['high'] - data['low']
        high_close = np.abs(data['high'] - data['close'].shift())
        low_close = np.abs(data['low'] - data['close'].shift())
        tr = pd.concat([high_low, high_close, low_close], axis=1).max(axis=1)
        atr = tr.rolling(14).mean()
        
        curr_atr = atr.iloc[-1]
        hist_atr_mean = atr.tail(100).mean()
        
        if curr_atr > hist_atr_mean * 1.5:
            return 'high'
        elif curr_atr < hist_atr_mean * 0.7:
            return 'low'
        else:
            return 'normal'

    def detect_liquidity(self, data: pd.DataFrame) -> str:
        """Detect liquidity using relative volume."""
        curr_vol = data['volume'].iloc[-1]
        avg_vol = data['volume'].tail(24).mean()
        
        if curr_vol > avg_vol * 2.0:
            return 'high'
        elif curr_vol < avg_vol * 0.5:
            return 'low'
        else:
            return 'normal'

    def analyze(self, data: pd.DataFrame) -> MarketRegime:
        """Comprehensive market regime analysis."""
        trend, trend_strength = self.detect_trend(data)
        volatility = self.detect_volatility(data)
        liquidity = self.detect_liquidity(data)
        is_event = self.detect_event_driven(volatility, liquidity)
        
        desc = f"Market is currently {trend.upper()} ({trend_strength*100:.0f}%) with {volatility.upper()} volatility."
        if is_event:
            desc += " EVENT DRIVEN MODE DETECTED."
        
        return MarketRegime(
            trend=trend,
            volatility=volatility,
            liquidity=liquidity,
            is_event_driven=is_event,
            description=desc,
            strength=trend_strength
        )
        
    def detect_event_driven(self, volatility: str, liquidity: str) -> bool:
        """
        Detects if market is likely event-driven (High Volatility + High Volume).
        """
        return volatility == 'high' and liquidity == 'high'
