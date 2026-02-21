import pandas as pd
import numpy as np
import asyncio
import importlib.util
import os
import logging
from typing import Dict, List
from datetime import datetime
from app.engine.crypto_exchange import crypto_service
from app.engine.confluence_engine import UnifiedConfluenceEngine
from app.engine.technical_analysis import TechnicalAnalysisEngine

logger = logging.getLogger("BacktestEngine")

# Strategy imports
try:
    from app.engine.strategies.strategy_orchestrator import StrategyOrchestrator
    from app.engine.strategies.trend_strategy import TrendStrategy
    from app.engine.strategies.range_strategy import RangeStrategy
    from app.engine.strategies.counter_trend_strategy import CounterTrendStrategy
    from app.engine.strategies.institutional_strategy import InstitutionalStrategy
except ImportError:
    StrategyOrchestrator = None

try:
    from app.engine.regime_detector import RegimeDetector
except ImportError:
    RegimeDetector = None


# ═══════════════════════════════════════════════════════════════
# ALL AVAILABLE STRATEGIES
# ═══════════════════════════════════════════════════════════════
STRATEGY_REGISTRY = [
    # --- Individual Technical Strategies ---
    {"id": "ema_crossover",       "name": "EMA Crossover",              "category": "Technical",      "description": "Golden/Death cross using EMA 20/50. Buys on golden cross, sells on death cross."},
    {"id": "rsi_reversal",        "name": "RSI Reversal",               "category": "Technical",      "description": "Buys when RSI(14) drops below 30 (oversold), sells when RSI rises above 70 (overbought)."},
    {"id": "bollinger_reversion", "name": "Bollinger Band Reversion",   "category": "Technical",      "description": "Mean-reversion: buys at lower band, sells at upper band (2σ Bollinger Bands)."},
    {"id": "macd_crossover",      "name": "MACD Crossover",             "category": "Technical",      "description": "Buys when MACD line crosses above signal, sells when it crosses below."},
    {"id": "vwap_bounce",         "name": "VWAP Bounce",                "category": "Technical",      "description": "Buys pullbacks to VWAP from above (support), sells rallies to VWAP from below."},
    # --- Smart Money / ICT ---
    {"id": "order_block",         "name": "Order Block Bounce",         "category": "Smart Money",    "description": "ICT Order Block strategy: enters when price retests a detected bullish/bearish OB."},
    {"id": "fvg_retest",          "name": "Fair Value Gap Retest",      "category": "Smart Money",    "description": "Enters when price fills a Fair Value Gap (FVG imbalance zone)."},
    {"id": "liquidity_sweep",     "name": "Liquidity Sweep Reversal",   "category": "Smart Money",    "description": "Detects stop hunts beyond swing highs/lows, enters on confirmed reversal."},
    # --- Pattern-Based ---
    {"id": "harmonic_patterns",   "name": "Harmonic Patterns",          "category": "Pattern",        "description": "Gartley, Bat, Butterfly, Crab — enters at pattern completion (D point)."},
    {"id": "candlestick_reversal","name": "Candlestick Reversal",       "category": "Pattern",        "description": "Bullish/Bearish engulfing, pin bars, doji reversals at key levels."},
    {"id": "chart_patterns",      "name": "Chart Patterns",             "category": "Pattern",        "description": "Head & Shoulders, Double Top/Bottom, Triangles, Wedges."},
    # --- Composite / Advanced ---
    {"id": "trend_strategy",      "name": "Trend Following",            "category": "Composite",      "description": "HH/HL structure + EMA alignment + RSI pullback in trend direction."},
    {"id": "range_strategy",      "name": "Range / Mean Reversion",     "category": "Composite",      "description": "Bollinger + RSI + S/R support for ranging markets."},
    {"id": "counter_trend",       "name": "Counter-Trend Reversal",     "category": "Composite",      "description": "Extreme RSI fades + Fibonacci retracement bounces + Pin bar reversals."},
    {"id": "institutional",       "name": "Institutional (ICT Full)",   "category": "Composite",      "description": "Full ICT: Order Blocks + FVG + Liquidity Sweeps + event-driven momentum."},
    {"id": "scanner_confluence",  "name": "Scanner Confluence",         "category": "Composite",      "description": "Weighted confluence of ALL 10+ sub-signals (EMA, RSI, OB, FVG, Harmonics, etc.) with dynamic weights."},
    {"id": "auto_regime",         "name": "Auto Regime Selector",       "category": "Adaptive",       "description": "Detects market regime (Trend/Range/Volatile) and auto-selects the best strategy."},
]


