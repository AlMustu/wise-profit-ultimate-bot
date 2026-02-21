import gymnasium as gym
import numpy as np
from gymnasium import spaces
from typing import Dict, List
import logging

logger = logging.getLogger("TradingEnv")

class TradingEnv(gym.Env):
    """
    Custom Trading Environment that follows gymnasium interface.
    Used for training RL agents to optimize position sizing and risk management.
    """
    metadata = {'render.modes': ['human']}

    def __init__(self, df, initial_balance=10000, commission=0.001, slippage=0.0005):
        super(TradingEnv, self).__init__()
        
        self.df = df
        self.initial_balance = initial_balance
        self.commission = commission
        self.slippage = slippage
        
        self.current_step = 0
        self.balance = initial_balance
        self.position = 0.0 # Current position size (positive for long, negative for short)
        self.entry_price = 0.0
        self.equity_curve = []
        
        # Action Space:
        # [0] Action Type: 0=Hold, 1=Buy, 2=Sell
        # [1] Position %: 0.0 to 1.0 (of available capital/margin)
        self.action_space = spaces.Box(
            low=np.array([0, 0]), 
            high=np.array([2, 1]), 
            dtype=np.float32
        )

        # Observation Space:
        # [Open, High, Low, Close, Volume, RSI, MACD, SentimentScore, PositionStatus, CurrentPnL]
        self.observation_space = spaces.Box(
            low=-np.inf, 
            high=np.inf, 
            shape=(10,), 
            dtype=np.float32
        )

    # ... (reset method unchanged) ...

    # ... (_next_observation unchanged) ...

    def step(self, action):
        # Execute one time step within the environment
        action_type = int(round(action[0])) # 0, 1, 2
        amount_pct = float(action[1]) # 0.0 - 1.0
        
        current_price = self.df.iloc[self.current_step]['close']
        reward = 0
        done = False
        
        # 1. Calculate PnL from previous step
        # (Simplified: assumes instant execution at close price)
        
        # 2. Execute Action
        if action_type == 1: # BUY
            if self.position <= 0: # If short or flat, close short and go long
                # Close Short if exists
                if self.position < 0:
                     # Buy to Cover
                     buy_price = current_price * (1 + self.slippage)
                     cost = abs(self.position) * buy_price
                     fee = cost * self.commission
                     pnl = (self.entry_price - buy_price) * abs(self.position) - fee
                     self.balance += pnl + (abs(self.position) * self.entry_price) # Recover margin
                     self.position = 0
                
                # Open Long
                exec_price = current_price * (1 + self.slippage)
                available_cash = self.balance
                invest_amount = available_cash * amount_pct
                
                if invest_amount > 10: # Min trade size
                    fee = invest_amount * self.commission
                    real_investment = invest_amount - fee
                    
                    self.position = real_investment / exec_price
                    self.entry_price = exec_price
                    self.balance -= invest_amount # Deduct from cash
                
        elif action_type == 2: # SELL
             if self.position >= 0: # If long or flat
                # Close Long if exists
                if self.position > 0:
                    exec_price = current_price * (1 - self.slippage)
                    revenue = self.position * exec_price
                    fee = revenue * self.commission
                    
                    net_revenue = revenue - fee
                    pnl = net_revenue - (self.position * self.entry_price)
                    
                    self.balance += net_revenue
                    reward = pnl # Immediate reward for realizing profit
                    self.position = 0
                
                # Open Short (Optional, skipping shorting logic for simplicity unless requested)
                # Keep it simple: Sell = Close Position.
                pass
        
        # 3. Time Step
        self.current_step += 1
        
        if self.current_step >= len(self.df) - 1:
            done = True
            
        # 4. Calculate Net Worth & Reward
        net_worth = self.balance
        if self.position != 0:
            net_worth += (current_price - self.entry_price) * self.position
            
        self.equity_curve.append(net_worth)
        
        # Reward Engineering:
        # Reward = Change in Net Worth (basic)
        # Advanced: Sharpe Ratio contribution, Drawdown penalty
        step_reward = (self.equity_curve[-1] - self.equity_curve[-2]) / self.equity_curve[-2]
        
        return self._next_observation(), step_reward, done, False, {}

    def render(self, mode='human', close=False):
        # Render the environment to the screen
        print(f'Step: {self.current_step} | Balance: {self.balance} | PnL: {self.equity_curve[-1] - self.initial_balance}')

