import numpy as np
import pandas as pd
from typing import Dict, List
import logging

logger = logging.getLogger("PortfolioOptimizer")

class PortfolioOptimizer:
    """
    Strategic Asset Allocation using Modern Portfolio Theory (Markowitz).
    Calculates the 'Efficient Frontier' to find optimal weights.
    """
    
    def __init__(self, risk_free_rate=0.04):
        self.risk_free_rate = risk_free_rate

    def optimize_allocation(self, price_data: pd.DataFrame) -> Dict[str, float]:
        """
        Calculate optimal weights for Sharpe Ratio maximization.
        price_data: DataFrame with columns as symbols and rows as timestamps (Close Prices).
        """
        if price_data.empty:
            return {}

        # Calculate Returns
        returns = price_data.pct_change().dropna()
        mean_returns = returns.mean()
        cov_matrix = returns.cov()
        num_assets = len(mean_returns)
        
        if num_assets < 2:
            return {col: 1.0 for col in price_data.columns}

        # Simulation (Monte Carlo method for Optimization)
        # In prod, use scipy.optimize for exact solution
        num_portfolios = 5000
        results = np.zeros((3, num_portfolios))
        weights_record = []
        
        for i in range(num_portfolios):
            weights = np.random.random(num_assets)
            weights /= np.sum(weights)
            weights_record.append(weights)
            
            # Portfolio Risk/Return
            port_return = np.sum(mean_returns * weights) * 252 # Annualized
            port_std = np.sqrt(np.dot(weights.T, np.dot(cov_matrix, weights))) * np.sqrt(252)
            
            # Sharpe Ratio
            results[0,i] = port_return
            results[1,i] = port_std
            results[2,i] = (port_return - self.risk_free_rate) / port_std
            
        # Find Max Sharpe
        max_sharpe_idx = np.argmax(results[2])
        optimal_weights = weights_record[max_sharpe_idx]
        
        return dict(zip(price_data.columns, optimal_weights))

portfolio_optimizer = PortfolioOptimizer()
