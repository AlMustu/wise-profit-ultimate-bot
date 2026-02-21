import numpy as np
import pandas as pd
from typing import Dict, List
from scipy.optimize import minimize

class PortfolioOptimizer:
    """
    Tier 1 Quantitative Optimization.
    Uses Modern Portfolio Theory (Markowitz) to find the Efficient Frontier.
    Goals: Maximize Sharpe Ratio or Minimize Volatility.
    """
    
    def optimize_weights(self, price_data: pd.DataFrame, risk_free_rate: float = 0.02) -> Dict[str, float]:
        """
        Input: DataFrame where columns are Asset Tickers and rows are Historical Prices.
        Output: Optimal weighting { 'BTC': 0.4, 'ETH': 0.3 ... }
        """
        if price_data.empty: return {}
        
        # Calculate Log Returns
        returns = np.log(price_data / price_data.shift(1)).dropna()
        
        # Mean Returns & Covariance Matrix
        mean_returns = returns.mean() * 365 # Annualized
        cov_matrix = returns.cov() * 365
        
        num_assets = len(price_data.columns)
        assets = price_data.columns
        
        # Objective Function: Negative Sharpe Ratio (to minimize)
        def negative_sharpe(weights):
            p_ret = np.sum(mean_returns * weights)
            p_vol = np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights)))
            return - (p_ret - risk_free_rate) / p_vol
            
        # Constraints: Sum of weights = 1
        constraints = ({'type': 'eq', 'fun': lambda x: np.sum(x) - 1})
        
        # Bounds: 0 <= weight <= 1 (No short selling in this allocation model)
        bounds = tuple((0, 1) for _ in range(num_assets))
        
        # Initial Guess: Equal weights
        init_guess = num_assets * [1. / num_assets,]
        
        result = minimize(negative_sharpe, init_guess, method='SLSQP', bounds=bounds, constraints=constraints)
        
        optimal_weights = {}
        for asset, weight in zip(assets, result.x):
            optimal_weights[asset] = round(weight, 4)
            
        return optimal_weights

    def calculate_kelly_criterion(self, win_rate: float, win_loss_ratio: float) -> float:
        """
        Kelly Criterion for Position Sizing.
        f* = (W - (1-W)/R)
        """
        if win_loss_ratio == 0: return 0.0
        kelly = win_rate - (1 - win_rate) / win_loss_ratio
        return max(0, kelly) # No negative sizing

portfolio_optimizer = PortfolioOptimizer()
