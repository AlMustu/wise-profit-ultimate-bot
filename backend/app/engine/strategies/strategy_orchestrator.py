from typing import Dict, List, Optional
import pandas as pd
import logging

try:
    from app.engine.strategies.trend_strategy import TrendStrategy
    from app.engine.strategies.range_strategy import RangeStrategy
    from app.engine.strategies.institutional_strategy import InstitutionalStrategy
    from app.engine.strategies.counter_trend_strategy import CounterTrendStrategy
except ImportError:
    # Allow running without creating circular imports during test
    pass

logger = logging.getLogger("StrategyOrchestrator")

class StrategyOrchestrator:
    """
    The Master Brain.
    Selects and executes the best strategy based on Market Regime.
    """
    
    def __init__(self):
        self.trend_strat = TrendStrategy()
        self.range_strat = RangeStrategy()
        self.institutional_strat = InstitutionalStrategy()
        self.counter_strat = CounterTrendStrategy()
        
    def select_strategy(self, regime, is_event_driven: bool = False):
        """
        Auto-selects the best strategy instance.
        Regime is a string like "BULLISH", "BEARISH", "SIDEWAYS", "VOLATILE"
        """
        if is_event_driven:
            return self.institutional_strat # Event Driven Logic inside
        
        # Convert regime string to strategy selection
        regime_str = regime if isinstance(regime, str) else getattr(regime, 'trend', 'unknown')
        regime_lower = regime_str.lower()
            
        if regime_lower == 'sideways':
            return self.range_strat
            
        if regime_lower in ['bullish', 'bearish']:
            return self.trend_strat
        
        if regime_lower == 'volatile':
            return self.institutional_strat
            
        return self.trend_strat # Default
        
    def execute_all(self, data: pd.DataFrame, ta_data: Dict, regime_data: object) -> Dict:
        """
        Runs ALL strategies and returns the one with Highest Confidence.
        """
        results = []
        
        # Convert regime_data to dict if it's a string (simple regime like "BULLISH", "BEARISH")
        if isinstance(regime_data, str):
            regime_dict = {"regime": regime_data, "trend": regime_data.lower(), "liquidity": "normal"}
        elif hasattr(regime_data, '__dict__'):
            regime_dict = regime_data.__dict__
        else:
            regime_dict = regime_data if isinstance(regime_data, dict) else {}
        
        # 1. Run All
        s1 = self.trend_strat.analyze(data, ta_data)
        s2 = self.range_strat.analyze(data, ta_data)
        s3 = self.institutional_strat.analyze(data, ta_data, regime_dict)
        s4 = self.counter_strat.analyze(data, ta_data)
        
        results = [s1, s2, s3, s4]
        
        # 2. Filter for valid signals (BUY/SELL with confidence > 50)
        valid_signals = [r for r in results if r['signal'] in ['BUY', 'SELL'] and r['confidence'] > 50]
        
        # 3. Also get all signals for reporting average confidence
        all_confidences = [r.get('confidence', 0) for r in results]
        avg_confidence = sum(all_confidences) / len(all_confidences) if all_confidences else 0
        
        if not valid_signals:
            # No actionable signals — return the best strategy's confidence as-is
            best_wait = max(results, key=lambda x: x.get('confidence', 0))
            wait_confidence = max(avg_confidence, best_wait.get('confidence', 0))
            
            return {
                "signal": "WAIT",
                "confidence": int(wait_confidence),  # Show real confidence, not 0
                "reason": f"Monitoring ({best_wait.get('strategy_type', 'Multi-Strategy')}). Avg Conf: {avg_confidence:.0f}%",
                "strategy_used": best_wait.get('strategy_type', 'Monitoring')
            }
            
        # 4. Select Best actionable signal
        best_signal = max(valid_signals, key=lambda x: x['confidence'])
        
        return {
            "signal": best_signal['signal'],
            "confidence": best_signal['confidence'],
            "reason": best_signal['reason'],
            "strategy_used": best_signal['strategy_type']
        }

strategy_orchestrator = StrategyOrchestrator()