# ═══════════════════════════════════════════════════════════════
# CUSTOM / AI-GENERATED STRATEGY LOADER
# ═══════════════════════════════════════════════════════════════
GENERATED_DIR = os.path.join(os.path.dirname(__file__), "..", "strategies", "generated")

def _load_generated_strategy_class(module_name: str):
    """
    Dynamically import a generated strategy file and return its strategy class.
    Handles the inconsistent interfaces from LLM-generated code.
    """
    file_path = os.path.join(GENERATED_DIR, f"{module_name}.py")
    if not os.path.exists(file_path):
        return None
    try:
        spec = importlib.util.spec_from_file_location(module_name, file_path)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        # Find any class ending in 'Strategy' (except BaseStrategy)
        for attr_name in dir(module):
            if attr_name.endswith("Strategy") and attr_name != "BaseStrategy":
                return getattr(module, attr_name)
    except Exception as e:
        logger.warning(f"Failed to load generated strategy {module_name}: {e}")
    return None


def _run_custom_strategy(strategy_class, window: pd.DataFrame) -> str:
    """
    Execute a custom/AI-generated strategy class on a data window.
    Adapts for inconsistent interfaces (bool, dict, list returns; Close vs close).
    Returns 'BUY', 'SELL', or 'NEUTRAL'.
    """
    try:
        # Prepare data with both column name conventions
        df = window.copy()
        # Ensure both lowercase and capitalized columns exist
        for col in ['open', 'high', 'low', 'close', 'volume']:
            if col in df.columns:
                df[col.capitalize()] = df[col]
            elif col.capitalize() in df.columns:
                df[col] = df[col.capitalize()]

        # Try to instantiate — some constructors take data, some don't
        instance = None
        try:
            instance = strategy_class(df)
        except TypeError:
            try:
                instance = strategy_class()
            except Exception:
                return "NEUTRAL"

        if instance is None:
            return "NEUTRAL"

        # Call analyze
        result = instance.analyze(df)

        # Adapt the result to BUY/SELL/NEUTRAL
        if isinstance(result, bool):
            return "BUY" if result else "NEUTRAL"

        if isinstance(result, str):
            r = result.upper()
            if r in ("BUY", "SELL"): return r
            return "NEUTRAL"

        if isinstance(result, dict):
            sig = str(result.get("signal", result.get("Signal", "NEUTRAL"))).upper()
            conf = float(result.get("confidence", result.get("Confidence", 100)))
            if sig in ("BUY", "SELL") and conf > 40:
                return sig
            return "NEUTRAL"

        if isinstance(result, list) and len(result) > 0:
            last = result[-1]
            if isinstance(last, dict):
                if last.get("Buy", False): return "BUY"
                if last.get("Sell", False): return "SELL"
            return "NEUTRAL"

    except Exception as e:
        logger.debug(f"Custom strategy error: {e}")
    return "NEUTRAL"


