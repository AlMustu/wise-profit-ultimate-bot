from abc import ABC, abstractmethod
import pandas as pd
from typing import Dict, Optional, Any
from dataclasses import dataclass
from enum import Enum


class Signal(Enum):
    BUY = "BUY"
    SELL = "SELL"
    WAIT = "WAIT"
    CLOSE_LONG = "CLOSE_LONG"
    CLOSE_SHORT = "CLOSE_SHORT"


@dataclass
class StrategyResult:
    """Standard output format for all strategies."""
    signal: Signal
    confidence: float  # 0-100
    reason: str
    entry_price: Optional[float] = None
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    position_size_modifier: float = 1.0  # Multiplier for position sizing
    metadata: Optional[Dict[str, Any]] = None
    
    def to_dict(self) -> Dict:
        return {
            "signal": self.signal.value,
            "confidence": self.confidence,
            "reason": self.reason,
            "entry_price": self.entry_price,
            "stop_loss": self.stop_loss,
            "take_profit": self.take_profit,
            "position_size_modifier": self.position_size_modifier,
            "metadata": self.metadata or {}
        }


class BaseStrategy(ABC):
    """
    Interface for all trading strategies.
    All strategies must implement the analyze method and return a standardized result.
    """
    
    def __init__(self, name: str = "BaseStrategy", version: str = "1.0"):
        self.name = name
        self.version = version
        self.parameters: Dict[str, Any] = {}
        self.is_active = True
    
    @abstractmethod
    def analyze(self, data: pd.DataFrame) -> Dict:
        """
        Analyzes the dataframe and returns a signal.
        
        Args:
            data: OHLCV DataFrame with columns ['timestamp', 'open', 'high', 'low', 'close', 'volume']
        
        Returns:
            Dict with keys:
            - "signal": "BUY" | "SELL" | "WAIT"
            - "confidence": float (0-100)
            - "reason": str explaining the signal
            - "entry_price": Optional[float]
            - "stop_loss": Optional[float]
            - "take_profit": Optional[float]
        """
        pass
    
    def get_parameters(self) -> Dict[str, Any]:
        """Returns current strategy parameters."""
        return self.parameters.copy()
    
    def set_parameters(self, params: Dict[str, Any]):
        """Update strategy parameters."""
        self.parameters.update(params)
    
    def validate_data(self, data: pd.DataFrame) -> bool:
        """Validates that required columns exist."""
        required_columns = ['open', 'high', 'low', 'close', 'volume']
        return all(col in data.columns for col in required_columns) and len(data) >= 10
    
    def on_trade_open(self, trade_info: Dict):
        """
        Callback when a trade is opened based on this strategy's signal.
        Override for custom logging/tracking.
        """
        pass
    
    def on_trade_close(self, trade_info: Dict, pnl: float):
        """
        Callback when a trade from this strategy is closed.
        Override for performance tracking.
        """
        pass
    
    def backtest(self, data: pd.DataFrame, initial_capital: float = 10000) -> Dict:
        """
        Simple walk-forward backtest of the strategy.
        Returns performance metrics.
        """
        if not self.validate_data(data):
            return {"error": "Invalid data"}
        
        capital = initial_capital
        trades = []
        position = None
        
        for i in range(20, len(data)):
            window = data.iloc[:i+1].copy()
            result = self.analyze(window)
            
            current_price = data.iloc[i]['close']
            
            if position is None and result.get('signal') == 'BUY':
                position = {
                    'entry_price': current_price,
                    'entry_idx': i,
                    'side': 'BUY'
                }
            elif position is None and result.get('signal') == 'SELL':
                position = {
                    'entry_price': current_price,
                    'entry_idx': i,
                    'side': 'SELL'
                }
            elif position is not None:
                # Simple exit after 10 bars or opposite signal
                bars_held = i - position['entry_idx']
                opposite_signal = (position['side'] == 'BUY' and result.get('signal') == 'SELL') or \
                                 (position['side'] == 'SELL' and result.get('signal') == 'BUY')
                
                if bars_held >= 10 or opposite_signal:
                    if position['side'] == 'BUY':
                        pnl = (current_price - position['entry_price']) / position['entry_price']
                    else:
                        pnl = (position['entry_price'] - current_price) / position['entry_price']
                    
                    capital *= (1 + pnl)
                    trades.append({
                        'entry': position['entry_price'],
                        'exit': current_price,
                        'pnl_pct': pnl * 100,
                        'side': position['side']
                    })
                    position = None
        
        # Calculate metrics
        if trades:
            wins = [t for t in trades if t['pnl_pct'] > 0]
            win_rate = len(wins) / len(trades) * 100
            avg_pnl = sum(t['pnl_pct'] for t in trades) / len(trades)
            total_return = (capital - initial_capital) / initial_capital * 100
        else:
            win_rate = 0
            avg_pnl = 0
            total_return = 0
        
        return {
            "strategy": self.name,
            "total_trades": len(trades),
            "win_rate": round(win_rate, 2),
            "avg_pnl_pct": round(avg_pnl, 2),
            "total_return_pct": round(total_return, 2),
            "final_capital": round(capital, 2),
            "trades": trades
        }
    
    def __repr__(self):
        return f"{self.name} v{self.version}"
