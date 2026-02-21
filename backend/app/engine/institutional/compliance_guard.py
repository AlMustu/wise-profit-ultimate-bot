import logging
from typing import Dict, List

logger = logging.getLogger("ComplianceGuard")

class ComplianceGuard:
    """
    Enforces Portfolio Rules & Constraints (Pre-Trade Compliance).
    Prevents the strategy engine from making illegal or dangerous trades.
    """
    
    def __init__(self):
        from app.core.settings_manager import settings
        risk_cfg = settings.get("risk", "default") or {}
        
        self.max_asset_allocation_pct = float(risk_cfg.get("max_asset_allocation_pct", 0.20))
        self.max_sector_allocation_pct = float(risk_cfg.get("max_sector_allocation_pct", 0.40))
        self.restricted_assets = risk_cfg.get("restricted_assets", ["LUNA", "FTT"])
        self.max_daily_drawdown_pct = float(risk_cfg.get("max_daily_loss_percent", 5.0)) / 100.0

    async def check_trade(self, signal: Dict, portfolio_state: Dict) -> Dict:
        """
        Validates a proposed trade against compliance rules.
        Returns: {'allowed': bool, 'reason': str}
        """
        symbol = signal.get('symbol', 'UNKNOWN')
        
        # 1. Blacklist Check
        for banned in self.restricted_assets:
            if banned in symbol:
                return {'allowed': False, 'reason': f"Asset {symbol} is Restricted/Blacklisted."}
        
        # 2. Daily Drawdown Check
        daily_pnl_pct = portfolio_state.get('daily_pnl_pct', 0.0)
        if daily_pnl_pct <= -self.max_daily_drawdown_pct:
            return {'allowed': False, 'reason': "Daily Risk Limit Breached (Circuit Breaker)."}
            
        # 3. Concentration Check
        current_holdings = portfolio_state.get('holdings', {})
        total_value = portfolio_state.get('total_value', 10000)
        trade_size = signal.get('size_usd', 0)
        
        current_exposure = current_holdings.get(symbol, {}).get('value_usd', 0)
        new_exposure = current_exposure + trade_size
        
        if (new_exposure / total_value) > self.max_asset_allocation_pct:
             return {'allowed': False, 'reason': f"Max Allocation Exceeded ({self.max_asset_allocation_pct*100}%)."}
             
        # 4. Sector Check (Simplified)
        # Assuming all current signals are Crypto
        # In real Aladdin, mapping symbol to sector is complex
        
        # 5. Correlation Check (Fortress Engine)
        from app.engine.institutional.risk_engine import risk_engine
        
        # Extract held symbols
        held_symbols = list(current_holdings.keys())
        correlation_check = await risk_engine.check_correlation(symbol, held_symbols)
        
        if not correlation_check['allowed']:
             return {
                 'allowed': False, 
                 'reason': f"Correlation Limit: {correlation_check['correlation']:.2f} with {correlation_check['conflicting_asset']}"
             }
        
        return {'allowed': True, 'reason': "Compliance Passed."}

compliance_guard = ComplianceGuard()
