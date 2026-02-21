import pandas as pd
import numpy as np
from typing import List, Dict, Optional
from dataclasses import dataclass
from app.engine.patterns.ict_advanced import AdvancedICT

@dataclass
class HarmonicPattern:
    name: str # Gartley, Butterfly, Bat, Crab, ABCD
    direction: str # bullish, bearish
    start_index: int
    end_index: int
    d_point: float
    confidence: float

class HarmonicPatterns:
    """
    Detects Harmonic Patterns: ABCD, Gartley, Bat, Butterfly, Crab.
    Based on XABCD Fibonacci ratios.
    """
    
    def __init__(self):
        self.ict = AdvancedICT() # Reuse swing point logic
        self.error_tolerance = 0.10 # 10% tolerance for ratios
        
    def check_ratio(self, val1, val2, target, tol=0.10):
        if val2 == 0: return False
        ratio = abs(val1 / val2)
        return abs(ratio - target) <= (target * tol)
        
    def detect_patterns(self, data: pd.DataFrame) -> List[HarmonicPattern]:
        patterns = []
        swing_points = self.ict.find_swing_points(data, window=5)
        
        if len(swing_points) < 5:
            return patterns
            
        # Iterate through groups of 5 swing points (X, A, B, C, D)
        for i in range(len(swing_points) - 4):
            pts = swing_points[i:i+5]
            
            # Check for alternating highs/lows
            if not self._is_alternating(pts):
                continue
                
            X, A, B, C, D = pts
            
            # Calculate leg lengths (vertical distance)
            XA = abs(A.price - X.price)
            AB = abs(B.price - A.price)
            BC = abs(C.price - B.price)
            CD = abs(D.price - C.price)
            AD = abs(D.price - A.price) # Total XA retracement usually
            
            # Calculate Retracements
            # B Retracement of XA
            params = {
                'XB': abs(B.price - A.price) / XA if XA != 0 else 0, # Should be formulated relative to XA leg
                'AC': abs(C.price - B.price) / AB if AB != 0 else 0,
                'BD': abs(D.price - C.price) / BC if BC != 0 else 0,
                'XD': abs(D.price - X.price) / XA if XA != 0 else 0
            }
            
            # Direction
            direction = 'bullish' if D.point_type == 'low' else 'bearish'
            # Bullish Pattern: X(Low), A(High), B(Low), C(High), D(Low) -> Buy at D
            # Bearish Pattern: X(High), A(Low), B(High), C(Low), D(High) -> Sell at D
            
            # GARTLEY
            # B: 0.618 XA
            # C: 0.382 or 0.886 AB
            # D: 1.272 (if C is 0.382) or 1.618 BC
            # D: 0.786 XA
            if self.check_ratio(B.price - X.price, A.price - X.price, 0.618, 0.15) and \
               self.check_ratio(D.price - X.price, A.price - X.price, 0.786, 0.15):
               patterns.append(HarmonicPattern('Gartley', direction, X.index, D.index, D.price, 0.85))
               
            # BAT
            # B: 0.382 or 0.50 XA
            # D: 0.886 XA
            elif (self.check_ratio(B.price - X.price, A.price - X.price, 0.382, 0.15) or \
                  self.check_ratio(B.price - X.price, A.price - X.price, 0.50, 0.15)) and \
                  self.check_ratio(D.price - X.price, A.price - X.price, 0.886, 0.15):
                  patterns.append(HarmonicPattern('Bat', direction, X.index, D.index, D.price, 0.85))
            
            # BUTTERFLY
            # B: 0.786 XA
            # D: 1.27 or 1.618 XA
            elif self.check_ratio(B.price - X.price, A.price - X.price, 0.786, 0.15) and \
                 (self.check_ratio(D.price - X.price, A.price - X.price, 1.27, 0.15) or \
                  self.check_ratio(D.price - X.price, A.price - X.price, 1.618, 0.15)):
                  patterns.append(HarmonicPattern('Butterfly', direction, X.index, D.index, D.price, 0.80))
            # CRAB
            # B: 0.382 - 0.618 XA
            # D: 1.618 XA
            elif (self.check_ratio(B.price - X.price, A.price - X.price, 0.382, 0.2) or \
                  self.check_ratio(B.price - X.price, A.price - X.price, 0.618, 0.2)) and \
                  self.check_ratio(D.price - X.price, A.price - X.price, 1.618, 0.15):
                  patterns.append(HarmonicPattern('Crab', direction, X.index, D.index, D.price, 0.85))

            # ABCD (Simple)
            # AB = CD (Time/Price)
            # C: 0.618 or 0.786 AB
            # D: 1.27 or 1.618 BC
            # check AB=CD price parity
            if self.check_ratio(AB, CD, 1.0, 0.2):
                patterns.append(HarmonicPattern('ABCD', direction, A.index, D.index, D.price, 0.75))

        return patterns

    def _is_alternating(self, points):
        """Check if points alternate High/Low or Low/High."""
        types = [p.point_type for p in points]
        return types == ['high', 'low', 'high', 'low', 'high'] or \
               types == ['low', 'high', 'low', 'high', 'low']
