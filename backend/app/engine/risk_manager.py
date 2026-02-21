import pandas as pd
import numpy as np
from typing import Dict, Optional, Tuple
from dataclasses import dataclass

@dataclass
class RiskParameters:
    stop_loss: float
    take_profit: float
    position_size: float
    risk_reward_ratio: float
    trailing_stop: Optional[float] = None
    breakeven_level: Optional[float] = None

class RiskManager:
    """
    Advanced Risk Management system.
    Calculates position sizes, dynamic SL/TP levels, and trailing stops.
    """
    
    def __init__(self, use_rl: bool = True):
        self.risk_per_trade = 0.02 # 2% default
        self.max_exposure = 0.10 # 10% max total exposure
        self.use_rl = use_rl

    def calculate_atr(self, data: pd.DataFrame, period: int = 14) -> float:
        """Calculate current ATR for volatility-based stops."""
        high_low = data['high'] - data['low']
        high_close = np.abs(data['high'] - data['close'].shift())
        low_close = np.abs(data['low'] - data['close'].shift())
        tr = pd.concat([high_low, high_close, low_close], axis=1).max(axis=1)
        atr = tr.rolling(period).mean()
        return atr.iloc[-1]

    def calculate_position_size_dynamic(self, 
                                account_balance: float, 
                                entry_price: float, 
                                stop_loss: float, 
                                win_probability: float = 0.55,
                                risk_reward_ratio: float = 2.0) -> float:
        """
        Calculates position size using Half-Kelly Criterion + Volatility Scaling.
        "Fortress" logic: Bet bigger only when the edge is mathematically proven.
        """
        # 1. Calculate Kelly Criterion
        # Kelly % = W - (1-W)/R
        # W = Win Probability, R = Win/Loss Ratio
        
        # Safety: Clamp W between 0.40 and 0.85
        w = max(0.40, min(0.85, win_probability))
        r = max(1.0, risk_reward_ratio) # Avoid division by zero issues
        
        kelly_percentage = w - ((1 - w) / r)
        
        # 2. Use "Fractional Kelly" for safety (Institutions typically use Quarter or Half Kelly)
        # Full Kelly is too volatile.
        safe_kelly = max(0.01, kelly_percentage * 0.5) # Half-Kelly
        
        # 3. Apply Risk Per Trade Cap (never risk more than 2-3% of equity on one trade)
        # Even if Kelly says 10%, we cap the *loss* checking.
        
        risk_amount_cap = account_balance * self.risk_per_trade 
        price_risk_per_unit = abs(entry_price - stop_loss)
        
        if price_risk_per_unit == 0: return 0.0
        
        # Size based on max loss
        size_based_on_risk_cap = risk_amount_cap / price_risk_per_unit
        
        # Size based on Kelly (Capital Allocation)
        size_based_on_kelly = (account_balance * safe_kelly) / entry_price
        
        # 4. Volatility Scaling (ATR Check)
        # If the Stop is HUGE (High Volatility), we naturally size down via `size_based_on_risk_cap`
        # so this is implicitly handled.
        
        # 5. Final Decision: Min of Cap and Kelly
        final_size = min(size_based_on_risk_cap, size_based_on_kelly)
        
        # 6. Sanity check: Total Exposure Cap
        max_position_value = account_balance * self.max_exposure
        max_units = max_position_value / entry_price
        
        final_size = min(final_size, max_units)
        
        return round(final_size, 6)

    def calculate_sl_tp(self, 
                        entry_price: float, 
                        atr: float, 
                        side: str) -> Tuple[float, float]:
        """
        Calculates SL/TP based on ATR (Volatility).
        """
        sl_multiplier = 1.5
        tp_multiplier = 3.0
        
        if side.upper() == "BUY":
            sl = entry_price - (atr * sl_multiplier)
            tp = entry_price + (atr * tp_multiplier)
        else:
            sl = entry_price + (atr * sl_multiplier)
            tp = entry_price - (atr * tp_multiplier)
            
        return sl, tp

    def get_risk_parameters(self, 
                             data: pd.DataFrame, 
                             entry_price: float, 
                             direction: str, 
                             account_balance: float = 10000.0,
                             market_data: Dict = None) -> RiskParameters:
        """
        Calculates all risk parameters for a potential trade.
        SL = 1.5 * ATR
        TP = 3 * ATR (2:1 RR)
        """
        atr = self.calculate_atr(data)
        
        stop_loss, take_profit = self.calculate_sl_tp(entry_price, atr, direction)
            
        # Risk amount in currency
        risk_amount = account_balance * self.risk_per_trade
        
        # Distance to SL
        sl_distance = abs(entry_price - stop_loss)
        
        # Position size = Risk Amount / SL Distance
        # Extract confidence from market_data if available (passed from Confluence Engine)
        win_prob = 0.55
        if market_data and 'confidence' in market_data:
            win_prob = market_data['confidence']
            
        position_size = self.calculate_position_size_dynamic(
            account_balance=account_balance,
            entry_price=entry_price,
            stop_loss=stop_loss,
            win_probability=win_prob,
            risk_reward_ratio=(abs(take_profit - entry_price) / sl_distance) if sl_distance > 0 else 2.0
        )
            
        rr_ratio = abs(take_profit - entry_price) / sl_distance if sl_distance > 0 else 0
        
        # Set trailing stop at 1.5 * ATR
        trailing_stop = 1.5 * atr
        
        # Set breakeven at 1:1 RR
        breakeven_level = entry_price + (sl_distance if direction.upper() == 'BUY' else -sl_distance)
            
        return RiskParameters(
            stop_loss=stop_loss,
            take_profit=take_profit,
            position_size=position_size,
            risk_reward_ratio=rr_ratio,
            trailing_stop=trailing_stop,
            breakeven_level=breakeven_level
        )