def list_generated_strategies() -> List[Dict]:
    """
    Scan generated strategies directory and return metadata for each.
    Used by the API to populate the strategy dropdown dynamically.
    """
    results = []
    if not os.path.exists(GENERATED_DIR):
        return results
    for filename in sorted(os.listdir(GENERATED_DIR)):
        if filename.endswith(".py") and not filename.startswith("__"):
            module_name = filename[:-3]
            # Try to extract class name for display
            display_name = module_name.replace("_strategy", "").replace("_", " ").title()
            results.append({
                "id": f"custom:{module_name}",
                "name": f"AI: {display_name}",
                "category": "AI-Generated",
                "description": f"Custom AI-generated strategy ({filename}). Created by Genesis Code Factory.",
                "module": module_name,
                "filename": filename,
            })
    return results


class BacktestEngine:
    """
    Professional-grade simulation engine for historical strategy testing.
    Uses real OHLCV data from exchanges via CCXT.
    """
    def __init__(self):
        self.confluence_engine = UnifiedConfluenceEngine()
        self.ta_engine = TechnicalAnalysisEngine()
        self.exchange = crypto_service
        self.orchestrator = StrategyOrchestrator() if StrategyOrchestrator else None
        self.regime_detector = RegimeDetector() if RegimeDetector else None

    def _generate_ta_data(self, window: pd.DataFrame) -> Dict:
        """Run full technical analysis on a data window to feed strategy engines."""
        try:
            return self.ta_engine.run_full_analysis(window)
        except Exception:
            # Fallback minimal TA data
            rsi_val = 50
            try:
                delta = window['close'].diff()
                gain = (delta.where(delta > 0, 0)).rolling(14).mean().iloc[-1]
                loss = (-delta.where(delta < 0, 0)).rolling(14).mean().iloc[-1]
                rs = gain / loss if loss > 0 else 0
                rsi_val = 100 - (100 / (1 + rs))
            except: pass
            ema200 = window['close'].ewm(span=min(200, len(window))).mean().iloc[-1]
            return {
                "indicators": {"rsi": rsi_val, "ema_trend": "bullish" if window['close'].iloc[-1] > ema200 else "bearish"},
                "smart_money": {"order_blocks": [], "fvgs": []},
                "harmonics": [], "chart_patterns": [], "candlestick_patterns": [],
                "trendlines": {"support": [], "resistance": []},
                "fibonacci": {}, "sr_levels": [],
            }

    def _detect_regime(self, window: pd.DataFrame) -> str:
        """Detect market regime from data."""
        if self.regime_detector:
            try:
                regime = self.regime_detector.analyze(window)
                return getattr(regime, 'trend', 'unknown').upper() if hasattr(regime, 'trend') else str(regime).upper()
            except: pass
        # Fallback: simple EMA-based regime
        try:
            ema20 = window['close'].ewm(span=20).mean().iloc[-1]
            ema50 = window['close'].ewm(span=50).mean().iloc[-1]
            atr = (window['high'] - window['low']).rolling(14).mean().iloc[-1]
            avg_price = window['close'].mean()
            volatility = atr / avg_price
            if volatility > 0.03: return "VOLATILE"
            if abs(ema20 - ema50) / avg_price < 0.005: return "SIDEWAYS"
            return "BULLISH" if ema20 > ema50 else "BEARISH"
        except:
            return "UNKNOWN"

    def _get_signal(self, strategy_name: str, window: pd.DataFrame, ta_data: Dict, regime: str) -> str:
        """
        Dispatch to the correct strategy engine and return 'BUY', 'SELL', or 'NEUTRAL'.
        """
        # ── AI-Generated / Custom Strategies ───────────────────────
        if strategy_name.startswith("custom:"):
            module_name = strategy_name.split(":", 1)[1]
            # Cache loaded classes to avoid re-importing every bar
            if not hasattr(self, '_custom_cache'):
                self._custom_cache = {}
            if module_name not in self._custom_cache:
                self._custom_cache[module_name] = _load_generated_strategy_class(module_name)
            cls = self._custom_cache[module_name]
            if cls:
                return _run_custom_strategy(cls, window)
            return "NEUTRAL"

        current_price = window['close'].iloc[-1]
        prev_price = window['close'].iloc[-2] if len(window) > 1 else current_price

        # ── Individual Technical Strategies ────────────────────────
        if strategy_name == "ema_crossover":
            ema20 = window['close'].ewm(span=20).mean()
            ema50 = window['close'].ewm(span=50).mean()
            if ema20.iloc[-2] <= ema50.iloc[-2] and ema20.iloc[-1] > ema50.iloc[-1]: return "BUY"
            if ema20.iloc[-2] >= ema50.iloc[-2] and ema20.iloc[-1] < ema50.iloc[-1]: return "SELL"
            return "NEUTRAL"

        if strategy_name == "rsi_reversal":
            try:
                delta = window['close'].diff()
                gain = (delta.where(delta > 0, 0)).rolling(14).mean().iloc[-1]
                loss = (-delta.where(delta < 0, 0)).rolling(14).mean().iloc[-1]
                rs = gain / loss if loss > 0 else 0
                rsi = 100 - (100 / (1 + rs))
                if rsi < 30: return "BUY"
                if rsi > 70: return "SELL"
            except: pass
            return "NEUTRAL"

        if strategy_name == "bollinger_reversion":
            sma = window['close'].rolling(20).mean().iloc[-1]
            std = window['close'].rolling(20).std().iloc[-1]
            if current_price < sma - 2 * std: return "BUY"
            if current_price > sma + 2 * std: return "SELL"
            return "NEUTRAL"

        if strategy_name == "macd_crossover":
            ema12 = window['close'].ewm(span=12).mean()
            ema26 = window['close'].ewm(span=26).mean()
            macd = ema12 - ema26
            signal_line = macd.ewm(span=9).mean()
            if macd.iloc[-2] <= signal_line.iloc[-2] and macd.iloc[-1] > signal_line.iloc[-1]: return "BUY"
            if macd.iloc[-2] >= signal_line.iloc[-2] and macd.iloc[-1] < signal_line.iloc[-1]: return "SELL"
            return "NEUTRAL"

        if strategy_name == "vwap_bounce":
            try:
                tp = (window['high'] + window['low'] + window['close']) / 3
                vwap = (tp * window['volume']).cumsum() / window['volume'].cumsum()
                vwap_val = vwap.iloc[-1]
                prev_close = window['close'].iloc[-2]
                # Price crosses above VWAP from below
                if prev_close < vwap.iloc[-2] and current_price > vwap_val: return "BUY"
                if prev_close > vwap.iloc[-2] and current_price < vwap_val: return "SELL"
            except: pass
            return "NEUTRAL"

        # ── Smart Money / ICT ──────────────────────────────────────
        if strategy_name == "order_block":
            obs = ta_data.get('smart_money', {}).get('order_blocks', [])
            if obs:
                last_ob = obs[-1]
                ob_mid = (last_ob['top'] + last_ob['bottom']) / 2
                if abs(current_price - ob_mid) / current_price < 0.005:
                    return "BUY" if last_ob['type'] == 'bullish' else "SELL"
            return "NEUTRAL"

        if strategy_name == "fvg_retest":
            fvgs = ta_data.get('smart_money', {}).get('fvgs', [])
            for fvg in fvgs[-3:]:
                if fvg['type'] == 'bullish' and fvg['bottom'] <= current_price <= fvg['top']: return "BUY"
                if fvg['type'] == 'bearish' and fvg['bottom'] <= current_price <= fvg['top']: return "SELL"
            return "NEUTRAL"

        if strategy_name == "liquidity_sweep":
            smc = ta_data.get('smart_money', {})
            sweeps = smc.get('liquidity_sweeps', []) if isinstance(smc, dict) else []
            for sweep in sweeps[-2:]:
                if hasattr(sweep, 'sweep_type'):
                    if sweep.sweep_type == 'sell_side' and getattr(sweep, 'reversal_confirmed', False): return "BUY"
                    if sweep.sweep_type == 'buy_side' and getattr(sweep, 'reversal_confirmed', False): return "SELL"
                elif isinstance(sweep, dict):
                    if sweep.get('type') == 'sell_side': return "BUY"
                    if sweep.get('type') == 'buy_side': return "SELL"
            return "NEUTRAL"

        # ── Pattern-Based ──────────────────────────────────────────
        if strategy_name == "harmonic_patterns":
            harmonics = ta_data.get('harmonics', [])
            for h in harmonics[-2:]:
                direction = h.get('direction') if isinstance(h, dict) else getattr(h, 'direction', None)
                if direction == 'bullish': return "BUY"
                if direction == 'bearish': return "SELL"
            return "NEUTRAL"

        if strategy_name == "candlestick_reversal":
            # Detect engulfing patterns directly
            if len(window) >= 2:
                c = window.iloc[-1]; p = window.iloc[-2]
                if c['close'] > c['open'] and p['close'] < p['open']:
                    if c['close'] > p['open'] and c['open'] < p['close']: return "BUY"
                if c['close'] < c['open'] and p['close'] > p['open']:
                    if c['close'] < p['open'] and c['open'] > p['close']: return "SELL"
            return "NEUTRAL"

        if strategy_name == "chart_patterns":
            pats = ta_data.get('chart_patterns', [])
            for pat in pats[-2:]:
                bias = pat.get('pattern_bias') if isinstance(pat, dict) else getattr(pat, 'pattern_bias', None)
                if bias == 'bullish': return "BUY"
                if bias == 'bearish': return "SELL"
            return "NEUTRAL"

        # ── Composite Strategies (from strategies/ module) ─────────
        if strategy_name == "trend_strategy":
            try:
                result = TrendStrategy().analyze(window, ta_data)
                if result['signal'] in ['BUY', 'SELL'] and result.get('confidence', 0) > 50:
                    return result['signal']
            except: pass
            return "NEUTRAL"

        if strategy_name == "range_strategy":
            try:
                result = RangeStrategy().analyze(window, ta_data)
                if result['signal'] in ['BUY', 'SELL'] and result.get('confidence', 0) > 50:
                    return result['signal']
            except: pass
            return "NEUTRAL"

        if strategy_name == "counter_trend":
            try:
                result = CounterTrendStrategy().analyze(window, ta_data)
                if result['signal'] in ['BUY', 'SELL'] and result.get('confidence', 0) > 50:
                    return result['signal']
            except: pass
            return "NEUTRAL"

        if strategy_name == "institutional":
            try:
                regime_dict = {"regime": regime, "trend": regime.lower(), "liquidity": "normal"}
                result = InstitutionalStrategy().analyze(window, ta_data, regime_dict)
                if result['signal'] in ['BUY', 'SELL'] and result.get('confidence', 0) > 50:
                    return result['signal']
            except: pass
            return "NEUTRAL"

        if strategy_name == "scanner_confluence":
            # Use the full weighted score from TA engine
            try:
                weights = {
                    'WEIGHT_EMA': 1.2, 'WEIGHT_RSI_LEVEL': 1.0, 'WEIGHT_SMC_OB': 1.0,
                    'WEIGHT_SMC_FVG': 1.0, 'WEIGHT_VOL_POC': 0.8, 'WEIGHT_LINREG': 0.6,
                    'WEIGHT_HARMONIC': 1.0, 'WEIGHT_TRENDLINE': 0.8, 'WEIGHT_ICT_KILLZONE': 0.5,
                    'WEIGHT_PATTERN_CDL': 0.8, 'WEIGHT_PATTERN_CHART': 1.0,
                }
                score = self.ta_engine.analyze_weighted(window.copy(), weights)
                if score > 1.5: return "BUY"
                if score < -1.5: return "SELL"
            except: pass
            return "NEUTRAL"

        if strategy_name == "auto_regime":
            # Auto-select strategy based on detected regime
            if self.orchestrator:
                try:
                    result = self.orchestrator.execute_all(window, ta_data, regime)
                    if result['signal'] in ['BUY', 'SELL'] and result.get('confidence', 0) > 50:
                        return result['signal']
                except: pass
            return "NEUTRAL"

        return "NEUTRAL"

    async def run(self, symbol: str, timeframe: str = "1h", limit: int = 500, initial_balance: float = 10000, strategy_name: str = "scanner_confluence", strategy_overrides: Dict = None):
        """
        Run a full historical backtest using REAL exchange data.
        """
        # 1. Fetch REAL historical data from exchange
        df = await self.exchange.get_ohlcv(symbol, timeframe, limit=limit)

        if df.empty:
            return {"error": f"No data available for {symbol}. Check symbol format (e.g. BTC/USDT) and exchange connectivity."}

        if 'timestamp' not in df.columns:
            df['timestamp'] = df.index

        # Extract position sizing from overrides
        pos_size_pct = 0.10
        if strategy_overrides and "position_size_pct" in strategy_overrides:
            pos_size_pct = strategy_overrides["position_size_pct"]

        results = {
            "initial_balance": initial_balance,
            "final_balance": initial_balance,
            "total_trades": 0,
            "winning_trades": 0,
            "losing_trades": 0,
            "win_rate": 0,
            "total_pnl": 0,
            "profit_factor": 0,
            "equity_curve": [],
            "trades": [],
            "candles_processed": 0,
            "signals_generated": 0,
            "data_source": "live_exchange",
            "exchange": getattr(self.exchange, 'exchange_name', 'binance'),
        }

        current_balance = initial_balance
        open_trade = None
        lookback = 52

        for i in range(lookback, len(df)):
            window = df.iloc[max(0, i - lookback):i + 1].copy()
            current_bar = window.iloc[-1]
            current_price = current_bar['close']
            timestamp = current_bar['timestamp']
            results["candles_processed"] += 1

            if not open_trade:
                # Generate TA data for strategy engines
                try:
                    ta_data = self._generate_ta_data(window)
                except:
                    ta_data = {"indicators": {"rsi": 50, "ema_trend": "neutral"}, "smart_money": {"order_blocks": [], "fvgs": []}, "harmonics": [], "chart_patterns": [], "candlestick_patterns": [], "trendlines": {}, "fibonacci": {}}

                # Detect regime (cached per ~20 bars for performance)
                regime = "UNKNOWN"
                if i % 20 == 0 or i == lookback:
                    regime = self._detect_regime(window)

                # Get signal from selected strategy
                signal_side = self._get_signal(strategy_name, window, ta_data, regime)

                if signal_side in ["BUY", "SELL"]:
                    results["signals_generated"] += 1

                    # Calculate SL/TP
                    sl_pct = strategy_overrides.get("stop_loss_pct", 0.02) if strategy_overrides else 0.02
                    tp_pct = strategy_overrides.get("take_profit_pct", 0.04) if strategy_overrides else 0.04

                    if signal_side == 'BUY':
                        sl_price = current_price * (1 - sl_pct)
                        tp_price = current_price * (1 + tp_pct)
                    else:
                        sl_price = current_price * (1 + sl_pct)
                        tp_price = current_price * (1 - tp_pct)

                    open_trade = {
                        "symbol": symbol,
                        "side": signal_side,
                        "entry_price": current_price,
                        "sl": sl_price,
                        "tp": tp_price,
                        "entry_time": str(timestamp),
                        "qty": (current_balance * pos_size_pct) / current_price
                    }
            else:
                # Exit logic
                exit_price = None
                exit_reason = ""

                if open_trade["side"] == "BUY":
                    if current_bar['low'] <= open_trade["sl"]:
                        exit_price = open_trade["sl"]; exit_reason = "SL"
                    elif current_bar['high'] >= open_trade["tp"]:
                        exit_price = open_trade["tp"]; exit_reason = "TP"
                else:
                    if current_bar['high'] >= open_trade["sl"]:
                        exit_price = open_trade["sl"]; exit_reason = "SL"
                    elif current_bar['low'] <= open_trade["tp"]:
                        exit_price = open_trade["tp"]; exit_reason = "TP"

                if exit_price:
                    fee = 0.001
                    pnl_raw = (exit_price - open_trade["entry_price"]) if open_trade["side"] == "BUY" else (open_trade["entry_price"] - exit_price)
                    pnl_cash = (pnl_raw * open_trade["qty"]) - (exit_price * open_trade["qty"] * fee)
                    current_balance += pnl_cash

                    results["trades"].append({
                        **open_trade,
                        "exit_price": exit_price,
                        "exit_time": str(timestamp),
                        "pnl_cash": round(pnl_cash, 2),
                        "exit_reason": exit_reason,
                    })
                    results["total_trades"] += 1
                    if pnl_cash > 0: results["winning_trades"] += 1
                    else: results["losing_trades"] += 1
                    open_trade = None

            results["equity_curve"].append(round(current_balance, 2))

        # ── Final metrics ──────────────────────────────────────────
        results["final_balance"] = round(current_balance, 2)
        results["total_pnl"] = round(current_balance - initial_balance, 2)
        results["net_profit"] = results["total_pnl"]
        results["net_profit_pct"] = round((results["total_pnl"] / initial_balance) * 100, 2)

        if results["total_trades"] > 0:
            results["win_rate"] = round((results["winning_trades"] / results["total_trades"]) * 100, 2)
            wins = [t["pnl_cash"] for t in results["trades"] if t["pnl_cash"] > 0]
            losses = [t["pnl_cash"] for t in results["trades"] if t["pnl_cash"] <= 0]
            total_win = sum(wins)
            total_loss = abs(sum(losses)) if losses else 1.0
            results["profit_factor"] = round(total_win / total_loss, 2)
            results["avg_win"] = round(total_win / len(wins), 2) if wins else 0
            results["avg_loss"] = round(sum(losses) / len(losses), 2) if losses else 0
            results["largest_win"] = round(max(wins), 2) if wins else 0
            results["largest_loss"] = round(min(losses), 2) if losses else 0
        else:
            results["profit_factor"] = 0

        # Drawdown
        peak = initial_balance
        max_dd = 0
        for eq in results["equity_curve"]:
            if eq > peak: peak = eq
            dd = (peak - eq) / peak
            if dd > max_dd: max_dd = dd
        results["max_drawdown_pct"] = round(max_dd * 100, 2)
        results["max_drawdown"] = round(max_dd * initial_balance, 2)

        # Risk-adjusted ratios
        eq = results["equity_curve"]
        if len(eq) > 2:
            returns = np.diff(eq) / np.array(eq[:-1])
            mean_ret = np.mean(returns)
            std_ret = np.std(returns)
            tf_map = {"5m": 288, "15m": 96, "1h": 24, "4h": 6, "1D": 1}
            bars_per_day = tf_map.get(timeframe, 24)
            annual_factor = np.sqrt(bars_per_day * 252)
            results["sharpe_ratio"] = round(float((mean_ret / std_ret) * annual_factor), 2) if std_ret > 0 else 0
            down = returns[returns < 0]
            down_std = np.std(down) if len(down) > 0 else 0
            results["sortino_ratio"] = round(float((mean_ret / down_std) * annual_factor), 2) if down_std > 0 else 0
            annual_return = mean_ret * bars_per_day * 252
            results["calmar_ratio"] = round(float(annual_return / (max_dd if max_dd > 0 else 1)), 2)
        else:
            results["sharpe_ratio"] = 0
            results["sortino_ratio"] = 0
            results["calmar_ratio"] = 0

        return results

backtest_engine = BacktestEngine()
