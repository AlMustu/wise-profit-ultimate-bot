import logging
from typing import Dict, List, Optional
import pandas as pd

logger = logging.getLogger("PortfolioManager")

class PortfolioManager:
    """
    Manages Portfolio State and Rebalancing Logic.
    """
    
    def __init__(self, exchange_service=None):
        self.exchange = exchange_service
        self.storage_file = "data/portfolio.json"
        
    async def get_portfolio_state(self) -> Dict:
        """
        Fetches current balances (Real or Paper) and calculates weights.
        """
        try:
            # 1. Try Real Exchange Sync
            if self.exchange:
                real_bal = await self.exchange.get_balance()
                if real_bal:
                    return self._parse_exchange_balance(real_bal)
            
            # 2. Fallback to Persistent Paper State
            return self._load_paper_state()
            
        except Exception as e:
            logger.error(f"Error fetching portfolio state: {e}")
            return self._get_default_paper_state()

    def _load_paper_state(self) -> Dict:
        import json
        import os
        
        if not os.path.exists("data"):
            os.makedirs("data")
            
        if not os.path.exists(self.storage_file):
            default = self._get_default_paper_state()
            self._save_paper_state(default)
            return default
            
        try:
            with open(self.storage_file, 'r') as f:
                return json.load(f)
        except:
             return self._get_default_paper_state()

    def _save_paper_state(self, state: Dict):
        import json
        with open(self.storage_file, 'w') as f:
            json.dump(state, f, indent=4)

    def _get_default_paper_state(self) -> Dict:
        return {
            "total_value_usdt": 10000.0,
            "holdings": [
                {"asset": "USDT", "amount": 10000.0, "price": 1.0, "value_usdt": 10000.0, "weight": 1.0}
            ]
        }

    def _parse_exchange_balance(self, bal: Dict) -> Dict:
        # Convert CCXT format to our normalized format
        total_usdt = 0.0
        holdings = []
        
        # CCXT 'total' dict: {'BTC': 0.1, 'USDT': 500}
        totals = bal.get('total', {})
        
        if not totals: return self._get_default_paper_state()
        
        for asset, amount in totals.items():
            if amount > 0:
                # Need Price estimation (Mocking here just for conversion speed if price not in bal)
                # In prod, we'd fetch current price for each non-USDT asset
                price = 1.0 if asset in ["USDT", "USDC"] else 0
                val = amount * price # Simplified for now
                holdings.append({
                    "asset": asset,
                    "amount": float(amount),
                    "price": float(price),
                    "value_usdt": float(val),
                    "weight": 0 # Calc later
                })
                total_usdt += val
                
        # Return structured
        return {
            "total_value_usdt": total_usdt if total_usdt > 0 else 1.0,
            "holdings": holdings
        }

    def generate_rebalance_orders(self, current_state: Dict, target_weights: Dict[str, float]) -> List[Dict]:
        """
        Calculates orders needed to move from current weights to target weights.
        """
        orders = []
        total_val = current_state.get('total_value_usdt', 0)
        
        if total_val == 0:
            return []
            
        current_holdings = {h['asset']: h for h in current_state['holdings']}
        
        for asset, target_w in target_weights.items():
            target_val = total_val * target_w
            
            current_h = current_holdings.get(asset, {"value_usdt": 0, "price": 0})
            current_val = current_h['value_usdt']
            price = current_h['price']
            
            # If we don't have a price (new asset), we cant calculate amount. 
            # In real system, fetch price here.
            if price == 0 and asset != "USDT":
                 # Mock price for demo
                 price = 100.0 
            
            diff_val = target_val - current_val
            
            if abs(diff_val) > 10: # Minimum $10 Rebalance threshold
                side = "BUY" if diff_val > 0 else "SELL"
                amount = abs(diff_val) / price if price > 0 else 0
                
                orders.append({
                    "symbol": f"{asset}/USDT", # Assumption
                    "side": side,
                    "amount": round(amount, 6),
                    "value_usdt": round(abs(diff_val), 2),
                    "reason": f"Rebalance: Target {target_w*100}% vs Current {current_val/total_val*100:.1f}%"
                })
                
        return orders

portfolio_manager = PortfolioManager()
