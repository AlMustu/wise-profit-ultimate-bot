import pandas as pd
import numpy as np
from typing import List, Dict, Tuple, Optional
from dataclasses import dataclass, asdict
from itertools import combinations

@dataclass
class Trendline:
    type: str          # 'support' or 'resistance'
    slope: float       # Price change per bar
    intercept: float   # Price at bar 0
    score: float       # Quality score (0-1): R² * touch_count / max_touches
    touches: int       # How many pivots respect it
    start_index: int
    end_index: int
    current_value: float   # Projected trendline price at the latest bar
    distance_pct: float    # How far current price is from this line (%)
    broken: bool           # Has price closed beyond the line?

    def to_dict(self):
        return asdict(self)


class TrendlineAnalyzer:
    """
    Automated Trendline Detection using Pivot-Linking and RANSAC-style fitting.
    Supports:
      - Wick trendlines (highs/lows)
      - Body trendlines (open/close extremes)
      - Proximity scoring  (is price near a trendline?)
      - Break detection     (has price broken through?)
      - Quality ranking     (R², touch count, recency)
    """

    # ── Pivot Detection ──────────────────────────────────────────────────────

    def _find_pivots(self, series: pd.Series, order: int = 5) -> np.ndarray:
        """
        Returns indices of local extrema.
        `order` = number of bars on each side that must be lower/higher.
        """
        indices = []
        vals = series.values
        n = len(vals)
        for i in range(order, n - order):
            # Check if it's a local max
            if all(vals[i] >= vals[i - j] for j in range(1, order + 1)) and \
               all(vals[i] >= vals[i + j] for j in range(1, order + 1)):
                indices.append(i)
            # Check if it's a local min
            elif all(vals[i] <= vals[i - j] for j in range(1, order + 1)) and \
                 all(vals[i] <= vals[i + j] for j in range(1, order + 1)):
                indices.append(i)
        return np.array(indices)

    def _find_peaks(self, series: pd.Series, order: int = 5) -> np.ndarray:
        """Returns indices of local maxima only."""
        indices = []
        vals = series.values
        n = len(vals)
        for i in range(order, n - order):
            if all(vals[i] >= vals[i - j] for j in range(1, order + 1)) and \
               all(vals[i] >= vals[i + j] for j in range(1, order + 1)):
                indices.append(i)
        return np.array(indices)

    def _find_valleys(self, series: pd.Series, order: int = 5) -> np.ndarray:
        """Returns indices of local minima only."""
        indices = []
        vals = series.values
        n = len(vals)
        for i in range(order, n - order):
            if all(vals[i] <= vals[i - j] for j in range(1, order + 1)) and \
               all(vals[i] <= vals[i + j] for j in range(1, order + 1)):
                indices.append(i)
        return np.array(indices)

    # ── Core Fitting ─────────────────────────────────────────────────────────

    def _fit_best_line(
        self,
        x_indices: np.ndarray,
        y_values: np.ndarray,
        all_y: pd.Series,
        tl_type: str,
        tolerance_pct: float = 0.005,
        min_touches: int = 2,
    ) -> List[Trendline]:
        """
        Try all 2-point combinations among the given pivots, then count how
        many *other* pivots the resulting line 'touches' within `tolerance_pct`.
        Returns trendlines sorted by quality (best first).
        """
        if len(x_indices) < 2:
            return []

        n_bars = len(all_y)
        current_price = float(all_y.iloc[-1])
        candidates: List[Trendline] = []

        for i, j in combinations(range(len(x_indices)), 2):
            x0, x1 = float(x_indices[i]), float(x_indices[j])
            y0, y1 = float(y_values[i]), float(y_values[j])
            if x1 == x0:
                continue

            slope = (y1 - y0) / (x1 - x0)
            intercept = y0 - slope * x0

            # --- Count touches ------------------------------------------------
            touches = 0
            for k in range(len(x_indices)):
                predicted = slope * x_indices[k] + intercept
                if abs(predicted - y_values[k]) / max(y_values[k], 1e-9) <= tolerance_pct:
                    touches += 1

            if touches < min_touches:
                continue

            # --- Quality score ------------------------------------------------
            # R² on the touching pivots
            predicted_all = slope * x_indices + intercept
            ss_res = np.sum((y_values - predicted_all) ** 2)
            ss_tot = np.sum((y_values - np.mean(y_values)) ** 2)
            r_squared = 1 - (ss_res / max(ss_tot, 1e-9))
            r_squared = max(0.0, min(1.0, r_squared))

            quality = r_squared * (touches / max(len(x_indices), 1))

            # --- Current projected value & proximity --------------------------
            current_value = slope * (n_bars - 1) + intercept
            distance_pct = (current_price - current_value) / max(abs(current_value), 1e-9)

            # --- Break detection ----------------------------------------------
            if tl_type == "support":
                broken = current_price < current_value * (1 - tolerance_pct)
            else:  # resistance
                broken = current_price > current_value * (1 + tolerance_pct)

            candidates.append(Trendline(
                type=tl_type,
                slope=round(slope, 6),
                intercept=round(intercept, 4),
                score=round(quality, 4),
                touches=touches,
                start_index=int(x_indices[0]),
                end_index=int(x_indices[-1]),
                current_value=round(current_value, 4),
                distance_pct=round(distance_pct, 6),
                broken=broken,
            ))

        # De-duplicate near-identical lines (within 0.5% slope + intercept)
        unique: List[Trendline] = []
        for c in sorted(candidates, key=lambda t: -t.score):
            is_dup = False
            for u in unique:
                if abs(c.slope - u.slope) < 0.001 and \
                   abs(c.intercept - u.intercept) / max(abs(u.intercept), 1) < 0.005:
                    is_dup = True
                    break
            if not is_dup:
                unique.append(c)

        return unique[:5]  # Top 5

    # ── Public Interface ─────────────────────────────────────────────────────

    def analyze(self, data: pd.DataFrame, pivot_order: int = 5) -> Dict:
        """
        Detects support & resistance trendlines on both wicks and bodies.

        Returns
        -------
        {
            "support":    [Trendline, ...],
            "resistance": [Trendline, ...],
            "count":      int,
            "nearest_support":    Trendline | None,
            "nearest_resistance": Trendline | None,
            "price_near_trendline": bool,
            "trendline_broken":     bool,
        }
        """
        if len(data) < 30:
            return {
                "support": [], "resistance": [], "count": 0,
                "nearest_support": None, "nearest_resistance": None,
                "price_near_trendline": False, "trendline_broken": False,
            }

        highs = data['high']
        lows = data['low']

        # Pivot detection
        peak_idx = self._find_peaks(highs, order=pivot_order)
        valley_idx = self._find_valleys(lows, order=pivot_order)

        # Fallback to smaller order if not enough pivots found
        if len(peak_idx) < 3:
            peak_idx = self._find_peaks(highs, order=max(3, pivot_order - 2))
        if len(valley_idx) < 3:
            valley_idx = self._find_valleys(lows, order=max(3, pivot_order - 2))

        # ── Resistance lines from highs ──────────────────────────────────────
        res_lines: List[Trendline] = []
        if len(peak_idx) >= 2:
            peak_prices = highs.iloc[peak_idx].values
            res_lines = self._fit_best_line(
                peak_idx.astype(float), peak_prices,
                data['close'], tl_type="resistance",
            )

        # ── Support lines from lows ──────────────────────────────────────────
        sup_lines: List[Trendline] = []
        if len(valley_idx) >= 2:
            valley_prices = lows.iloc[valley_idx].values
            sup_lines = self._fit_best_line(
                valley_idx.astype(float), valley_prices,
                data['close'], tl_type="support",
            )

        # ── Nearest lines & proximity flags ──────────────────────────────────
        current_price = float(data['close'].iloc[-1])
        near_threshold = 0.008  # 0.8 %

        nearest_sup = None
        nearest_res = None

        for s in sup_lines:
            if nearest_sup is None or abs(s.distance_pct) < abs(nearest_sup.distance_pct):
                nearest_sup = s

        for r in res_lines:
            if nearest_res is None or abs(r.distance_pct) < abs(nearest_res.distance_pct):
                nearest_res = r

        price_near = False
        if nearest_sup and abs(nearest_sup.distance_pct) <= near_threshold:
            price_near = True
        if nearest_res and abs(nearest_res.distance_pct) <= near_threshold:
            price_near = True

        any_broken = any(t.broken for t in sup_lines + res_lines)

        return {
            "support": [t.to_dict() for t in sup_lines],
            "resistance": [t.to_dict() for t in res_lines],
            "count": len(sup_lines) + len(res_lines),
            "nearest_support": nearest_sup.to_dict() if nearest_sup else None,
            "nearest_resistance": nearest_res.to_dict() if nearest_res else None,
            "price_near_trendline": price_near,
            "trendline_broken": any_broken,
        }

    # ── Scoring helper (used by analyze_weighted) ────────────────────────────

    def score_trendline_bias(self, data: pd.DataFrame) -> float:
        """
        Returns a float score for use in the weighted scoring system.
        Positive = bullish (price bouncing off support / breaking resistance),
        Negative = bearish (price rejected at resistance / breaking support).
        Range roughly -2.0 … +2.0.
        """
        result = self.analyze(data)
        score = 0.0

        # Price sitting on support → bullish bounce expected
        ns = result.get("nearest_support")
        if ns:
            dist = ns["distance_pct"]
            if abs(dist) < 0.008:
                score += 0.8   # Close to support → bullish
            if ns["broken"]:
                score -= 1.2   # Support broken → bearish

        # Price sitting at resistance → bearish rejection expected
        nr = result.get("nearest_resistance")
        if nr:
            dist = nr["distance_pct"]
            if abs(dist) < 0.008:
                score -= 0.8   # Close to resistance → bearish
            if nr["broken"]:
                score += 1.2   # Resistance broken → bullish

        return round(score, 4)
