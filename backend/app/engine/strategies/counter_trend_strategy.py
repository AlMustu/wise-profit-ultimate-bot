import pandas as pd
import numpy as np
from typing import Dict

class CounterTrendStrategy:
    """
    Comprehensive COUNTER-TREND / REVERSAL strategy (10 sub-strategies).
    
      1. RSI / MACD / Stochastic Divergence reversal
      2. Overbought/Oversold fade (RSI extremes)
      3. Channel top / bottom fade (Bollinger / Keltner)
      4. ADX low + trend fade (weak trend → revert)
      5. Mean reversion bands (BB + KC combined)
      6. Volume exhaustion spike reversal
      7. Elliott Wave C correction approximation
      8. Order Block / liquidity sweep fade
      9. Fibonacci reversal zone (key ret levels)
     10. Candlestick reversal pattern confirmation
    """

    def analyze(self, data: pd.DataFrame, ta_data: Dict) -> Dict:
        signal = "NEUTRAL"
        buy_score = 0
        sell_score = 0
        reasons = []

        price = data['close'].iloc[-1]
        indicators = ta_data.get('indicators', {})
        rsi = indicators.get('rsi', 50)
        macd = indicators.get('macd', {})
        stochastic = indicators.get('stochastic', {})
        adx_data = indicators.get('adx', {})
        ichimoku = indicators.get('ichimoku', {})
        bollinger = indicators.get('bollinger', {})
        keltner = indicators.get('keltner', {})
        ema_data = indicators.get('ema', {})
        atr = indicators.get('atr', 0)

        smart_money = ta_data.get('smart_money', {})
        harmonics = ta_data.get('harmonics', [])
        chart_patterns = ta_data.get('chart_patterns', [])
        candlestick_patterns = ta_data.get('candlestick_patterns', [])
        trendlines = ta_data.get('trendlines', {})
        sr_levels = ta_data.get('sr_levels', {})
        fibonacci = ta_data.get('fibonacci', {})
        killzone = ta_data.get('killzone', {})
        volume_analysis = ta_data.get('volume_analysis', {})
        divergences = ta_data.get('divergences', {})
        market_struct = ta_data.get('market_structure', {})

        # ============================================================ #
        #               COUNTER-TREND SUB-STRATEGIES                    #
        # ============================================================ #

        # CT-1: Divergence Reversal (RSI + MACD + Stochastic)
        rsi_div = divergences.get('rsi_divergence', 'none')
        macd_div = divergences.get('macd_divergence', 'none')

        if rsi_div == 'bullish':
            buy_score += 15
            reasons.append("CT1: RSI bullish divergence (price LL, RSI HL)")
        elif rsi_div == 'bearish':
            sell_score += 15
            reasons.append("CT1: RSI bearish divergence (price HH, RSI LH)")

        if macd_div == 'bullish':
            buy_score += 12
            reasons.append("CT1: MACD bullish divergence")
        elif macd_div == 'bearish':
            sell_score += 12
            reasons.append("CT1: MACD bearish divergence")

        # Stochastic divergence approximation
        if stochastic.get('oversold') and stochastic.get('crossover') == 'bullish':
            buy_score += 8
            reasons.append("CT1: Stochastic bullish reversal from oversold")
        elif stochastic.get('overbought') and stochastic.get('crossover') == 'bearish':
            sell_score += 8
            reasons.append("CT1: Stochastic bearish reversal from overbought")

        # CT-2: Extreme OB/OS Fade
        if rsi > 80:
            sell_score += 14
            reasons.append(f"CT2: Extreme RSI overbought ({rsi:.0f}) — fade SELL")
        elif rsi > 72:
            sell_score += 8
            reasons.append(f"CT2: RSI overbought ({rsi:.0f})")
        elif rsi < 20:
            buy_score += 14
            reasons.append(f"CT2: Extreme RSI oversold ({rsi:.0f}) — fade BUY")
        elif rsi < 28:
            buy_score += 8
            reasons.append(f"CT2: RSI oversold ({rsi:.0f})")

        # CT-3: Channel Top / Bottom Fade (Bollinger)
        pct_b = bollinger.get('pct_b', 0.5)
        if pct_b > 1.05:
            sell_score += 12
            reasons.append("CT3: Price above upper BB — channel top fade")
        elif pct_b > 0.95:
            sell_score += 6
            reasons.append("CT3: Price near upper BB")
        elif pct_b < -0.05:
            buy_score += 12
            reasons.append("CT3: Price below lower BB — channel bottom fade")
        elif pct_b < 0.05:
            buy_score += 6
            reasons.append("CT3: Price near lower BB")

        # CT-4: ADX Low + Trend Fade
        adx_val = adx_data.get('adx', 25)
        if adx_val < 20:
            # Weak trend → mean reversion is favorable
            if rsi > 60:
                sell_score += 10
                reasons.append(f"CT4: ADX weak ({adx_val:.0f}) + RSI elevated — fade")
            elif rsi < 40:
                buy_score += 10
                reasons.append(f"CT4: ADX weak ({adx_val:.0f}) + RSI depressed — fade")

        # CT-5: Mean Reversion Bands (BB + KC combined)
        kc_below = keltner.get('below_lower', False)
        kc_above = keltner.get('above_upper', False)

        if pct_b < 0.1 and kc_below:
            buy_score += 12
            reasons.append("CT5: Double band fade — below BB AND Keltner lower")
        elif pct_b > 0.9 and kc_above:
            sell_score += 12
            reasons.append("CT5: Double band fade — above BB AND Keltner upper")
        elif kc_below:
            buy_score += 6
            reasons.append("CT5: Below Keltner lower channel")
        elif kc_above:
            sell_score += 6
            reasons.append("CT5: Above Keltner upper channel")

        # CT-6: Volume Exhaustion Spike Reversal
        if volume_analysis.get('exhaustion'):
            vol_ratio = volume_analysis.get('ratio', 1.0)
            if price > data['close'].iloc[-2]:
                buy_score += 10
                reasons.append(f"CT6: Volume exhaustion spike → bullish reversal (vol {vol_ratio:.1f}x)")
            else:
                sell_score += 10
                reasons.append(f"CT6: Volume exhaustion spike → bearish reversal (vol {vol_ratio:.1f}x)")

        # CT-7: Elliott Wave C Correction Approximation
        # Simplified: After 3+ swing moves in one direction, expect reversal
        if market_struct.get('structure') == 'downtrend':
            swing_lows = market_struct.get('swing_lows', [])
            if len(swing_lows) >= 3:
                # 3+ lower lows = extended move, possible C wave completion
                buy_score += 8
                reasons.append("CT7: Extended downswing (3+ swing lows) — C wave reversal zone")
        elif market_struct.get('structure') == 'uptrend':
            swing_highs = market_struct.get('swing_highs', [])
            if len(swing_highs) >= 3:
                sell_score += 8
                reasons.append("CT7: Extended upswing (3+ swing highs) — C wave reversal zone")

        # CT-8: Order Block / Liquidity Sweep Fade
        obs = smart_money.get('order_blocks', [])
        for ob in obs[-3:]:
            ob_type = ob.get('type', '') if isinstance(ob, dict) else getattr(ob, 'type', '')
            ob_top = ob.get('top', ob.get('high', 0)) if isinstance(ob, dict) else getattr(ob, 'top', getattr(ob, 'high', 0))
            ob_bot = ob.get('bottom', ob.get('low', 0)) if isinstance(ob, dict) else getattr(ob, 'bottom', getattr(ob, 'low', 0))
            if ob_top > 0 and ob_bot > 0 and ob_bot <= price <= ob_top:
                if ob_type == 'bullish':
                    buy_score += 8
                    reasons.append("CT8: Price at bullish OB — counter-trend bounce")
                elif ob_type == 'bearish':
                    sell_score += 8
                    reasons.append("CT8: Price at bearish OB — counter-trend rejection")
                break

        # Liquidity sweep fade
        sweeps = smart_money.get('liquidity_sweeps', [])
        for sweep in sweeps[-2:]:
            s_type = sweep.get('sweep_type', '') if isinstance(sweep, dict) else getattr(sweep, 'sweep_type', '')
            s_rev = sweep.get('reversal_confirmed', False) if isinstance(sweep, dict) else getattr(sweep, 'reversal_confirmed', False)
            if s_type == 'sell_side' and s_rev:
                buy_score += 8
                reasons.append("CT8: Sell-side sweep → bullish fade")
            elif s_type == 'buy_side' and s_rev:
                sell_score += 8
                reasons.append("CT8: Buy-side sweep → bearish fade")

        # CT-9: Fibonacci Reversal Zone
        fib_levels = fibonacci.get('retracement_levels', fibonacci.get('levels', {}))
        if isinstance(fib_levels, dict):
            for lvl_name, lvl_price in fib_levels.items():
                if isinstance(lvl_price, (int, float)) and lvl_price > 0:
                    proximity = abs(price - lvl_price) / max(price, 1)
                    if proximity < 0.005:
                        ratio = float(lvl_name) if isinstance(lvl_name, (int, float)) else 0
                        if ratio == 0:
                            try:
                                ratio = float(str(lvl_name))
                            except Exception:
                                ratio = 0.5
                        # At deep retracement → reversal
                        if ratio >= 0.618:
                            if market_struct.get('structure') == 'downtrend':
                                buy_score += 10
                                reasons.append(f"CT9: At Fib {lvl_name} deep retracement — bullish reversal")
                            elif market_struct.get('structure') == 'uptrend':
                                sell_score += 10
                                reasons.append(f"CT9: At Fib {lvl_name} deep retracement — bearish reversal")
                        elif ratio >= 0.382:
                            if market_struct.get('structure') == 'downtrend':
                                buy_score += 6
                            elif market_struct.get('structure') == 'uptrend':
                                sell_score += 6
                            reasons.append(f"CT9: At Fib {lvl_name} support/resistance")
                        break

        # CT-10: Candlestick Reversal Patterns
        reversal_bull = ['hammer', 'morning_star', 'bullish_engulfing', 'dragonfly_doji', 'three_white_soldiers', 'piercing']
        reversal_bear = ['shooting_star', 'evening_star', 'bearish_engulfing', 'gravestone_doji', 'three_black_crows', 'dark_cloud']

        for cpat in candlestick_patterns:
            pname = cpat.get('pattern_name', '') if isinstance(cpat, dict) else getattr(cpat, 'pattern_name', '')
            conf = cpat.get('confidence', 0.5) if isinstance(cpat, dict) else getattr(cpat, 'confidence', 0.5)
            direction = cpat.get('direction', '') if isinstance(cpat, dict) else getattr(cpat, 'direction', '')

            if direction == 'bullish' or pname.lower() in reversal_bull:
                buy_score += int(conf * 10)
                reasons.append(f"CT10: Bullish reversal candle: {pname}")
                break
            elif direction == 'bearish' or pname.lower() in reversal_bear:
                sell_score += int(conf * 10)
                reasons.append(f"CT10: Bearish reversal candle: {pname}")
                break

        # ============================================================ #
        #             BONUS: Chart Patterns + Harmonics                  #
        # ============================================================ #

        # Harmonic completion = reversal
        for h in harmonics:
            h_dir = h.get('direction', '') if isinstance(h, dict) else getattr(h, 'direction', '')
            if h_dir == 'bullish':
                buy_score += 10
                reasons.append("Harmonic bullish reversal pattern")
            elif h_dir == 'bearish':
                sell_score += 10
                reasons.append("Harmonic bearish reversal pattern")

        # Chart patterns (double top/bottom, H&S)
        for pat in chart_patterns:
            pat_type = pat.get('pattern_type', '') if isinstance(pat, dict) else getattr(pat, 'pattern_type', '')
            pat_dir = pat.get('direction', '') if isinstance(pat, dict) else getattr(pat, 'direction', '')
            pat_conf = pat.get('confidence', 0.5) if isinstance(pat, dict) else getattr(pat, 'confidence', 0.5)
            if any(p in str(pat_type).lower() for p in ['double_bottom', 'triple_bottom', 'inv_head']):
                buy_score += int(pat_conf * 10)
                reasons.append(f"Chart reversal: {pat_type}")
            elif any(p in str(pat_type).lower() for p in ['double_top', 'triple_top', 'head_shoulders']):
                sell_score += int(pat_conf * 10)
                reasons.append(f"Chart reversal: {pat_type}")

        # Ichimoku inside cloud = transition zone (supports counter-trend)
        if ichimoku.get('inside_cloud'):
            # Inside cloud supports the idea that trend is weakening
            if buy_score > sell_score:
                buy_score += 3
            elif sell_score > buy_score:
                sell_score += 3
            reasons.append("Ichimoku inside cloud — trend exhaustion")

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
            "reason": " | ".join(reasons[:8]) if reasons else "No clear counter-trend setup",
            "strategy_type": "Counter-Trend"
        }
