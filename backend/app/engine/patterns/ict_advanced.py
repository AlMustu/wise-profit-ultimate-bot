import pandas as pd
import numpy as np
from typing import List, Dict, Optional, Tuple
from dataclasses import dataclass

@dataclass
class StructurePoint:
    index: int
    price: float
    point_type: str  # 'high' or 'low'

@dataclass
class BOS:
    """Break of Structure"""
    index: int
    direction: str  # 'bullish' or 'bearish'
    broken_level: float
    confirmation_price: float
    strength: float

@dataclass
class CHoCH:
    """Change of Character - indicates potential trend reversal"""
    index: int
    from_trend: str  # 'bullish' or 'bearish'
    to_trend: str
    reversal_level: float
    strength: float

@dataclass
class LiquiditySweep:
    """Liquidity sweep/stop hunt"""
    index: int
    sweep_type: str  # 'buy_side' or 'sell_side'
    swept_level: float
    reversal_confirmed: bool

class AdvancedICT:
    """
    Advanced Inner Circle Trader concepts:
    - BOS (Break of Structure)
    - CHoCH (Change of Character)
    - Liquidity Sweeps
    - Premium/Discount zones
    """
    
    def __init__(self):
        self.lookback_period = 20
        
    def find_swing_points(self, data: pd.DataFrame, window: int = 5) -> List[StructurePoint]:
        """
        Find swing highs and lows in price data.
        A swing high is higher than surrounding candles.
        A swing low is lower than surrounding candles.
        """
        swing_points = []
        
        for i in range(window, len(data) - window):
            # Check for swing high
            if all(data['high'].iloc[i] >= data['high'].iloc[i-j] for j in range(1, window+1)) and \
               all(data['high'].iloc[i] >= data['high'].iloc[i+j] for j in range(1, window+1)):
                swing_points.append(StructurePoint(
                    index=i,
                    price=data['high'].iloc[i],
                    point_type='high'
                ))
            
            # Check for swing low
            if all(data['low'].iloc[i] <= data['low'].iloc[i-j] for j in range(1, window+1)) and \
               all(data['low'].iloc[i] <= data['low'].iloc[i+j] for j in range(1, window+1)):
                swing_points.append(StructurePoint(
                    index=i,
                    price=data['low'].iloc[i],
                    point_type='low'
                ))
        
        return sorted(swing_points, key=lambda x: x.index)
    
    def detect_bos(self, data: pd.DataFrame) -> List[BOS]:
        """
        Detect Break of Structure (BOS).
        Bullish BOS: Price breaks above previous swing high
        Bearish BOS: Price breaks below previous swing low
        """
        swing_points = self.find_swing_points(data)
        bos_list = []
        
        # Track previous swing highs and lows
        prev_swing_high = None
        prev_swing_low = None
        
        for point in swing_points:
            if point.point_type == 'high':
                # Check if we broke previous swing low (bearish BOS)
                if prev_swing_low and point.index > prev_swing_low.index:
                    # Check if price went below prev low before this high
                    segment = data.iloc[prev_swing_low.index:point.index+1]
                    if segment['low'].min() < prev_swing_low.price:
                        bos_list.append(BOS(
                            index=point.index,
                            direction='bearish',
                            broken_level=prev_swing_low.price,
                            confirmation_price=segment['low'].min(),
                            strength=abs(segment['low'].min() - prev_swing_low.price) / prev_swing_low.price
                        ))
                
                prev_swing_high = point
                
            elif point.point_type == 'low':
                # Check if we broke previous swing high (bullish BOS)
                if prev_swing_high and point.index > prev_swing_high.index:
                    # Check if price went above prev high before this low
                    segment = data.iloc[prev_swing_high.index:point.index+1]
                    if segment['high'].max() > prev_swing_high.price:
                        bos_list.append(BOS(
                            index=point.index,
                            direction='bullish',
                            broken_level=prev_swing_high.price,
                            confirmation_price=segment['high'].max(),
                            strength=abs(segment['high'].max() - prev_swing_high.price) / prev_swing_high.price
                        ))
                
                prev_swing_low = point
        
        return bos_list
    
    def detect_choch(self, data: pd.DataFrame) -> List[CHoCH]:
        """
        Detect Change of Character (CHoCH).
        Indicates potential trend reversal when structure breaks counter to the trend.
        """
        swing_points = self.find_swing_points(data)
        choch_list = []
        
        # Determine current trend by comparing highs and lows
        if len(swing_points) < 4:
            return choch_list
        
        for i in range(2, len(swing_points)):
            prev_prev = swing_points[i-2]
            prev = swing_points[i-1]
            current = swing_points[i]
            
            # Bullish CHoCH: In downtrend, price breaks above previous swing high
            if (prev_prev.point_type == 'high' and prev.point_type == 'low' and 
                current.point_type == 'high'):
                if current.price > prev_prev.price:
                    choch_list.append(CHoCH(
                        index=current.index,
                        from_trend='bearish',
                        to_trend='bullish',
                        reversal_level=prev_prev.price,
                        strength=(current.price - prev_prev.price) / prev_prev.price
                    ))
            
            # Bearish CHoCH: In uptrend, price breaks below previous swing low
            if (prev_prev.point_type == 'low' and prev.point_type == 'high' and 
                current.point_type == 'low'):
                if current.price < prev_prev.price:
                    choch_list.append(CHoCH(
                        index=current.index,
                        from_trend='bullish',
                        to_trend='bearish',
                        reversal_level=prev_prev.price,
                        strength=(prev_prev.price - current.price) / prev_prev.price
                    ))
        
        return choch_list
    
    def detect_liquidity_sweeps(self, data: pd.DataFrame) -> List[LiquiditySweep]:
        """
        Detect liquidity sweeps (stop hunts).
        Price briefly breaks a level then reverses - indicates stop loss hunting.
        """
        swing_points = self.find_swing_points(data)
        sweeps = []
        
        for point in swing_points:
            # Look ahead after this swing point
            start_idx = point.index
            end_idx = min(point.index + 10, len(data) - 1)
            
            if point.point_type == 'high':
                # Buy-side liquidity sweep: price spikes above high then reverses down
                segment = data.iloc[start_idx:end_idx+1]
                max_idx = segment['high'].idxmax()
                max_price = segment['high'].max()
                
                # Check if price reversed significantly after the spike
                if max_price > point.price:
                    post_spike = data.iloc[max_idx:end_idx+1]
                    if len(post_spike) > 2 and post_spike['close'].iloc[-1] < point.price:
                        sweeps.append(LiquiditySweep(
                            index=max_idx,
                            sweep_type='buy_side',
                            swept_level=point.price,
                            reversal_confirmed=True
                        ))
            
            elif point.point_type == 'low':
                # Sell-side liquidity sweep: price spikes below low then reverses up
                segment = data.iloc[start_idx:end_idx+1]
                min_idx = segment['low'].idxmin()
                min_price = segment['low'].min()
                
                # Check if price reversed significantly after the spike
                if min_price < point.price:
                    post_spike = data.iloc[min_idx:end_idx+1]
                    if len(post_spike) > 2 and post_spike['close'].iloc[-1] > point.price:
                        sweeps.append(LiquiditySweep(
                            index=min_idx,
                            sweep_type='sell_side',
                            swept_level=point.price,
                            reversal_confirmed=True
                        ))
        
        return sweeps
    
    def identify_premium_discount_zones(self, data: pd.DataFrame, lookback: int = 50) -> Dict:
        """
        Identify if current price is in premium (expensive) or discount (cheap) zone.
        Uses recent high/low range.
        """
        recent_data = data.tail(lookback)
        range_high = recent_data['high'].max()
        range_low = recent_data['low'].min()
        current_price = data['close'].iloc[-1]
        
        # Calculate position in range (0 = low, 1 = high)
        if range_high == range_low:
            position = 0.5
        else:
            position = (current_price - range_low) / (range_high - range_low)
        
        # Premium = top 30% of range, Discount = bottom 30%
        if position >= 0.7:
            zone = 'premium'
            description = 'Price in premium zone - expensive area, good for sells'
        elif position <= 0.3:
            zone = 'discount'
            description = 'Price in discount zone - cheap area, good for buys'
        else:
            zone = 'equilibrium'
            description = 'Price in equilibrium zone - neutral area'
        
        return {
            'zone': zone,
            'position': position,
            'description': description,
            'range_high': range_high,
            'range_low': range_low
        }
    
    
    def detect_fvg(self, data: pd.DataFrame) -> List[Dict]:
        """
        Detect Fair Value Gaps (Imbalances).
        """
        fvgs = []
        for i in range(1, len(data) - 1):
            curr = data.iloc[i]
            prev = data.iloc[i-1]
            next_c = data.iloc[i+1]
            
            # Bullish FVG: Low of candle i+1 > High of candle i-1
            if next_c['low'] > prev['high']:
                fvgs.append({
                    'type': 'bullish',
                    'index': i,
                    'top': next_c['low'],
                    'bottom': prev['high'],
                    'visualization': {'y1': prev['high'], 'y2': next_c['low'], 'x1': i, 'color': 'green'}
                })
            
            # Bearish FVG: High of candle i+1 < Low of candle i-1
            if next_c['high'] < prev['low']:
                fvgs.append({
                    'type': 'bearish',
                    'index': i,
                    'top': prev['low'],
                    'bottom': next_c['high'],
                    'visualization': {'y1': next_c['high'], 'y2': prev['low'], 'x1': i, 'color': 'red'}
                })
        return fvgs

    def detect_order_blocks(self, data: pd.DataFrame) -> List[Dict]:
        """
        Detect Order Blocks with visualization coords.
        """
        obs = []
        # Simplified OB: Last contrary candle before a strong structural break
        # We use Swing Points to identify structure breaks first, then find the OB
        
        # For this iteration, we use the candle definition:
        # Bullish OB: Last bearish candle before a sequence of 3 bullish candles or a big move
        for i in range(5, len(data) - 5):
            curr = data.iloc[i]
            
            # Bullish OB Criteria:
            # 1. Current is Red (Close < Open)
            # 2. Price subsequently explodes up (next 3 candles close higher)
            if curr['close'] < curr['open']:
                subsequent = data.iloc[i+1:i+4]
                if all(c > curr['high'] for c in subsequent['close']):
                    obs.append({
                        'type': 'bullish',
                        'index': i,
                        'top': curr['high'],
                        'bottom': curr['low'],
                        'visualization': {'y1': curr['low'], 'y2': curr['high'], 'x1': i, 'color': 'rgba(0,255,0,0.3)'}
                    })

            # Bearish OB Criteria
            # 1. Current is Green (Close > Open)
            # 2. Price subsequently crashes down
            if curr['close'] > curr['open']:
                subsequent = data.iloc[i+1:i+4]
                if all(c < curr['low'] for c in subsequent['close']):
                    obs.append({
                        'type': 'bearish',
                        'index': i,
                        'top': curr['high'],
                        'bottom': curr['low'],
                        'visualization': {'y1': curr['low'], 'y2': curr['high'], 'x1': i, 'color': 'rgba(255,0,0,0.3)'}
                    })
        return obs

    def analyze(self, data: pd.DataFrame) -> Dict:
        """
        Comprehensive ICT analysis.
        """
        bos_signals = self.detect_bos(data)
        choch_signals = self.detect_choch(data)
        liquidity_sweeps = self.detect_liquidity_sweeps(data)
        premium_discount = self.identify_premium_discount_zones(data)
        fvgs = self.detect_fvg(data)
        obs = self.detect_order_blocks(data)
        
        # Get recent signals (last 10 candles)
        recent_bos = [b for b in bos_signals if len(data) - b.index < 10]
        recent_choch = [c for c in choch_signals if len(data) - c.index < 10]
        recent_sweeps = [s for s in liquidity_sweeps if len(data) - s.index < 10]
        
        return {
            'bos': recent_bos,
            'choch': recent_choch,
            'liquidity_sweeps': recent_sweeps,
            'premium_discount': premium_discount,
            'fvgs': fvgs[-5:] if fvgs else [], # Return last 5
            'order_blocks': obs[-5:] if obs else [], # Return last 5
            'total_bos': len(bos_signals),
            'total_choch': len(choch_signals),
            'total_sweeps': len(liquidity_sweeps)
        }
