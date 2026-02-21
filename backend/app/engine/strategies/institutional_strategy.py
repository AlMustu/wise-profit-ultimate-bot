import pandas as pd
import numpy as np
from typing import Dict

class InstitutionalStrategy:
    """
    Comprehensive INSTITUTIONAL / SMART MONEY strategy (10 sub-strategies).
    
      1. ICT Order Block bounce / rejection
      2. FVG (Fair Value Gap) retest entry
      3. Liquidity sweep reversal (Turtle Soup)
      4. BOS / CHoCH structure confirmation
      5. VSA / Volume Spread Analysis
      6. Quantitative momentum (RSI + MACD alignment)
      7. Event-driven momentum (high volatility breakout)
      8. Market microstructure (spread/volume imbalance proxy)
      9. Smart beta / Factor signals (value + momentum)
     10. Macro trend following (EMA 200 + ADX + Ichimoku cloud)
    """

    def analyze(self, data: pd.DataFrame, ta_data: Dict, regime_data: Dict = None) -> Dict:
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
        ema_data = indicators.get('ema', {})
        bollinger = indicators.get('bollinger', {})
        keltner = indicators.get('keltner', {})
        atr = indicators.get('atr', 0)

        smc = ta_data.get('smart_money', {})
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
        #               INSTITUTIONAL SUB-STRATEGIES                    #
        # ============================================================ #

        # INST-1: Order Block Bounce / Rejection
        obs = smc.get('order_blocks', [])
        for ob in obs[-3:]:
            ob_type = ob.get('type', '') if isinstance(ob, dict) else getattr(ob, 'type', '')
            ob_top = ob.get('top', ob.get('high', 0)) if isinstance(ob, dict) else getattr(ob, 'top', getattr(ob, 'high', 0))
            ob_bot = ob.get('bottom', ob.get('low', 0)) if isinstance(ob, dict) else getattr(ob, 'bottom', getattr(ob, 'low', 0))
            if ob_top > 0 and ob_bot > 0:
                if ob_bot <= price <= ob_top:
                    if ob_type == 'bullish':
                        buy_score += 15
                        reasons.append("INST1: Bounce off bullish order block")
                    elif ob_type == 'bearish':
                        sell_score += 15
                        reasons.append("INST1: Rejection at bearish order block")
                    break

        # INST-2: FVG Retest Entry
        fvgs = smc.get('fvgs', [])
        for fvg in fvgs[-3:]:
            fvg_type = fvg.get('type', '') if isinstance(fvg, dict) else getattr(fvg, 'type', '')
            fvg_top = fvg.get('top', 0) if isinstance(fvg, dict) else getattr(fvg, 'top', 0)
            fvg_bot = fvg.get('bottom', 0) if isinstance(fvg, dict) else getattr(fvg, 'bottom', 0)
            if fvg_top > 0 and fvg_bot > 0 and fvg_bot <= price <= fvg_top:
                if fvg_type == 'bullish':
                    buy_score += 14
                    reasons.append("INST2: Retest of bullish FVG")
                elif fvg_type == 'bearish':
                    sell_score += 14
                    reasons.append("INST2: Retest of bearish FVG")
                break

        # INST-3: Liquidity Sweep Reversal (Turtle Soup)
        try:
            swing_low_20 = data['low'].rolling(20).min().iloc[-2]
            swing_high_20 = data['high'].rolling(20).max().iloc[-2]
            curr_low = data['low'].iloc[-1]
            curr_high = data['high'].iloc[-1]

            if curr_low < swing_low_20 and price > swing_low_20:
                buy_score += 12
                reasons.append("INST3: Sell-side liquidity sweep → bullish reversal")
            if curr_high > swing_high_20 and price < swing_high_20:
                sell_score += 12
                reasons.append("INST3: Buy-side liquidity sweep → bearish reversal")
        except Exception:
            pass

        # Also check advanced ICT liquidity sweeps if available
        sweeps = smc.get('liquidity_sweeps', [])
        for sweep in sweeps[-2:]:
            s_type = sweep.get('sweep_type', '') if isinstance(sweep, dict) else getattr(sweep, 'sweep_type', '')
            s_rev = sweep.get('reversal_confirmed', False) if isinstance(sweep, dict) else getattr(sweep, 'reversal_confirmed', False)
            if s_type == 'sell_side' and s_rev:
                buy_score += 10
                reasons.append("INST3: Confirmed sell-side liquidity sweep reversal")
            elif s_type == 'buy_side' and s_rev:
                sell_score += 10
                reasons.append("INST3: Confirmed buy-side liquidity sweep reversal")

        # INST-4: BOS / CHoCH Structure Confirmation
        bos_list = smc.get('bos', [])
        choch_list = smc.get('choch', [])

        for bos in bos_list[-2:]:
            b_dir = bos.get('direction', '') if isinstance(bos, dict) else getattr(bos, 'direction', '')
            if b_dir == 'bullish':
                buy_score += 10
                reasons.append("INST4: Bullish BOS (Break of Structure)")
            elif b_dir == 'bearish':
                sell_score += 10
                reasons.append("INST4: Bearish BOS (Break of Structure)")

        for choch in choch_list[-2:]:
            to_trend = choch.get('to_trend', '') if isinstance(choch, dict) else getattr(choch, 'to_trend', '')
            if to_trend == 'bullish':
                buy_score += 12
                reasons.append("INST4: CHoCH → bullish trend shift")
            elif to_trend == 'bearish':
                sell_score += 12
                reasons.append("INST4: CHoCH → bearish trend shift")

        # INST-5: VSA / Volume Spread Analysis
        vol_ratio = volume_analysis.get('ratio', 1.0)
        vol_spike = volume_analysis.get('spike', False)
        vol_trend = volume_analysis.get('vol_trend', 'neutral')

        if vol_spike:
            # High volume + close near high = accumulation
            if len(data) >= 1:
                bar_range = data['high'].iloc[-1] - data['low'].iloc[-1]
                close_pos = (price - data['low'].iloc[-1]) / bar_range if bar_range > 0 else 0.5
                if close_pos > 0.7:
                    buy_score += 10
                    reasons.append(f"INST5: VSA accumulation (vol {vol_ratio:.1f}x, close near high)")
                elif close_pos < 0.3:
                    sell_score += 10
                    reasons.append(f"INST5: VSA distribution (vol {vol_ratio:.1f}x, close near low)")

        # INST-6: Quantitative Momentum (multi-indicator alignment)
        momentum_bull = 0
        momentum_bear = 0
        if rsi > 55:
            momentum_bull += 1
        elif rsi < 45:
            momentum_bear += 1
        if isinstance(macd, dict) and macd.get('histogram', 0) > 0:
            momentum_bull += 1
        elif isinstance(macd, dict) and macd.get('histogram', 0) < 0:
            momentum_bear += 1
        if stochastic.get('k', 50) > 60:
            momentum_bull += 1
        elif stochastic.get('k', 50) < 40:
            momentum_bear += 1
        if adx_data.get('di_bullish'):
            momentum_bull += 1
        else:
            momentum_bear += 1

        if momentum_bull >= 3:
            buy_score += 10
            reasons.append(f"INST6: Quantitative momentum alignment ({momentum_bull}/4 bullish)")
        elif momentum_bear >= 3:
            sell_score += 10
            reasons.append(f"INST6: Quantitative momentum alignment ({momentum_bear}/4 bearish)")

        # INST-7: Event-Driven Momentum
        is_event = regime_data.get('is_event_driven', False) if regime_data else False
        if is_event:
            if rsi > 70 and vol_spike:
                buy_score += 12
                reasons.append("INST7: Event-driven bullish momentum surge")
            elif rsi < 30 and vol_spike:
                sell_score += 12
                reasons.append("INST7: Event-driven bearish panic dump")

        # INST-8: Market Microstructure (spread/imbalance proxy)
        # Use candle wick ratio as proxy for buying/selling pressure
        try:
            bar_range = data['high'].iloc[-1] - data['low'].iloc[-1]
            if bar_range > 0:
                upper_wick = data['high'].iloc[-1] - max(data['open'].iloc[-1], price)
                lower_wick = min(data['open'].iloc[-1], price) - data['low'].iloc[-1]
                body = abs(price - data['open'].iloc[-1])
                if lower_wick > 2 * body and lower_wick > upper_wick:
                    buy_score += 8
                    reasons.append("INST8: Large lower wick = buying pressure (microstructure)")
                elif upper_wick > 2 * body and upper_wick > lower_wick:
                    sell_score += 8
                    reasons.append("INST8: Large upper wick = selling pressure (microstructure)")
        except Exception:
            pass

        # INST-9: Smart Beta / Factor Signals (value + momentum)
        # Combine mean reversion (Bollinger %B) with momentum (MACD)
        pct_b = bollinger.get('pct_b', 0.5)
        macd_hist = macd.get('histogram', 0) if isinstance(macd, dict) else 0

        # Value: price at lower value area + momentum turning up
        if pct_b < 0.2 and macd_hist > 0:
            buy_score += 8
            reasons.append("INST9: Smart beta — value (BB low) + rising momentum")
        elif pct_b > 0.8 and macd_hist < 0:
            sell_score += 8
            reasons.append("INST9: Smart beta — overvalued (BB high) + falling momentum")

        # INST-10: Macro Trend Following (EMA200 + ADX + Ichimoku)
        above_200 = ema_data.get('price_above_200', False)
        above_cloud = ichimoku.get('above_cloud', False)
        trending = adx_data.get('trending', False)
        di_bull = adx_data.get('di_bullish', False)

        macro_bull = sum([above_200, above_cloud, trending and di_bull])
        macro_bear = sum([not above_200, ichimoku.get('below_cloud', False), trending and not di_bull])

        if macro_bull >= 2:
            buy_score += 10
            reasons.append(f"INST10: Macro bullish (EMA200/Cloud/ADX: {macro_bull}/3)")
        elif macro_bear >= 2:
            sell_score += 10
            reasons.append(f"INST10: Macro bearish ({macro_bear}/3)")

        # ============================================================ #
        #                BONUS: Candlestick + Harmonic                   #
        # ============================================================ #

        for cpat in candlestick_patterns:
            direction = cpat.get('direction', '') if isinstance(cpat, dict) else getattr(cpat, 'direction', '')
            conf = cpat.get('confidence', 0.5) if isinstance(cpat, dict) else getattr(cpat, 'confidence', 0.5)
            pname = cpat.get('pattern_name', '?') if isinstance(cpat, dict) else getattr(cpat, 'pattern_name', '?')
            if direction == 'bullish' and buy_score > sell_score:
                buy_score += int(conf * 6)
                reasons.append(f"Candle: {pname}")
                break
            elif direction == 'bearish' and sell_score > buy_score:
                sell_score += int(conf * 6)
                reasons.append(f"Candle: {pname}")
                break

        for h in harmonics:
            h_dir = h.get('direction', '') if isinstance(h, dict) else getattr(h, 'direction', '')
            if h_dir == 'bullish':
                buy_score += 6
                reasons.append("Harmonic bullish confluence")
            elif h_dir == 'bearish':
                sell_score += 6
                reasons.append("Harmonic bearish confluence")

        # Premium/Discount zones
        pd_zone = smc.get('premium_discount', {})
        if isinstance(pd_zone, dict):
            zone = pd_zone.get('zone', '')
            if zone == 'discount':
                buy_score += 5
                reasons.append("SMC: Price in discount zone")
            elif zone == 'premium':
                sell_score += 5
                reasons.append("SMC: Price in premium zone")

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
            "reason": " | ".join(reasons[:8]) if reasons else "No clear institutional setup",
            "strategy_type": "Institutional/SMC"
        }
