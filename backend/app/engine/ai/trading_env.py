import gymnasium as gym
import numpy as np
import pandas as pd
from gymnasium import spaces

class CryptoTradingEnv(gym.Env):
    """
    Custom Environment that follows gymnasium interface.
    The AI plays the 'game' of trading to maximize Profit & Sharpe Ratio.
    """
    metadata = {'render.modes': ['human']}

    def __init__(self, df: pd.DataFrame, initial_balance=10000):
        super(CryptoTradingEnv, self).__init__()
        
        self.df = df
        self.initial_balance = initial_balance
        
        # Actions: 0=Hold, 1=Buy, 2=Sell
        self.action_space = spaces.Discrete(3)
        
        # Observation: [LogRet, RSI, DistEMA20, DistEMA50, DistEMA200, PositionStatus]
        # Shape = (6,)
        self.observation_space = spaces.Box(low=-np.inf, high=np.inf, shape=(6,), dtype=np.float32)
        
        self.current_step = 0
        self.balance = initial_balance
        self.position = 0 # 0=None, 1=Long, -1=Short (Simplified)
        self.entry_price = 0
        self.history = []
        
    def reset(self, seed=None, options=None):
        super().reset(seed=seed)
        self.balance = self.initial_balance
        self.current_step = 0
        self.position = 0
        self.entry_price = 0
        self.history = []
        return self._next_observation(), {}
        
    def _next_observation(self):
        # Get row data
        row = self.df.iloc[self.current_step]
        obs = np.array([
            row['log_ret'],
            row['rsi_norm'],
            row['dist_ema20'],
            row['dist_ema50'],
            row['dist_ema200'],
            float(self.position)
        ], dtype=np.float32)
        return obs
        
    def step(self, action):
        self.current_step += 1
        done = self.current_step >= len(self.df) - 1
        
        current_price = self.df.iloc[self.current_step]['close']
        reward = 0
        
        # Execute Action
        if action == 1: # BUY
            if self.position == 0:
                self.position = 1
                self.entry_price = current_price
            elif self.position == -1: # Close Short
                profit = (self.entry_price - current_price) / self.entry_price
                reward = profit * 100 # Scale up
                self.balance *= (1 + profit)
                self.position = 0
                
        elif action == 2: # SELL
            if self.position == 0:
                self.position = -1
                self.entry_price = current_price
            elif self.position == 1: # Close Long
                profit = (current_price - self.entry_price) / self.entry_price
                reward = profit * 100
                self.balance *= (1 + profit)
                self.position = 0
                
        # Holding cost or Unrealized PnL reward?
        # For stable training, we usually reward realized PnL only or incremental portfolio value change.
        # Simple Incremental Portfolio Value Reward:
        # new_val = self.balance + unrealized
        # reward = new_val - prev_val
        
        return self._next_observation(), reward, done, False, {}
        
    def render(self, mode='human'):
        print(f"Step: {self.current_step}, Balance: {self.balance:.2f}")
