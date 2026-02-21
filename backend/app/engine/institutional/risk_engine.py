import numpy as np
import pandas as pd
from typing import Dict, List

class RiskEngine:
    """
    Enterprise Risk Management (Aladdin-style).
    Calculates Value at Risk (VaR), Expected Shortfall (CVaR), and runs Stress Tests.
    """
    
    def calculate_var(self, returns: pd.Series, confidence_level: float = 0.95) -> float:
        """
        Historical Simulation VaR.
        "We are 95% confident that we will not lose more than X% in one day."
        """
        if returns.empty: return 0.0
        return np.percentile(returns, (1 - confidence_level) * 100)

    def monte_carlo_simulation(self, current_price: float, vol: float, days: int = 30, simulations: int = 1000) -> Dict:
        """
        Projects future price paths to estimate risk profile.
        """
        dt = 1 # day
        simulation_results = []
        
        for _ in range(simulations):
            price_path = [current_price]
            price = current_price
            for _ in range(days):
                # Geometric Brownian Motion
                shock = np.random.normal(0, 1)
                drift = 0 # Assume neutral drift for risk assessment
                price = price * np.exp((drift - 0.5 * vol**2) * dt + vol * np.sqrt(dt) * shock)
                price_path.append(price)
            simulation_results.append(price_path[-1])
            
        results = np.array(simulation_results)
        worst_case = np.percentile(results, 5) # 5th percentile outcome
        best_case = np.percentile(results, 95)
        
        return {
            "worst_case_price": worst_case,
            "best_case_price": best_case,
            "expected_price": np.mean(results)
        }

    def stress_test(self, portfolio: Dict, scenario: str) -> Dict:
        """
        "What If" Sceanarios.
        scenario: 'CRASH_2008', 'COVID_2020', 'BTC_HALVING_DUMP'
        """
        impact = 0.0
        desc = ""
        
        if scenario == 'MARKET_CRASH_20':
            impact = -0.20
            desc = "Global Market Drop of 20%"
        elif scenario == 'CRYPTO_WINTER':
            impact = -0.50
            desc = "Crypto Market Drop of 50%"
        elif scenario == 'RATE_HIKE':
            impact = -0.05
            desc = "Fed Interest Rate Hike (5% Drop)"
            
        projected_pnl = portfolio.get('total_value', 10000) * impact
        
        return {
            "scenario": desc,
            "impact_pct": impact,
            "projected_loss": projected_pnl,
            "survivable": projected_pnl > -portfolio.get('total_value', 10000) * 0.3 # Survive if loss < 30%
        }

    async def check_correlation(self, symbol: str, current_holdings: List[str], threshold: float = None) -> Dict:
        """
        Prevents over-exposure to highly correlated assets.
        Returns: { "allowed": bool, "correlation": float, "conflicting_asset": str }
        """
        if not current_holdings:
            return {"allowed": True, "correlation": 0.0, "conflicting_asset": None}

        # Load Dynamic Threshold if not provided
        if threshold is None:
            from app.core.settings_manager import settings
            threshold = float(settings.get("risk", "correlation_threshold") or 0.85)

        from app.engine.macro.universal_adapter import universal_adapter
        
        # 1. Resolve Candidate Sector
        candidate_info = universal_adapter.resolve_listing(symbol)
        candidate_class = candidate_info.get('class', 'UNKNOWN')
        
        # 2. Check overlap with Holdings
        for holding in current_holdings:
             holding_info = universal_adapter.resolve_listing(holding)
             holding_class = holding_info.get('class', 'UNKNOWN')
             
             # HARD RULE: Assets in same class are assumed 85% correlated unless proven otherwise
             if holding_class == candidate_class:
                 # Simulating correlation based on heuristics
                 est_correlation = 0.85 
                 
                 if est_correlation > threshold:
                      return {
                          "allowed": False, 
                          "correlation": est_correlation, 
                          "conflicting_asset": holding
                      } 
                 
        # 3. Enhanced Pearson Check (Mock for now, ready for Data Service)
        # TODO: Connect to DataService to fetch df_candidate and df_holding
        # correlation = df_candidate['close'].corr(df_holding['close'])
        
        return {"allowed": True, "correlation": 0.0, "conflicting_asset": None}

risk_engine = RiskEngine()
