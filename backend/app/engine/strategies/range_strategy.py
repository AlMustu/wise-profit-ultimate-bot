import pandas as pd
import numpy as np
from typing import Dict

class RangeStrategy:
    """
    Comprehensive RANGE / MEAN REVERSION strategy (10 sub-strategies).
    
      1. Bollinger Band mean reversion (touch lower/upper → fade)
      2. RSI overbought/oversold fade
      3. Stochastic oscillator fade
      4. Market Profile / Volume POC rebound
      5. Keltner Channel snapback
      6. Range box breakout fakeout (false breakout reversal)
      7. Volume cluster trap reversal
      8. VWAP bounce in consolidation
      9. Support & Resistance reversals (S/R bounce)
     10. Candlestick confirmation at extremes
    """

    def analyze(self, data: pd.DataFrame, ta_data: Dict) -> Dict:
        signal = "NEUTRAL"
        buy_score = 0
        sell_score = 0
        reasons = []

        price = data['close'].iloc[-1]
        indicators = ta_data.get('indicators', {})
        rsi = indicators.get('rsi', 50)
        stochastic = indicators.get('stochastic', {})
        bollinger = indicators.get('bollinger', {})
        keltner = indicators.get('keltner', {})
        adx_data = indicators.get('adx', {})
        ichimoku = indicators.get('ichimoku', {})
        macd = indicators.get('macd', {})
        atr = indicators.get('atr', 0)

        sr_levels = ta_data.get('sr_levels', {})
        volume_analysis = ta_data.get('volume_analysis', {})
        candlestick_patterns = ta_data.get('candlestick_patterns', [])
        chart_patterns = ta_data.get('chart_patterns', [])
        harmonics = ta_data.get('harmonics', [])
        fibonacci = ta_data.get('fibonacci', {})
        trendlines = ta_data.get('trendlines', {})
        smart_money = ta_data.get('smart_money', {})
        killzone = ta_data.get('killzone', {})
        divergences = ta_data.get('divergences', {})
        market_struct = ta_data.get('market_structure', {})
        vwap = indicators.get('vwap', 0)

        # Range confirmation: prefer low ADX (no strong trend)
        range_conf = 1.0
        if adx_data.get('trending'):
            range_conf = 0.6  # Reduce confidence if strong trend exists
        if adx_data.get('strong_trend'):
            range_conf = 0.4

        # ============================================================ #
        #                    RANGE SUB-STRATEGIES                       #
        # ============================================================ #

        # RNG-1: Bollinger Band Mean Reversion
        pct_b = bollinger.get('pct_b', 0.5)
        if pct_b < 0.0:
            buy_score += 14
            reasons.append("RNG1: Price below lower BB — mean reversion BUY")
        elif pct_b < 0.1:
            buy_score += 10
            reasons.append("RNG1: Price near lower BB — bounce zone")
        elif pct_b > 1.0:
            sell_score += 14
            reasons.append("RNG1: Price above upper BB — mean reversion SELL")
        elif pct_b > 0.9:
            sell_score += 10
            reasons.append("RNG1: Price near upper BB — resistance zone")

        if bollinger.get('squeeze'):
            # Squeeze = tight range, prepare for breakout
            buy_score += 3
            sell_score += 3
            reasons.append("RNG1: Bollinger squeeze — range tightening")

        # RNG-2: RSI Fade
        if rsi < 25:
            buy_score += 14
            reasons.append(f"RNG2: RSI deeply oversold ({rsi:.0f})")
        elif rsi < 35:
            buy_score += 8
            reasons.append(f"RNG2: RSI oversold ({rsi:.0f})")
        elif rsi > 75:
            sell_score += 14
            reasons.append(f"RNG2: RSI deeply overbought ({rsi:.0f})")
        elif rsi > 65:
            sell_score += 8
            reasons.append(f"RNG2: RSI overbought ({rsi:.0f})")

        # RNG-3: Stochastic Oscillator Fade
        if stochastic.get('oversold'):
            buy_score += 10
            reasons.append(f"RNG3: Stochastic oversold (%K={stochastic.get('k', 0):.0f})")
            if stochastic.get('crossover') == 'bullish':
                buy_score += 6
                reasons.append("RNG3: Stochastic bullish crossover from oversold")
        elif stochastic.get('overbought'):
            sell_score += 10
            reasons.append(f"RNG3: Stochastic overbought (%K={stochastic.get('k', 0):.0f})")
            if stochastic.get('crossover') == 'bearish':
                sell_score += 6
                reasons.append("RNG3: Stochastic bearish crossover from overbought")

        # RNG-4: Market Profile / Volume POC Rebound
        poc = volume_analysis.get('poc', 0)
        if poc > 0 and atr > 0:
            dist_to_poc = (price - poc) / atr
            if dist_to_poc < -1.5:
                buy_score += 10
                reasons.append("RNG4: Price well below Volume POC — snap back expected")
            elif dist_to_poc > 1.5:
                sell_score += 10
                reasons.append("RNG4: Price well above Volume POC — snap back expected")
            elif abs(dist_to_poc) < 0.5:
                # At fair value, no edge
                pass

        # RNG-5: Keltner Channel Snapback
        if keltner.get('below_lower'):
            buy_score += 10
            reasons.append("RNG5: Price below Keltner lower channel — snapback BUY")
        elif keltner.get('above_upper'):
            sell_score += 10
            reasons.append("RNG5: Price above Keltner upper channel — snapback SELL")

        # RNG-6: Range Box Breakout Fakeout (False Breakout Reversal)
        # Detect if price just broke above/below S/R but is now back inside range
        if market_struct.get('structure') in ('sideways', 'contracting', 'unknown'):
            swing_highs = market_struct.get('swing_highs', [])
            swing_lows = market_struct.get('swing_lows', [])
            if swing_highs and swing_lows:
                range_high = max(swing_highs)
                range_low = min(swing_lows)
                if range_low < price < range_high:
                    # Price is inside range
                    if len(data) >= 3:
                        prev_high = data['high'].iloc[-2]
                        prev_low = data['low'].iloc[-2]
                        if prev_high > range_high and price < range_high:
                            buy_score += 12
                            reasons.append("RNG6: False breakout above range — reversal BUY fade")
                        elif prev_low < range_low and price > range_low:
                            sell_score += 12
                            reasons.append("RNG6: False breakout below range — reversal SELL fade")

        # RNG-7: Volume Cluster Trap Reversal
        if volume_analysis.get('exhaustion'):
            # Volume spike on candle reversal = trap
            if price > data['close'].iloc[-2]:
                buy_score += 10
                reasons.append("RNG7: Volume exhaustion spike — bullish reversal")
            else:
                sell_score += 10
                reasons.append("RNG7: Volume exhaustion spike — bearish reversal")

        # RNG-8: VWAP Bounce in Consolidation
        if vwap > 0 and atr > 0:
            dist_to_vwap = (price - vwap) / atr
            if -1.0 < dist_to_vwap < -0.2:
                buy_score += 8
                reasons.append("RNG8: Price below VWAP — bounce expected in range")
            elif 0.2 < dist_to_vwap < 1.0:
                sell_score += 8
                reasons.append("RNG8: Price above VWAP — fade expected in range")

        # RNG-9: Support & Resistance Reversals
        for sup in sr_levels.get('support', []):
            sup_val = sup if isinstance(sup, (int, float)) else sup.get('price', 0)
            if sup_val > 0 and abs(price - sup_val) / max(price, 1) < 0.005:
                buy_score += 12
                reasons.append(f"RNG9: Bounce off support level {sup_val:.2f}")
                break

        for res in sr_levels.get('resistance', []):
            res_val = res if isinstance(res, (int, float)) else res.get('price', 0)
            if res_val > 0 and abs(price - res_val) / max(price, 1) < 0.005:
                sell_score += 12
                reasons.append(f"RNG9: Rejection at resistance level {res_val:.2f}")
                break

        # RNG-10: Candlestick Confirmation at Extremes
        for cpat in candlestick_patterns:
            direction = cpat.get('direction', '') if isinstance(cpat, dict) else getattr(cpat, 'direction', '')
            conf = cpat.get('confidence', 0.5) if isinstance(cpat, dict) else getattr(cpat, 'confidence', 0.5)
            pname = cpat.get('pattern_name', '?') if isinstance(cpat, dict) else getattr(cpat, 'pattern_name', '?')
            if direction == 'bullish' and buy_score > sell_score:
                buy_score += int(conf * 10)
                reasons.append(f"RNG10: Bullish candle confirmation: {pname}")
                break
            elif direction == 'bearish' and sell_score > buy_score:
                sell_score += int(conf * 10)
                reasons.append(f"RNG10: Bearish candle confirmation: {pname}")
                break

        # ============================================================ #
        #            BONUS: Harmonic + Divergence + Fibonacci            #
        # ============================================================ #

        # Harmonics in range = strong reversal signals
        for h in harmonics:
            h_dir = h.get('direction', '') if isinstance(h, dict) else getattr(h, 'direction', '')
            if h_dir == 'bullish':
                buy_score += 8
                reasons.append("Harmonic bullish pattern (range reversal)")
            elif h_dir == 'bearish':
                sell_score += 8
                reasons.append("Harmonic bearish pattern (range reversal)")

        # Divergence supports mean reversion
        rsi_div = divergences.get('rsi_divergence', 'none')
        if rsi_div == 'bullish':
            buy_score += 8
            reasons.append("RSI bullish divergence (mean reversion confirmation)")
        elif rsi_div == 'bearish':
            sell_score += 8
            reasons.append("RSI bearish divergence (mean reversion confirmation)")

        # Fibonacci levels as range boundaries
        fib_levels = fibonacci.get('retracement_levels', fibonacci.get('levels', {}))
        if isinstance(fib_levels, dict):
            for lvl_name, lvl_price in fib_levels.items():
                if isinstance(lvl_price, (int, float)) and lvl_price > 0:
                    if abs(price - lvl_price) / max(price, 1) < 0.005:
                        if price < lvl_price:
                            buy_score += 5
                        else:
                            sell_score += 5
                        reasons.append(f"Fib level {lvl_name} = range boundary")
                        break

        # Apply range confidence multiplier
        buy_score = int(buy_score * range_conf)
        sell_score = int(sell_score * range_conf)

        # Kill zone multiplier
        kz_mult = killzone.get('multiplier', 1.0)
        buy_score = int(buy_score * kz_mult)
        sell_score = int(sell_score * kz_mult)

        # ============================================================ #
        #                        FINAL DECISION                         #
        # ============================================================ #

        if buy_score > sell_score and buy_score >= 20:
            signal = "BUY"
            confidence = min(buy_score, 100)
        elif sell_score > buy_score and sell_score >= 20:
            signal = "SELL"
            confidence = min(sell_score, 100)
        else:
            signal = "NEUTRAL"
            confidence = max(buy_score, sell_score)

        return {
            "signal": signal,
            "confidence": min(confidence, 100),
            "reason": " | ".join(reasons[:8]) if reasons else "No clear range setup",
            "strategy_type": "Mean Reversion"
        }
