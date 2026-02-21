import pandas as pd
import numpy as np
from typing import Dict, Optional

class TrendStrategy:
    """
    Comprehensive UPTREND + DOWNTREND Strategy.
    
    Uptrend sub-strategies:
      1. Golden Cross (EMA50/200)
      2. Break & Retest of structure
      3. Fibonacci retracement entry (pullback to 38.2-61.8%)
      4. Pullback to EMA support (20/50)
      5. Trendline bounce
      6. RSI bullish divergence
      7. Ichimoku Kumo breakout
      8. ADX trend strength + DI confirm
      9. Volume expansion confirmation
     10. Market structure (HH/HL)

    Downtrend sub-strategies:
      1. Death Cross (EMA50/200)
      2. MACD bearish crossover
      3. Bear flag breakout
      4. Supply zone / OB confirmation
      5. Fibonacci extension targets
      6. RSI bearish divergence
      7. Ichimoku below cloud
      8. ADX strong trend + DI- dominance
      9. Trendline breakdown
     10. Market structure (LH/LL)
    """

    def analyze(self, data: pd.DataFrame, ta_data: Dict) -> Dict:
        signal = "NEUTRAL"
        confidence = 0
        reasons = []
        bull_score = 0
        bear_score = 0

        indicators = ta_data.get('indicators', {})
        rsi = indicators.get('rsi', 50)
        ema_data = indicators.get('ema', {})
        macd = indicators.get('macd', {})
        stochastic = indicators.get('stochastic', {})
        adx_data = indicators.get('adx', {})
        ichimoku = indicators.get('ichimoku', {})
        bollinger = indicators.get('bollinger', {})
        keltner = indicators.get('keltner', {})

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

        price = data['close'].iloc[-1]
        atr = indicators.get('atr', 0)

        # ============================================================ #
        #                    UPTREND SUB-STRATEGIES                     #
        # ============================================================ #

        # UP-1: Golden Cross (EMA50 > EMA200)
        if ema_data.get('golden_cross'):
            bull_score += 15
            reasons.append("UP1: Golden Cross (EMA50 crossed above EMA200)")
        elif ema_data.get('perfect_bull_alignment'):
            bull_score += 10
            reasons.append("UP1: Perfect bull EMA alignment (20>50>100>200)")

        # UP-2: Break & Retest
        for res in trendlines.get('resistance', []):
            try:
                idx = len(data) - 1
                projected = (res.get('slope', 0) * idx) + res.get('intercept', 0)
                if projected > 0 and price > projected * 1.002 and atr > 0:
                    if (price - projected) < 2 * atr:
                        bull_score += 12
                        reasons.append("UP2: Break & Retest of resistance -> support")
                        break
            except Exception:
                pass

        # UP-3: Fibonacci Retracement Entry (pullback to 38.2-61.8%)
        fib_levels = fibonacci.get('retracement_levels', fibonacci.get('levels', {}))
        if isinstance(fib_levels, dict):
            fib_382 = fib_levels.get('0.382', fib_levels.get(0.382, 0))
            fib_618 = fib_levels.get('0.618', fib_levels.get(0.618, 0))
            if fib_382 and fib_618 and market_struct.get('structure') == 'uptrend':
                if fib_618 <= price <= fib_382 or (abs(price - fib_382) / max(price, 1) < 0.01):
                    bull_score += 12
                    reasons.append("UP3: Price at Fib retracement zone (38.2-61.8%) in uptrend")

        # UP-4: Pullback to EMA support
        if ema_data:
            ema20 = ema_data.get('ema20', 0)
            ema50 = ema_data.get('ema50', 0)
            if ema_data.get('price_above_200') and ema20 > 0:
                prox_20 = abs(price - ema20) / max(price, 1)
                prox_50 = abs(price - ema50) / max(price, 1)
                if prox_20 < 0.01 and price >= ema20:
                    bull_score += 10
                    reasons.append("UP4: Pullback to EMA20 support")
                elif prox_50 < 0.015 and price >= ema50:
                    bull_score += 8
                    reasons.append("UP4: Pullback to EMA50 support")

        # UP-5: Trendline Bounce
        for sup in trendlines.get('support', []):
            try:
                idx = len(data) - 1
                projected = (sup.get('slope', 0) * idx) + sup.get('intercept', 0)
                if projected > 0 and atr > 0:
                    dist = (price - projected) / atr
                    if 0 < dist < 1.5:
                        bull_score += 10
                        reasons.append("UP5: Price bouncing off support trendline")
                        break
            except Exception:
                pass

        # UP-6: RSI Bullish Divergence
        rsi_div = divergences.get('rsi_divergence', 'none')
        if rsi_div == 'bullish':
            bull_score += 12
            reasons.append("UP6: RSI bullish divergence (price LL, RSI HL)")
        elif rsi_div == 'hidden_bullish':
            bull_score += 8
            reasons.append("UP6: RSI hidden bullish divergence")

        # UP-7: Ichimoku Kumo Breakout
        if ichimoku.get('above_cloud'):
            bull_score += 8
            reasons.append("UP7: Price above Ichimoku cloud")
            if ichimoku.get('tk_cross') == 'bullish':
                bull_score += 5
                reasons.append("UP7: Tenkan-Kijun bullish cross above cloud")

        # UP-8: ADX Trend Strength + DI+ dominance
        if adx_data.get('trending') and adx_data.get('di_bullish'):
            bull_score += 10
            reasons.append(f"UP8: ADX={adx_data.get('adx', 0):.0f} trending, DI+ dominant")
            if adx_data.get('strong_trend'):
                bull_score += 5
                reasons.append("UP8: Strong trend (ADX>40)")

        # UP-9: Volume Expansion on Breakout
        if volume_analysis.get('spike') and volume_analysis.get('vol_trend') == 'rising':
            if market_struct.get('structure') == 'uptrend':
                bull_score += 8
                reasons.append("UP9: Volume spike confirms uptrend momentum")

        # UP-10: Market Structure (HH/HL)
        if market_struct.get('structure') == 'uptrend':
            bull_score += 10
            reasons.append("UP10: Market structure uptrend (HH/HL)")
            if market_struct.get('hh') and market_struct.get('hl'):
                bull_score += 5
                reasons.append("UP10: Both Higher-High and Higher-Low confirmed")

        # ============================================================ #
        #                   DOWNTREND SUB-STRATEGIES                    #
        # ============================================================ #

        # DN-1: Death Cross (EMA50 < EMA200)
        if ema_data.get('death_cross'):
            bear_score += 15
            reasons.append("DN1: Death Cross (EMA50 crossed below EMA200)")
        elif ema_data.get('perfect_bear_alignment'):
            bear_score += 10
            reasons.append("DN1: Perfect bear EMA alignment (20<50<100<200)")

        # DN-2: MACD Bearish Crossover
        if isinstance(macd, dict):
            if macd.get('crossover') == 'bearish':
                bear_score += 12
                reasons.append("DN2: MACD bearish crossover")
            elif macd.get('trend') == 'bearish' and macd.get('histogram', 0) < 0:
                bear_score += 6
                reasons.append("DN2: MACD bearish with negative histogram")

        # DN-3: Bear Flag / Bearish Chart Pattern Breakout
        for pat in chart_patterns:
            pat_type = pat.get('pattern_type', '') if isinstance(pat, dict) else getattr(pat, 'pattern_type', '')
            pat_dir = pat.get('direction', '') if isinstance(pat, dict) else getattr(pat, 'direction', '')
            if 'flag' in str(pat_type).lower() and 'bear' in str(pat_dir).lower():
                bear_score += 12
                reasons.append("DN3: Bear flag pattern detected")
                break
            if any(p in str(pat_type).lower() for p in ['head_shoulders', 'double_top', 'triple_top']):
                bear_score += 10
                reasons.append(f"DN3: Bearish chart pattern: {pat_type}")
                break

        # DN-4: Supply Zone / Order Block Confirmation
        obs = smart_money.get('order_blocks', [])
        if obs:
            for ob in obs[-3:]:
                ob_type = ob.get('type', '') if isinstance(ob, dict) else getattr(ob, 'type', '')
                ob_high = ob.get('high', ob.get('top', 0)) if isinstance(ob, dict) else getattr(ob, 'high', getattr(ob, 'top', 0))
                ob_low = ob.get('low', ob.get('bottom', 0)) if isinstance(ob, dict) else getattr(ob, 'low', getattr(ob, 'bottom', 0))
                if ob_type == 'bearish' and ob_low <= price <= ob_high:
                    bear_score += 10
                    reasons.append("DN4: Price at bearish supply zone / order block")
                    break

        # DN-5: Fibonacci Extension Targets
        fib_ext = fibonacci.get('extension_levels', {})
        if isinstance(fib_ext, dict) and market_struct.get('structure') == 'downtrend':
            for lvl_name, lvl_price in fib_ext.items():
                if isinstance(lvl_price, (int, float)) and lvl_price > 0:
                    if abs(price - lvl_price) / max(price, 1) < 0.015:
                        bear_score += 8
                        reasons.append(f"DN5: Price near Fib extension level {lvl_name}")
                        break

        # DN-6: RSI Bearish Divergence
        if rsi_div == 'bearish':
            bear_score += 12
            reasons.append("DN6: RSI bearish divergence (price HH, RSI LH)")

        # DN-7: Ichimoku Below Cloud
        if ichimoku.get('below_cloud'):
            bear_score += 8
            reasons.append("DN7: Price below Ichimoku cloud")
            if ichimoku.get('tk_cross') == 'bearish':
                bear_score += 5
                reasons.append("DN7: Tenkan-Kijun bearish cross below cloud")

        # DN-8: ADX Strong Trend + DI- Dominance
        if adx_data.get('trending') and not adx_data.get('di_bullish'):
            bear_score += 10
            reasons.append(f"DN8: ADX={adx_data.get('adx', 0):.0f} trending, DI- dominant")
            if adx_data.get('strong_trend'):
                bear_score += 5
                reasons.append("DN8: Strong bearish trend (ADX>40)")

        # DN-9: Trendline Breakdown
        for sup in trendlines.get('support', []):
            try:
                idx = len(data) - 1
                projected = (sup.get('slope', 0) * idx) + sup.get('intercept', 0)
                if projected > 0 and price < projected * 0.998:
                    bear_score += 10
                    reasons.append("DN9: Support trendline breakdown")
                    break
            except Exception:
                pass

        # DN-10: Market Structure (LH/LL)
        if market_struct.get('structure') == 'downtrend':
            bear_score += 10
            reasons.append("DN10: Market structure downtrend (LH/LL)")
            if market_struct.get('lh') and market_struct.get('ll'):
                bear_score += 5
                reasons.append("DN10: Both Lower-High and Lower-Low confirmed")

        # ============================================================ #
        #              BONUS: Candlestick + Harmonic Confluence          #
        # ============================================================ #

        if bull_score > bear_score:
            for cpat in candlestick_patterns:
                direction = cpat.get('direction', '') if isinstance(cpat, dict) else getattr(cpat, 'direction', '')
                conf = cpat.get('confidence', 0.5) if isinstance(cpat, dict) else getattr(cpat, 'confidence', 0.5)
                if direction == 'bullish':
                    bull_score += int(conf * 8)
                    pname = cpat.get('pattern_name', '?') if isinstance(cpat, dict) else getattr(cpat, 'pattern_name', '?')
                    reasons.append(f"Candle: Bullish {pname}")
                    break

        if bear_score > bull_score:
            for cpat in candlestick_patterns:
                direction = cpat.get('direction', '') if isinstance(cpat, dict) else getattr(cpat, 'direction', '')
                conf = cpat.get('confidence', 0.5) if isinstance(cpat, dict) else getattr(cpat, 'confidence', 0.5)
                if direction == 'bearish':
                    bear_score += int(conf * 8)
                    pname = cpat.get('pattern_name', '?') if isinstance(cpat, dict) else getattr(cpat, 'pattern_name', '?')
                    reasons.append(f"Candle: Bearish {pname}")
                    break

        for h in harmonics:
            h_dir = h.get('direction', '') if isinstance(h, dict) else getattr(h, 'direction', '')
            if h_dir == 'bullish':
                bull_score += 8
                reasons.append("Harmonic bullish pattern detected")
            elif h_dir == 'bearish':
                bear_score += 8
                reasons.append("Harmonic bearish pattern detected")

        if stochastic.get('oversold') and bull_score > bear_score:
            bull_score += 6
            reasons.append("Stochastic oversold in uptrend (pullback buy)")
        if stochastic.get('overbought') and bear_score > bull_score:
            bear_score += 6
            reasons.append("Stochastic overbought in downtrend (rally sell)")

        # Kill zone multiplier
        kz_mult = killzone.get('multiplier', 1.0)
        bull_score = int(bull_score * kz_mult)
        bear_score = int(bear_score * kz_mult)

        # ============================================================ #
        #                        FINAL DECISION                         #
        # ============================================================ #

        if bull_score > bear_score and bull_score >= 25:
            signal = "BUY"
            confidence = min(bull_score, 100)
        elif bear_score > bull_score and bear_score >= 25:
            signal = "SELL"
            confidence = min(bear_score, 100)
        else:
            signal = "NEUTRAL"
            confidence = max(bull_score, bear_score)
            
        return {
            "signal": signal,
            "confidence": min(confidence, 100),
            "reason": " | ".join(reasons[:8]) if reasons else "No clear trend setup",
            "strategy_type": "Trend Following"
        }
