import logging
import pandas as pd
import numpy as np
from typing import Dict, List, Tuple
from dataclasses import dataclass

logger = logging.getLogger(__name__)
from app.engine.patterns.ict_advanced import AdvancedICT
from app.engine.patterns.chart_patterns import ChartPatterns
from app.engine.patterns.candlestick_patterns import CandlestickPatterns
from app.engine.patterns.fibonacci_tools import FibonacciTools
from app.engine.patterns.harmonic_patterns import HarmonicPatterns
from app.engine.patterns.trendline_analyzer import TrendlineAnalyzer
from app.engine.patterns.ict_killzones import ict_killzones

@dataclass
class TechnicalSignal:
    signal_type: str  # 'BUY', 'SELL', 'NEUTRAL'
    strength: float  # 0-1
    reason: str
    indicators: Dict

class TechnicalAnalysisEngine:
    """
    Advanced Technical Analysis Engine with detailed reasoning.
    Implements ICT concepts, patterns, and traditional indicators.
    """
    
    def __init__(self):
        self.ict_advanced = AdvancedICT()
        self.chart_patterns = ChartPatterns()
        self.candlestick_patterns = CandlestickPatterns()
        self.fibonacci = FibonacciTools()
        self.harmonic_patterns = HarmonicPatterns()
        self.trendline_analyzer = TrendlineAnalyzer()
        self.killzones = ict_killzones

    # ------------------------------------------------------------------ #
    #                     CORE INDICATOR CALCULATIONS                     #
    # ------------------------------------------------------------------ #
    
    def calculate_ema(self, data: pd.DataFrame, period: int) -> pd.Series:
        """Calculate Exponential Moving Average."""
        return data['close'].ewm(span=period, adjust=False).mean()
    
    def calculate_rsi(self, data: pd.DataFrame, period: int = 14) -> pd.Series:
        """Calculate Relative Strength Index."""
        delta = data['close'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        return rsi
    
    def calculate_atr(self, data: pd.DataFrame, period: int = 14) -> pd.Series:
        """Calculate Average True Range."""
        high_low = data['high'] - data['low']
        high_close = np.abs(data['high'] - data['close'].shift())
        low_close = np.abs(data['low'] - data['close'].shift())
        ranges = pd.concat([high_low, high_close, low_close], axis=1)
        true_range = np.max(ranges, axis=1)
        atr = true_range.rolling(period).mean()
        return atr
        
    def calculate_vwap(self, data: pd.DataFrame) -> pd.Series:
        """Calculate Volume Weighted Average Price."""
        v = data['volume']
        tp = (data['high'] + data['low'] + data['close']) / 3
        return (tp * v).cumsum() / v.cumsum()

    # ------------------------------------------------------------------ #
    #                     NEW INDICATOR CALCULATIONS                      #
    # ------------------------------------------------------------------ #

    def calculate_macd(self, data: pd.DataFrame,
                       fast: int = 12, slow: int = 26, signal: int = 9) -> Dict:
        """Full MACD: line, signal, histogram, crossover state."""
        ema_fast = data['close'].ewm(span=fast, adjust=False).mean()
        ema_slow = data['close'].ewm(span=slow, adjust=False).mean()
        macd_line = ema_fast - ema_slow
        signal_line = macd_line.ewm(span=signal, adjust=False).mean()
        histogram = macd_line - signal_line

        crossover = "none"
        if len(histogram) >= 2:
            if histogram.iloc[-1] > 0 and histogram.iloc[-2] <= 0:
                crossover = "bullish"
            elif histogram.iloc[-1] < 0 and histogram.iloc[-2] >= 0:
                crossover = "bearish"

        return {
            "macd_line": float(macd_line.iloc[-1]),
            "signal_line": float(signal_line.iloc[-1]),
            "histogram": float(histogram.iloc[-1]),
            "crossover": crossover,
            "trend": "bullish" if macd_line.iloc[-1] > 0 else "bearish",
        }

    def calculate_stochastic(self, data: pd.DataFrame,
                              k_period: int = 14, d_period: int = 3) -> Dict:
        """Stochastic %K / %D oscillator."""
        low_min = data['low'].rolling(k_period).min()
        high_max = data['high'].rolling(k_period).max()
        denom = high_max - low_min
        denom = denom.replace(0, np.nan)
        k = 100 * (data['close'] - low_min) / denom
        d = k.rolling(d_period).mean()
        return {
            "k": float(k.iloc[-1]) if not np.isnan(k.iloc[-1]) else 50.0,
            "d": float(d.iloc[-1]) if not np.isnan(d.iloc[-1]) else 50.0,
            "overbought": float(k.iloc[-1]) > 80 if not np.isnan(k.iloc[-1]) else False,
            "oversold": float(k.iloc[-1]) < 20 if not np.isnan(k.iloc[-1]) else False,
            "crossover": "bullish" if (len(k) >= 2 and k.iloc[-1] > d.iloc[-1] and k.iloc[-2] <= d.iloc[-2]) else
                         "bearish" if (len(k) >= 2 and k.iloc[-1] < d.iloc[-1] and k.iloc[-2] >= d.iloc[-2]) else "none",
        }

    def calculate_adx(self, data: pd.DataFrame, period: int = 14) -> Dict:
        """ADX with DI+ / DI- directional index."""
        high = data['high']
        low = data['low']
        close = data['close']

        plus_dm = high.diff()
        minus_dm = -low.diff()
        plus_dm[plus_dm < 0] = 0
        minus_dm[minus_dm < 0] = 0

        # When both move, keep the larger
        mask = plus_dm > minus_dm
        minus_dm[mask & (plus_dm > 0)] = 0
        mask2 = minus_dm > plus_dm
        plus_dm[mask2 & (minus_dm > 0)] = 0

        atr = self.calculate_atr(data, period)
        atr_safe = atr.replace(0, np.nan)

        plus_di = 100 * (plus_dm.rolling(period).mean() / atr_safe)
        minus_di = 100 * (minus_dm.rolling(period).mean() / atr_safe)
        dx = 100 * np.abs(plus_di - minus_di) / (plus_di + minus_di).replace(0, np.nan)
        adx = dx.rolling(period).mean()

        adx_val = float(adx.iloc[-1]) if not np.isnan(adx.iloc[-1]) else 20.0
        pdi = float(plus_di.iloc[-1]) if not np.isnan(plus_di.iloc[-1]) else 0.0
        mdi = float(minus_di.iloc[-1]) if not np.isnan(minus_di.iloc[-1]) else 0.0

        return {
            "adx": adx_val,
            "plus_di": pdi,
            "minus_di": mdi,
            "trending": adx_val > 25,
            "strong_trend": adx_val > 40,
            "di_bullish": pdi > mdi,
        }

    def calculate_bollinger(self, data: pd.DataFrame,
                             period: int = 20, std_dev: float = 2.0) -> Dict:
        """Bollinger Bands with width and %B."""
        sma = data['close'].rolling(period).mean()
        std = data['close'].rolling(period).std()
        upper = sma + std_dev * std
        lower = sma - std_dev * std
        price = data['close'].iloc[-1]
        bw = (upper - lower) / sma  # bandwidth
        pct_b = (price - lower.iloc[-1]) / (upper.iloc[-1] - lower.iloc[-1]) if (upper.iloc[-1] - lower.iloc[-1]) != 0 else 0.5
        return {
            "upper": float(upper.iloc[-1]),
            "middle": float(sma.iloc[-1]),
            "lower": float(lower.iloc[-1]),
            "bandwidth": float(bw.iloc[-1]) if not np.isnan(bw.iloc[-1]) else 0,
            "pct_b": float(pct_b),
            "squeeze": float(bw.iloc[-1]) < 0.04 if not np.isnan(bw.iloc[-1]) else False,
        }

    def calculate_keltner(self, data: pd.DataFrame,
                           ema_period: int = 20, atr_mult: float = 1.5) -> Dict:
        """Keltner Channel based on EMA + ATR."""
        ema = self.calculate_ema(data, ema_period)
        atr = self.calculate_atr(data, 14)
        upper = ema + atr_mult * atr
        lower = ema - atr_mult * atr
        price = data['close'].iloc[-1]
        return {
            "upper": float(upper.iloc[-1]),
            "middle": float(ema.iloc[-1]),
            "lower": float(lower.iloc[-1]),
            "above_upper": price > float(upper.iloc[-1]),
            "below_lower": price < float(lower.iloc[-1]),
        }

    def calculate_ichimoku(self, data: pd.DataFrame) -> Dict:
        """Ichimoku Cloud: Tenkan-sen, Kijun-sen, Senkou spans, Chikou."""
        n = len(data)
        tenkan_p, kijun_p, senkou_b_p = 9, 26, 52

        def midline(series, p):
            return (series.rolling(p).max() + series.rolling(p).min()) / 2

        tenkan = midline(data['close'], tenkan_p)
        kijun = midline(data['close'], kijun_p)
        senkou_a = ((tenkan + kijun) / 2)
        senkou_b = midline(data['close'], senkou_b_p)
        price = data['close'].iloc[-1]

        cloud_top = max(float(senkou_a.iloc[-1]), float(senkou_b.iloc[-1]))
        cloud_bottom = min(float(senkou_a.iloc[-1]), float(senkou_b.iloc[-1]))
        above_cloud = price > cloud_top
        below_cloud = price < cloud_bottom
        inside_cloud = not above_cloud and not below_cloud

        tk_cross = "none"
        if len(tenkan) >= 2:
            if tenkan.iloc[-1] > kijun.iloc[-1] and tenkan.iloc[-2] <= kijun.iloc[-2]:
                tk_cross = "bullish"
            elif tenkan.iloc[-1] < kijun.iloc[-1] and tenkan.iloc[-2] >= kijun.iloc[-2]:
                tk_cross = "bearish"

        return {
            "tenkan": float(tenkan.iloc[-1]),
            "kijun": float(kijun.iloc[-1]),
            "senkou_a": float(senkou_a.iloc[-1]),
            "senkou_b": float(senkou_b.iloc[-1]),
            "cloud_top": cloud_top,
            "cloud_bottom": cloud_bottom,
            "above_cloud": above_cloud,
            "below_cloud": below_cloud,
            "inside_cloud": inside_cloud,
            "tk_cross": tk_cross,
        }

    # ---- Volume Analysis ---- #

    def detect_volume_spikes(self, data: pd.DataFrame, threshold: float = 2.0) -> Dict:
        """Detect volume spikes relative to 20-period average."""
        vol = data['volume']
        avg_vol = vol.rolling(20).mean()
        ratio = vol / avg_vol.replace(0, np.nan)
        current_ratio = float(ratio.iloc[-1]) if not np.isnan(ratio.iloc[-1]) else 1.0
        spike = current_ratio >= threshold

        # Volume trend (3-bar rising/falling)
        vol_trend = "neutral"
        if len(vol) >= 3:
            if vol.iloc[-1] > vol.iloc[-2] > vol.iloc[-3]:
                vol_trend = "rising"
            elif vol.iloc[-1] < vol.iloc[-2] < vol.iloc[-3]:
                vol_trend = "falling"

        # Volume exhaustion: spike on reversal candle
        exhaustion = False
        if spike and len(data) >= 2:
            prev_dir = data['close'].iloc[-2] - data['open'].iloc[-2]
            curr_dir = data['close'].iloc[-1] - data['open'].iloc[-1]
            if prev_dir * curr_dir < 0:  # direction flipped
                exhaustion = True

        return {
            "current_volume": float(vol.iloc[-1]),
            "avg_volume": float(avg_vol.iloc[-1]) if not np.isnan(avg_vol.iloc[-1]) else 0,
            "ratio": current_ratio,
            "spike": spike,
            "vol_trend": vol_trend,
            "exhaustion": exhaustion,
        }

    # ---- Divergence Detection ---- #

    def detect_divergences(self, data: pd.DataFrame, lookback: int = 20) -> Dict:
        """Detect RSI & MACD divergence vs price."""
        result = {"rsi_divergence": "none", "macd_divergence": "none"}
        if len(data) < lookback + 5:
            return result

        close = data['close'].values
        rsi = self.calculate_rsi(data).values

        seg = close[-lookback:]
        rsi_seg = rsi[-lookback:]

        # Find two swing lows / highs in the segment
        # Simplified pivot detection
        def find_pivots(arr, kind='low'):
            pivots = []
            for i in range(2, len(arr) - 2):
                if kind == 'low' and arr[i] < arr[i-1] and arr[i] < arr[i-2] and arr[i] < arr[i+1] and arr[i] < arr[i+2]:
                    pivots.append((i, arr[i]))
                elif kind == 'high' and arr[i] > arr[i-1] and arr[i] > arr[i-2] and arr[i] > arr[i+1] and arr[i] > arr[i+2]:
                    pivots.append((i, arr[i]))
            return pivots

        price_lows = find_pivots(seg, 'low')
        price_highs = find_pivots(seg, 'high')

        # Bullish divergence: price LL, RSI HL
        if len(price_lows) >= 2:
            p1, p2 = price_lows[-2], price_lows[-1]
            if p2[1] < p1[1] and rsi_seg[p2[0]] > rsi_seg[p1[0]]:
                result["rsi_divergence"] = "bullish"
            elif p2[1] > p1[1] and rsi_seg[p2[0]] < rsi_seg[p1[0]]:
                result["rsi_divergence"] = "hidden_bullish"

        # Bearish divergence: price HH, RSI LH
        if len(price_highs) >= 2:
            p1, p2 = price_highs[-2], price_highs[-1]
            if p2[1] > p1[1] and rsi_seg[p2[0]] < rsi_seg[p1[0]]:
                result["rsi_divergence"] = "bearish"
            elif p2[1] < p1[1] and rsi_seg[p2[0]] > rsi_seg[p1[0]]:
                result["rsi_divergence"] = "hidden_bearish"

        # MACD histogram divergence
        macd_data = self.calculate_macd(data)
        ema_fast = data['close'].ewm(span=12, adjust=False).mean()
        ema_slow = data['close'].ewm(span=26, adjust=False).mean()
        macd_hist = (ema_fast - ema_slow) - (ema_fast - ema_slow).ewm(span=9, adjust=False).mean()
        hist_seg = macd_hist.values[-lookback:]

        hist_lows = find_pivots(hist_seg, 'low')
        hist_highs = find_pivots(hist_seg, 'high')

        if len(price_lows) >= 2 and len(hist_lows) >= 2:
            pp1, pp2 = price_lows[-2], price_lows[-1]
            hp1, hp2 = hist_lows[-2], hist_lows[-1]
            if pp2[1] < pp1[1] and hp2[1] > hp1[1]:
                result["macd_divergence"] = "bullish"

        if len(price_highs) >= 2 and len(hist_highs) >= 2:
            pp1, pp2 = price_highs[-2], price_highs[-1]
            hp1, hp2 = hist_highs[-2], hist_highs[-1]
            if pp2[1] > pp1[1] and hp2[1] < hp1[1]:
                result["macd_divergence"] = "bearish"

        return result

    # ---- Market Structure ---- #

    def detect_market_structure(self, data: pd.DataFrame, lookback: int = 30) -> Dict:
        """Detect HH/HL/LH/LL swing structure."""
        if len(data) < lookback:
            return {"structure": "unknown", "swing_highs": [], "swing_lows": []}

        seg = data.tail(lookback)
        highs, lows = [], []

        for i in range(2, len(seg) - 2):
            if seg['high'].iloc[i] > seg['high'].iloc[i-1] and seg['high'].iloc[i] > seg['high'].iloc[i-2] and \
               seg['high'].iloc[i] > seg['high'].iloc[i+1] and seg['high'].iloc[i] > seg['high'].iloc[i+2]:
                highs.append(float(seg['high'].iloc[i]))
            if seg['low'].iloc[i] < seg['low'].iloc[i-1] and seg['low'].iloc[i] < seg['low'].iloc[i-2] and \
               seg['low'].iloc[i] < seg['low'].iloc[i+1] and seg['low'].iloc[i] < seg['low'].iloc[i+2]:
                lows.append(float(seg['low'].iloc[i]))

        structure = "unknown"
        if len(highs) >= 2 and len(lows) >= 2:
            hh = highs[-1] > highs[-2]
            hl = lows[-1] > lows[-2]
            lh = highs[-1] < highs[-2]
            ll = lows[-1] < lows[-2]
            if hh and hl:
                structure = "uptrend"
            elif lh and ll:
                structure = "downtrend"
            elif hh and ll:
                structure = "expanding"
            elif lh and hl:
                structure = "contracting"
            else:
                structure = "sideways"

        return {
            "structure": structure,
            "swing_highs": highs[-3:] if highs else [],
            "swing_lows": lows[-3:] if lows else [],
            "hh": highs[-1] > highs[-2] if len(highs) >= 2 else False,
            "hl": lows[-1] > lows[-2] if len(lows) >= 2 else False,
            "lh": highs[-1] < highs[-2] if len(highs) >= 2 else False,
            "ll": lows[-1] < lows[-2] if len(lows) >= 2 else False,
        }

    # ---- Psychological Levels ---- #

    def detect_psychological_levels(self, data: pd.DataFrame) -> List[float]:
        """Round-number / psychological S/R levels near current price."""
        price = data['close'].iloc[-1]
        magnitude = 10 ** (len(str(int(price))) - 1)
        if magnitude < 1:
            magnitude = 0.1
        step = magnitude / 10  # e.g. $100 step for $1000 range prices
        if step < 0.01:
            step = 0.01

        base = round(price / step) * step
        levels = []
        for mult in range(-3, 4):
            lvl = round(base + mult * step, 8)
            if lvl > 0:
                levels.append(lvl)
        return levels

    # ---- EMA Multi-Timeframe ---- #

    def calculate_ema_analysis(self, data: pd.DataFrame) -> Dict:
        """Full EMA analysis: 20/50/100/200 with crossover detection."""
        ema20 = self.calculate_ema(data, 20)
        ema50 = self.calculate_ema(data, 50)
        ema100 = self.calculate_ema(data, 100)
        ema200 = self.calculate_ema(data, 200)
        price = data['close'].iloc[-1]

        e20 = float(ema20.iloc[-1])
        e50 = float(ema50.iloc[-1])
        e100 = float(ema100.iloc[-1])
        e200 = float(ema200.iloc[-1])

        # Crossover detection
        golden_cross = False
        death_cross = False
        if len(ema50) >= 2 and len(ema200) >= 2:
            if ema50.iloc[-1] > ema200.iloc[-1] and ema50.iloc[-2] <= ema200.iloc[-2]:
                golden_cross = True
            elif ema50.iloc[-1] < ema200.iloc[-1] and ema50.iloc[-2] >= ema200.iloc[-2]:
                death_cross = True

        # Alignment
        perfect_bull = e20 > e50 > e100 > e200
        perfect_bear = e20 < e50 < e100 < e200

        # Price relative to EMAs (support/resistance)
        nearest_support_ema = None
        for ema_val, label in [(e20, 'ema20'), (e50, 'ema50'), (e100, 'ema100'), (e200, 'ema200')]:
            if price > ema_val:
                nearest_support_ema = label

        return {
            "ema20": e20, "ema50": e50, "ema100": e100, "ema200": e200,
            "golden_cross": golden_cross,
            "death_cross": death_cross,
            "perfect_bull_alignment": perfect_bull,
            "perfect_bear_alignment": perfect_bear,
            "price_above_200": price > e200,
            "nearest_support_ema": nearest_support_ema,
        }

    # ================================================================== #
    #                        run_full_analysis                            #
    # ================================================================== #

    def run_full_analysis(self, df: pd.DataFrame) -> Dict:
        """
        Runs ALL Elite Technical Analysis modules and aggregates results.
        Each sub-analysis is wrapped in try/except so a single failure
        doesn't kill all TA data (which would produce flat scores).
        """
        if df.empty:
            return {}
        
        result = {}
        
        # 1. Core Indicators (RSI, EMA trend, VWAP + NEW: MACD, Stochastic, ADX, Bollinger, Keltner, Ichimoku)
        try:
            rsi_series = self.calculate_rsi(df)
            rsi_val = float(rsi_series.iloc[-1]) if not rsi_series.empty else 50.0
            
            vwap_series = self.calculate_vwap(df)
            vwap_val = float(vwap_series.iloc[-1]) if not vwap_series.empty else float(df['close'].iloc[-1])

            ema_analysis = self.calculate_ema_analysis(df)
            ema_trend = "bullish" if ema_analysis["price_above_200"] else "bearish"

            macd_data = self.calculate_macd(df)
            stochastic = self.calculate_stochastic(df)
            adx_data = self.calculate_adx(df)
            bollinger = self.calculate_bollinger(df)
            keltner = self.calculate_keltner(df)
            ichimoku = self.calculate_ichimoku(df)

            atr = self.calculate_atr(df)
            atr_val = float(atr.iloc[-1]) if not np.isnan(atr.iloc[-1]) else 0.0

            result["indicators"] = {
                "rsi": rsi_val,
                "macd": macd_data,
                "ema_trend": ema_trend,
                "ema": ema_analysis,
                "vwap": vwap_val,
                "stochastic": stochastic,
                "adx": adx_data,
                "bollinger": bollinger,
                "keltner": keltner,
                "ichimoku": ichimoku,
                "atr": atr_val,
            }
        except Exception as e:
            logger.error(f"TA indicators failed: {e}")
            result["indicators"] = {
                "rsi": 50, "macd": {"trend": "neutral", "crossover": "none", "histogram": 0, "macd_line": 0, "signal_line": 0},
                "ema_trend": "neutral", "ema": {}, "vwap": 0,
                "stochastic": {"k": 50, "d": 50, "overbought": False, "oversold": False, "crossover": "none"},
                "adx": {"adx": 20, "plus_di": 0, "minus_di": 0, "trending": False, "strong_trend": False, "di_bullish": False},
                "bollinger": {"upper": 0, "middle": 0, "lower": 0, "bandwidth": 0, "pct_b": 0.5, "squeeze": False},
                "keltner": {"upper": 0, "middle": 0, "lower": 0, "above_upper": False, "below_lower": False},
                "ichimoku": {"above_cloud": False, "below_cloud": False, "inside_cloud": True, "tk_cross": "none"},
                "atr": 0,
            }
        
        # 2. Smart Money Concepts
        try:
            result["smart_money"] = self.ict_advanced.analyze(df)
        except Exception as e:
            logger.error(f"ICT/Smart Money analysis failed: {e}")
            result["smart_money"] = {"fvgs": [], "order_blocks": [], "breaker_blocks": []}
        
        # 3. Harmonic Patterns
        try:
            harmonics = self.harmonic_patterns.detect_patterns(df)
            result["harmonics"] = [h.__dict__ for h in harmonics]
        except Exception as e:
            logger.error(f"Harmonic patterns failed: {e}")
            result["harmonics"] = []
        
        # 4. Chart Patterns
        try:
            chart_pats = self.chart_patterns.analyze_all_patterns(df)
            result["chart_patterns"] = [p.__dict__ for p in chart_pats.get('all_patterns', [])]
        except Exception as e:
            logger.error(f"Chart patterns failed: {e}")
            result["chart_patterns"] = []
        
        # 5. Candlestick Patterns
        try:
            candles = self.candlestick_patterns.analyze_all_patterns(df)
            result["candlestick_patterns"] = [p.__dict__ for p in candles.get('all_patterns', [])]
        except Exception as e:
            logger.error(f"Candlestick patterns failed: {e}")
            result["candlestick_patterns"] = []
        
        # 6. Trendlines
        try:
            result["trendlines"] = self.trendline_analyzer.analyze(df)
        except Exception as e:
            logger.error(f"Trendline analysis failed: {e}")
            result["trendlines"] = {"support": [], "resistance": []}
        
        # 7. Support & Resistance
        try:
            from app.engine.patterns.support_resistance import SupportResistance
            sr = SupportResistance()
            result["sr_levels"] = sr.analyze(df)
        except Exception as e:
            logger.error(f"Support/Resistance failed: {e}")
            result["sr_levels"] = {"support": [], "resistance": []}
        
        # 8. Fibonacci
        try:
            result["fibonacci"] = self.fibonacci.get_key_levels(df)
        except Exception as e:
            logger.error(f"Fibonacci analysis failed: {e}")
            result["fibonacci"] = {}
        
        # 9. ICT Kill Zone
        try:
            result["killzone"] = self.killzones.get_killzone_detail_for_data(df)
        except Exception as e:
            logger.error(f"Kill zone analysis failed: {e}")
            result["killzone"] = {}

        # 10. Volume Analysis (NEW)
        try:
            result["volume_analysis"] = self.detect_volume_spikes(df)
            result["volume_analysis"]["poc"] = self.calculate_volume_profile_poc(df)
        except Exception as e:
            logger.error(f"Volume analysis failed: {e}")
            result["volume_analysis"] = {"spike": False, "ratio": 1.0, "vol_trend": "neutral", "exhaustion": False, "poc": 0}

        # 11. Divergences (NEW)
        try:
            result["divergences"] = self.detect_divergences(df)
        except Exception as e:
            logger.error(f"Divergence detection failed: {e}")
            result["divergences"] = {"rsi_divergence": "none", "macd_divergence": "none"}

        # 12. Market Structure (NEW)
        try:
            result["market_structure"] = self.detect_market_structure(df)
        except Exception as e:
            logger.error(f"Market structure detection failed: {e}")
            result["market_structure"] = {"structure": "unknown", "swing_highs": [], "swing_lows": []}

        # 13. Psychological Levels (NEW)
        try:
            result["psychological_levels"] = self.detect_psychological_levels(df)
        except Exception as e:
            logger.error(f"Psychological levels failed: {e}")
            result["psychological_levels"] = []

        return result

    def detect_order_blocks(self, data: pd.DataFrame) -> List[Dict]:
        """
        Legacy wrapper. Use ict_advanced instead.
        """
        return self.ict_advanced.detect_order_blocks(data)
    
    def detect_fair_value_gaps(self, data: pd.DataFrame) -> List[Dict]:
        """Legacy wrapper."""
        return self.ict_advanced.detect_fvg(data)
        
        for i in range(1, len(data) - 1):
            candle1 = data.iloc[i-1]
            candle2 = data.iloc[i]
            candle3 = data.iloc[i+1]
            
            # Bullish FVG: candle3.low > candle1.high
            if candle3['low'] > candle1['high']:
                fvgs.append({
                    'type': 'bullish',
                    'index': i,
                    'top': candle3['low'],
                    'bottom': candle1['high'],
                    'size': candle3['low'] - candle1['high']
                })
            
            # Bearish FVG: candle3.high < candle1.low
            if candle3['high'] < candle1['low']:
                fvgs.append({
                    'type': 'bearish',
                    'index': i,
                    'top': candle1['low'],
                    'bottom': candle3['high'],
                    'size': candle1['low'] - candle3['high']
                })
        
        return fvgs
    
    def analyze(self, data: pd.DataFrame) -> TechnicalSignal:
        """
        Comprehensive technical analysis with detailed reasoning.
        Returns a signal with explanation.
        """
        if len(data) < 50:
            return TechnicalSignal('NEUTRAL', 0.0, 'Insufficient data', {})
        
        # Calculate indicators
        data['ema20'] = self.calculate_ema(data, 20)
        data['ema50'] = self.calculate_ema(data, 50)
        data['ema100'] = self.calculate_ema(data, 100)
        data['rsi'] = self.calculate_rsi(data)
        data['atr'] = self.calculate_atr(data)
        
        # Legacy/Statistical Indicators
        data['linreg'] = self.calculate_linear_regression(data)
        
        current = data.iloc[-1]
        
        # Detect patterns
        order_blocks = self.detect_order_blocks(data)
        fvgs = self.detect_fair_value_gaps(data)
        poc_price = self.calculate_volume_profile_poc(data)
        
        
    def calculate_linear_regression(self, data: pd.DataFrame, period: int = 14) -> pd.Series:
        """
        Calculates Linear Regression Curve.
        """
        def linreg(x):
            return np.polyfit(np.arange(len(x)), x, 1)[0] * (len(x)-1) + np.polyfit(np.arange(len(x)), x, 1)[1]
            
        return data['close'].rolling(window=period).apply(linreg, raw=True)

    def calculate_volume_profile_poc(self, data: pd.DataFrame) -> float:
        """
        Calculates Point of Control (POC) from Volume Profile.
        """
        price_range = data['close'].max() - data['close'].min()
        if price_range == 0: return data['close'].iloc[-1]
        
        num_bins = 50
        bin_size = price_range / num_bins
        bins = [0] * num_bins
        min_price = data['close'].min()
        
        for index, row in data.iterrows():
            bin_index = int((row['close'] - min_price) / bin_size)
            if 0 <= bin_index < num_bins:
                bins[bin_index] += row['volume']
                
        if not bins: return data['close'].iloc[-1]
        max_vol_index = bins.index(max(bins))
        return min_price + (max_vol_index * bin_size) + (bin_size / 2)

    def analyze_weighted(self, data: pd.DataFrame, weights: Dict[str, float]) -> float:
        """
        Calculates a Technical Score based on custom weights for various strategies.
        Returns a float score (positive = bullish, negative = bearish).
        Uses ALL available indicators: EMA, RSI, MACD, Stochastic, ADX, Bollinger,
        Keltner, Ichimoku, SMC, chart patterns, candlestick, volume, harmonics,
        trendlines, killzones, divergences, market structure.
        """
        if len(data) < 50:
            return 0.0
        
        score = 0.0

        # --- 1. EMA Crossovers & Alignment ---
        ema_w = weights.get('WEIGHT_EMA', 1.0)
        try:
            ema_info = self.calculate_ema_analysis(data)
            if ema_info["perfect_bull_alignment"]:
                score += 1.2 * ema_w
            elif ema_info["perfect_bear_alignment"]:
                score -= 1.2 * ema_w
            else:
                if ema_info["ema20"] > ema_info["ema50"]:
                    score += 0.4 * ema_w
                else:
                    score -= 0.4 * ema_w
                if ema_info["price_above_200"]:
                    score += 0.4 * ema_w
                else:
                    score -= 0.4 * ema_w
            if ema_info["golden_cross"]:
                score += 1.0 * ema_w
            elif ema_info["death_cross"]:
                score -= 1.0 * ema_w
        except Exception:
            pass

        # --- 2. RSI ---
        rsi_w = weights.get('WEIGHT_RSI_LEVEL', 1.0)
        try:
            rsi_val = float(self.calculate_rsi(data).iloc[-1])
            if rsi_val < 30:
                score += 1.0 * rsi_w
            elif rsi_val > 70:
                score -= 1.0 * rsi_w
            elif rsi_val < 40:
                score += 0.3 * rsi_w
            elif rsi_val > 60:
                score -= 0.3 * rsi_w
        except Exception:
            pass

        # --- 3. MACD ---
        macd_w = weights.get('WEIGHT_MACD', 1.0)
        try:
            macd_data = self.calculate_macd(data)
            if macd_data["crossover"] == "bullish":
                score += 1.0 * macd_w
            elif macd_data["crossover"] == "bearish":
                score -= 1.0 * macd_w
            if macd_data["histogram"] > 0:
                score += 0.3 * macd_w
            else:
                score -= 0.3 * macd_w
        except Exception:
            pass

        # --- 4. Stochastic ---
        stoch_w = weights.get('WEIGHT_STOCHASTIC', 1.0)
        try:
            stoch = self.calculate_stochastic(data)
            if stoch["oversold"]:
                score += 0.8 * stoch_w
            elif stoch["overbought"]:
                score -= 0.8 * stoch_w
            if stoch["crossover"] == "bullish":
                score += 0.5 * stoch_w
            elif stoch["crossover"] == "bearish":
                score -= 0.5 * stoch_w
        except Exception:
            pass

        # --- 5. ADX / DI ---
        adx_w = weights.get('WEIGHT_ADX', 1.0)
        try:
            adx_data = self.calculate_adx(data)
            if adx_data["trending"]:
                multiplier = 1.2 if adx_data["strong_trend"] else 1.0
                if adx_data["di_bullish"]:
                    score += 0.7 * adx_w * multiplier
                else:
                    score -= 0.7 * adx_w * multiplier
        except Exception:
            pass

        # --- 6. Bollinger Bands ---
        bb_w = weights.get('WEIGHT_BOLLINGER', 1.0)
        try:
            bb = self.calculate_bollinger(data)
            if bb["pct_b"] < 0.0:
                score += 0.8 * bb_w  # Below lower band
            elif bb["pct_b"] > 1.0:
                score -= 0.8 * bb_w  # Above upper band
            if bb["squeeze"]:
                score += 0.2 * bb_w  # Squeeze — upcoming breakout
        except Exception:
            pass

        # --- 7. Keltner Channel ---
        kc_w = weights.get('WEIGHT_KELTNER', 1.0)
        try:
            kc = self.calculate_keltner(data)
            if kc["below_lower"]:
                score += 0.6 * kc_w
            elif kc["above_upper"]:
                score -= 0.6 * kc_w
        except Exception:
            pass

        # --- 8. Ichimoku ---
        ichi_w = weights.get('WEIGHT_ICHIMOKU', 1.0)
        try:
            ichi = self.calculate_ichimoku(data)
            if ichi["above_cloud"]:
                score += 0.8 * ichi_w
            elif ichi["below_cloud"]:
                score -= 0.8 * ichi_w
            if ichi["tk_cross"] == "bullish":
                score += 0.5 * ichi_w
            elif ichi["tk_cross"] == "bearish":
                score -= 0.5 * ichi_w
        except Exception:
            pass

        # --- 9. SMC (Order Blocks & FVG) ---
        smc_w = weights.get('WEIGHT_SMC_OB', 1.0)
        try:
            obs = self.detect_order_blocks(data)
            if obs:
                last_ob = obs[-1]
                if last_ob['type'] == 'bullish':
                    score += 0.5 * smc_w
                else:
                    score -= 0.5 * smc_w
        except Exception:
            pass
            
        fvg_w = weights.get('WEIGHT_SMC_FVG', 1.0)
        try:
            fvgs = self.detect_fair_value_gaps(data)
            if fvgs:
                last_fvg = fvgs[-1]
                if last_fvg['type'] == 'bullish':
                    score += 0.5 * fvg_w
                else:
                    score -= 0.5 * fvg_w
        except Exception:
            pass
            
        # --- 10. Chart Patterns ---
        pat_w = weights.get('WEIGHT_PATTERN_CHART', 1.0)
        try:
            pattern_results = self.chart_patterns.analyze_all_patterns(data)
            for pat in pattern_results.get('bullish_patterns', []):
                score += (pat.confidence * 1.0 * pat_w)
            for pat in pattern_results.get('bearish_patterns', []):
                score -= (pat.confidence * 1.0 * pat_w)
        except Exception:
            pass

        # --- 11. Candlestick Patterns (FULL — not just engulfing) ---
        cdl_w = weights.get('WEIGHT_PATTERN_CDL', 1.0)
        try:
            candle_results = self.candlestick_patterns.analyze_all_patterns(data)
            for pat in candle_results.get('bullish_patterns', []):
                score += (pat.confidence * 0.8 * cdl_w)
            for pat in candle_results.get('bearish_patterns', []):
                score -= (pat.confidence * 0.8 * cdl_w)
        except Exception:
            pass

        # --- 12. Volume Analysis (POC + spikes) ---
        vol_w = weights.get('WEIGHT_VOL_POC', 1.0)
        try:
            poc = self.calculate_volume_profile_poc(data)
            if data['close'].iloc[-1] > poc:
                score += 0.4 * vol_w
            else:
                score -= 0.4 * vol_w
            vol_info = self.detect_volume_spikes(data)
            if vol_info["spike"] and vol_info["vol_trend"] == "rising":
                score += 0.3 * vol_w  # Confirms momentum
            if vol_info["exhaustion"]:
                score -= 0.2 * vol_w  # Potential reversal
        except Exception:
            pass
        
        # --- 13. Linear Regression ---
        lr_w = weights.get('WEIGHT_LINREG', 1.0)
        try:
            linreg_val = self.calculate_linear_regression(data).iloc[-1]
            if data['close'].iloc[-1] > linreg_val:
                score += 0.3 * lr_w
            else:
                score -= 0.3 * lr_w
        except Exception:
            pass

        # --- 14. Harmonics ---
        harm_w = weights.get('WEIGHT_HARMONIC', 1.0)
        try:
            harmonics = self.harmonic_patterns.detect_patterns(data)
            if harmonics:
                last_p = harmonics[-1]
                if last_p.direction == 'bullish':
                    score += 1.5 * harm_w
                elif last_p.direction == 'bearish':
                    score -= 1.5 * harm_w
        except Exception:
            pass

        # --- 15. Trendline Bias ---
        tl_w = weights.get('WEIGHT_TRENDLINE', 1.0)
        try:
            tl_score = self.trendline_analyzer.score_trendline_bias(data)
            score += tl_score * tl_w
        except Exception:
            pass

        # --- 16. Divergences ---
        div_w = weights.get('WEIGHT_DIVERGENCE', 1.0)
        try:
            divs = self.detect_divergences(data)
            if divs["rsi_divergence"] == "bullish":
                score += 1.0 * div_w
            elif divs["rsi_divergence"] == "bearish":
                score -= 1.0 * div_w
            elif divs["rsi_divergence"] == "hidden_bullish":
                score += 0.5 * div_w
            if divs["macd_divergence"] == "bullish":
                score += 0.8 * div_w
            elif divs["macd_divergence"] == "bearish":
                score -= 0.8 * div_w
        except Exception:
            pass

        # --- 17. Market Structure ---
        ms_w = weights.get('WEIGHT_MARKET_STRUCTURE', 1.0)
        try:
            ms = self.detect_market_structure(data)
            if ms["structure"] == "uptrend":
                score += 0.8 * ms_w
            elif ms["structure"] == "downtrend":
                score -= 0.8 * ms_w
        except Exception:
            pass

        # --- 18. ICT Kill Zone Time Filter ---
        kz_w = weights.get('WEIGHT_ICT_KILLZONE', 1.0)
        try:
            kz_detail = self.killzones.get_killzone_detail_for_data(data)
            kz_multiplier = kz_detail['multiplier']
            if kz_w > 0:
                blend = 1.0 + (kz_multiplier - 1.0) * min(kz_w / 2.0, 1.0)
                score *= blend
        except Exception:
            pass

        return score

    def calculate_trendlines(self, data: pd.DataFrame) -> Dict:
        """
        Detects Wick and Body trendlines using pivot-linking.
        Returns full analysis dict with support/resistance lines,
        proximity flags, and break detection.
        """
        return self.trendline_analyzer.analyze(data)

    def calculate_dynamic_sr(self, data: pd.DataFrame) -> List[float]:
        """
        Calculates Key S/R Levels based on Pivot Highs/Lows and Volume.
        """
        swing_points = self.ict_advanced.find_swing_points(data, window=10)
        levels = [p.price for p in swing_points]
        # Cluster levels?
        return sorted(list(set([round(l, 2) for l in levels])))

    def analyze(self, data: pd.DataFrame) -> TechnicalSignal:
        """
        Original comprehensive technical analysis (Wrapped).
        """
        return TechnicalSignal('NEUTRAL', 0.0, 'Legacy Analyze Called', {})
        
        # Advanced ICT analysis
        ict_analysis = self.ict_advanced.analyze(data)
        
        # Chart pattern analysis  
        pattern_results = self.chart_patterns.analyze_all_patterns(data)
        
        # Candlestick pattern analysis
        candlestick_results = self.candlestick_patterns.analyze_all_patterns(data)
        
        # Fibonacci analysis
        fib_analysis = self.fibonacci.get_key_levels(data)
        
        # Build reasoning
        reasons = []
        buy_signals = 0
        sell_signals = 0
        
        # EMA Trend
        if current['ema20'] > current['ema50'] > current['ema100']:
            reasons.append("[+] Strong uptrend: EMA20 > EMA50 > EMA100")
            buy_signals += 1
        elif current['ema20'] < current['ema50'] < current['ema100']:
            reasons.append("[-] Strong downtrend: EMA20 < EMA50 < EMA100")
            sell_signals += 1
        
        # RSI Analysis
        if current['rsi'] < 30:
            reasons.append(f"[+] RSI oversold ({current['rsi']:.1f}) - potential reversal")
            buy_signals += 1
        elif current['rsi'] > 70:
            reasons.append(f"[-] RSI overbought ({current['rsi']:.1f}) - potential reversal")
            sell_signals += 1
        elif 40 < current['rsi'] < 60:
            reasons.append(f"[=] RSI neutral ({current['rsi']:.1f})")
        
        # Order Block Analysis
        recent_bullish_ob = [ob for ob in order_blocks if ob['type'] == 'bullish' and len(data) - ob['index'] < 10]
        recent_bearish_ob = [ob for ob in order_blocks if ob['type'] == 'bearish' and len(data) - ob['index'] < 10]
        
        if recent_bullish_ob:
            reasons.append(f"[+] {len(recent_bullish_ob)} recent bullish order block(s) detected")
            buy_signals += 0.5
        if recent_bearish_ob:
            reasons.append(f"[-] {len(recent_bearish_ob)} recent bearish order block(s) detected")
            sell_signals += 0.5
        
        # Fair Value Gap Analysis
        recent_bullish_fvg = [fvg for fvg in fvgs if fvg['type'] == 'bullish' and len(data) - fvg['index'] < 5]
        recent_bearish_fvg = [fvg for fvg in fvgs if fvg['type'] == 'bearish' and len(data) - fvg['index'] < 5]
        
        if recent_bullish_fvg:
            reasons.append(f"[+] {len(recent_bullish_fvg)} bullish FVG(s) - potential support")
            buy_signals += 0.5
        if recent_bearish_fvg:
            reasons.append(f"[-] {len(recent_bearish_fvg)} bearish FVG(s) - potential resistance")
            sell_signals += 0.5
        
        # Advanced ICT - BOS/CHoCH
        if ict_analysis['bos']:
            for bos in ict_analysis['bos']:
                if bos.direction == 'bullish':
                    reasons.append(f"[+] Bullish BOS detected - broke structure at {bos.broken_level:.2f}")
                    buy_signals += 0.7
                else:
                    reasons.append(f"[-] Bearish BOS detected - broke structure at {bos.broken_level:.2f}")
                    sell_signals += 0.7
        
        if ict_analysis['choch']:
            for choch in ict_analysis['choch']:
                if choch.to_trend == 'bullish':
                    reasons.append(f"[+] CHoCH: Trend changing from {choch.from_trend} to BULLISH")
                    buy_signals += 0.8
                else:
                    reasons.append(f"[-] CHoCH: Trend changing from {choch.from_trend} to BEARISH")
                    sell_signals += 0.8
        
        # Liquidity Sweeps
        if ict_analysis['liquidity_sweeps']:
            for sweep in ict_analysis['liquidity_sweeps']:
                if sweep.sweep_type == 'sell_side' and sweep.reversal_confirmed:
                    reasons.append(f"[+] Sell-side liquidity sweep - stops hunted, reversal UP")
                    buy_signals += 0.6
                elif sweep.sweep_type == 'buy_side' and sweep.reversal_confirmed:
                    reasons.append(f"[-] Buy-side liquidity sweep - stops hunted, reversal DOWN")
                    sell_signals += 0.6
        
        # Premium/Discount Zones
        pd_zone = ict_analysis['premium_discount']
        if pd_zone['zone'] == 'premium':
            reasons.append(f"[!] Price in PREMIUM zone ({pd_zone['position']:.1%}) - expensive, favor sells")
            sell_signals += 0.3
        elif pd_zone['zone'] == 'discount':
            reasons.append(f"[!] Price in DISCOUNT zone ({pd_zone['position']:.1%}) - cheap, favor buys")
            buy_signals += 0.3
        
        # Chart Patterns
        if pattern_results['bullish_patterns']:
            for pattern in pattern_results['bullish_patterns']:
                reasons.append(f"[+] {pattern.pattern_type.upper()} - {pattern.confidence:.0%} confidence")
                buy_signals += pattern.confidence
        
        if pattern_results['bearish_patterns']:
            for pattern in pattern_results['bearish_patterns']:
                reasons.append(f"[-] {pattern.pattern_type.upper()} - {pattern.confidence:.0%} confidence")
                sell_signals += pattern.confidence
        
        # Candlestick Patterns
        if candlestick_results['bullish_patterns']:
            for pattern in candlestick_results['bullish_patterns']:
                reasons.append(f"[+] {pattern.pattern_name.upper().replace('_', ' ')} candle - {pattern.confidence:.0%}")
                buy_signals += pattern.confidence
        
        if candlestick_results['bearish_patterns']:
            for pattern in candlestick_results['bearish_patterns']:
                reasons.append(f"[-] {pattern.pattern_name.upper().replace('_', ' ')} candle - {pattern.confidence:.0%}")
                sell_signals += pattern.confidence
        
        # Fibonacci Analysis
        if fib_analysis['at_key_level']:
            nearest = fib_analysis['nearest_level']
            if nearest:
                if nearest.level_type == 'retracement':
                    reasons.append(f"[!] Price at Fibonacci {nearest.level_name} retracement ({nearest.price:.2f})")
                    # Retracements are bounce zones
                    if fib_analysis['trend'] == 'uptrend':
                        buy_signals += 0.5
                    else:
                        sell_signals += 0.5
                else:  # extension
                    reasons.append(f"[!] Price at Fibonacci {nearest.level_name} extension ({nearest.price:.2f}) - target zone")
        
        
        # Determine final signal
        total_signals = buy_signals + sell_signals
        if total_signals == 0:
            signal_type = 'NEUTRAL'
            strength = 0.0
        elif buy_signals > sell_signals:
            signal_type = 'BUY'
            strength = min(buy_signals / 5.0, 1.0)  # Normalize to 0-1
        else:
            signal_type = 'SELL'
            strength = min(sell_signals / 5.0, 1.0)
        
        reason_text = "\n".join(reasons)
        
        return TechnicalSignal(
            signal_type=signal_type,
            strength=strength,
            reason=reason_text,
            indicators={
                'ema20': current['ema20'],
                'ema50': current['ema50'],
                'ema100': current['ema100'],
                'rsi': current['rsi'],
                'atr': current['atr'],
                'price': current['close'],
                'order_blocks': len(order_blocks),
                'fvgs': len(fvgs)
            }
        )
