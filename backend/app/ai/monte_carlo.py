import numpy as np
import pandas as pd
from typing import Dict, List, Optional
import logging

logger = logging.getLogger("MonteCarlo")

class MonteCarloEngine:
    """
    Advanced Monte Carlo Simulation for Portfolio Stress Testing.
    Simulates thousands of potential future equity curves based on historical performance metrics.
    """
    
    def __init__(self, num_simulations: int = 1000, forecast_days: int = 90):
        self.num_simulations = num_simulations
        self.forecast_days = forecast_days
        
    def run_simulation(self, 
                       win_rate: float, 
                       avg_win: float, 
                       avg_loss: float, 
                       trades_per_day: float,
                       start_balance: float = 10000) -> Dict:
        """
        Run Monte Carlo simulations.
        Returns:
            - Best Case Equity
            - Worst Case Equity (Max Drawdown risk)
            - Median Expected Equity
            - Probability of Ruin (< 50% of start balance)
        """
        results = []
        
        avg_trades_total = int(trades_per_day * self.forecast_days)
        
        for _ in range(self.num_simulations):
            equity = [start_balance]
            balance = start_balance
            
            # Vectorized simulation for speed
            # Generate random outcomes (Win=1, Loss=0) based on win_rate
            outcomes = np.random.choice([1, 0], size=avg_trades_total, p=[win_rate, 1-win_rate])
            
            # Generate returns
            # Simple model: Fixed Avg Win / Avg Loss
            # Advanced: Sample from normal distribution of past returns
            
            # Using simple model for robustness/speed in MVP
            pnl_vector = np.where(outcomes == 1, avg_win, -avg_loss)
            
            # Cumulative sum to get equity curve
            equity_curve = np.cumsum(pnl_vector) + start_balance
            final_equity = equity_curve[-1]
            results.append(final_equity)
            
        # Analysis
        results = np.array(results)
        
        worst_case = np.percentile(results, 5) # 95th confidence interval downside
        best_case = np.percentile(results, 95)
        median_case = np.median(results)
        
        # Ruin Probability (Balance < 50% of start)
        ruin_threshold = start_balance * 0.5
        ruin_count = np.sum(results < ruin_threshold)
        ruin_prob = (ruin_count / self.num_simulations) * 100
        
        return {
            "simulations": self.num_simulations,
            "forecast_period": f"{self.forecast_days} days",
            "worst_case_equity": round(worst_case, 2),
            "median_equity": round(median_case, 2),
            "best_case_equity": round(best_case, 2),
            "risk_of_ruin": round(ruin_prob, 2), # %
            "expected_return": round(((median_case - start_balance) / start_balance) * 100, 2)
        }

monte_carlo = MonteCarloEngine()
