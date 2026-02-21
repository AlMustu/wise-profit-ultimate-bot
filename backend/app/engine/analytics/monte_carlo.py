
import numpy as np
import pandas as pd
from typing import List, Dict

class MonteCarloSimulator:
    """
    Performs Monte Carlo simulations on trade history to estimate risk probabilities.
    Methods:
    - Bootstrap Resampling: Randomly sample trades with replacement to generate N alternative histories.
    """

    def __init__(self, iterations: int = 2500):
        self.iterations = iterations

    def run(self, trade_pnls: List[float], initial_capital: float) -> Dict:
        """
        Runs the simulation.
        :param trade_pnls: List of profit/loss amounts (cash) per trade.
        :param initial_capital: Starting account balance.
        """
        if not trade_pnls or len(trade_pnls) < 10:
            return {"error": "Insufficient trades for Monte Carlo (Min 10)"}

        trades_array = np.array(trade_pnls)
        num_trades = len(trades_array)
        
        # Matrix of simulated equity curves
        # Shape: (Iterations, Num Trades)
        # We sample INDICES to preserve trade PnL distribution
        simulations = np.random.choice(trades_array, size=(self.iterations, num_trades), replace=True)
        
        # Cumulative Sum to get Equity Curve variations (relative to 0)
        cum_pnl = np.cumsum(simulations, axis=1)
        
        # Add Initial Capital
        equity_curves = cum_pnl + initial_capital
        
        # --- METRICS CALCULATION ---
        
        # 1. Final Equity Distribution
        final_equities = equity_curves[:, -1]
        p5 = np.percentile(final_equities, 5)   # Worst 5% case
        p50 = np.percentile(final_equities, 50) # Median case
        p95 = np.percentile(final_equities, 95) # Best 5% case
        
        # 2. Max Drawdown Distribution
        # Calculate DD for each curve
        # DD = (Peak - Current) / Peak
        # This is vectorized but tricky. 
        # Using a loop or simpler numpy trick: 
        # Peaks = cumulative max
        peaks = np.maximum.accumulate(equity_curves, axis=1)
        drawdowns = (peaks - equity_curves) / peaks
        max_dds = np.max(drawdowns, axis=1) # Max DD per simulation
        
        # Risk of Ruin (Probability of hitting < 50% capital? Or 0?)
        # Let's say Ruin = hitting 0 or a specific drawdown limit (e.g. 50%)
        ruin_events = np.sum(np.min(equity_curves, axis=1) <= 0)
        risk_of_ruin = (ruin_events / self.iterations) * 100
        
        # Probability of > 30% Drawdown
        prob_dd_30 = (np.sum(max_dds > 0.30) / self.iterations) * 100
        
        return {
            "iterations": self.iterations,
            "risk_of_ruin": round(risk_of_ruin, 2), # %
            "prob_drawdown_30": round(prob_dd_30, 2), # %
            "median_profit": round(p50 - initial_capital, 2),
            "worst_case_profit": round(p5 - initial_capital, 2), # 95% VaR equivalent
            "best_case_profit": round(p95 - initial_capital, 2),
            "avg_max_drawdown": round(np.mean(max_dds) * 100, 2), # %
            "worst_max_drawdown": round(np.percentile(max_dds, 95) * 100, 2) # %
        }

monte_carlo = MonteCarloSimulator()
