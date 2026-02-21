import numpy as np
import random
import logging
from typing import Tuple, Dict, Any

logger = logging.getLogger("TheGym")

class TradingGymEnv:
    """
    'The Gym': A simulated Market Environment for RL Training.
    Mimics OpenAI Gym interface: step(action) -> obs, reward, done, info
    """
    
    def __init__(self):
        self.action_space_size = 3 # Buy, Sell, Hold
        self.observation_space_size = 10 # OHLCV + 5 indicators
        self.balance = 10000.0
        self.position = 0.0 # 0 = Flat, 1 = Long, -1 = Short (Simplified)
        self.entry_price = 0.0
        self.current_step = 0
        self.max_steps = 1000

    def reset(self) -> np.ndarray:
        """Reset environment to initial state."""
        self.balance = 10000.0
        self.position = 0.0
        self.entry_price = 0.0
        self.current_step = 0
        return self._get_observation()

    def step(self, action: int) -> Tuple[np.ndarray, float, bool, Dict]:
        """
        Execute one action.
        0: Hold
        1: Buy (Long)
        2: Sell (Short/Close)
        """
        self.current_step += 1
        current_price = self._get_mock_price()
        reward = 0.0
        
        # Logic
        if action == 1: # BUY
            if self.position == 0:
                self.position = 1
                self.entry_price = current_price
            elif self.position == -1: # Close Short
                reward = (self.entry_price - current_price)
                self.position = 0
                
        elif action == 2: # SELL
            if self.position == 0:
                self.position = -1
                self.entry_price = current_price
            elif self.position == 1: # Close Long
                reward = (current_price - self.entry_price)
                self.position = 0
                
        # Calculate Reward (PnL)
        # Apply scaling
        reward = reward * 10 
        
        self.balance += reward
        done = self.current_step >= self.max_steps or self.balance < 5000
        
        return self._get_observation(), reward, done, {"balance": self.balance}

    def _get_observation(self) -> np.ndarray:
        """Mock observation vector."""
        # In real usage, this returns normalized OHLCV + Indicators
        return np.random.random(self.observation_space_size)

    def _get_mock_price(self) -> float:
        """Random walk price."""
        base = 50000
        return base + (base * random.uniform(-0.05, 0.05))

# Factory
def make_env():
    return TradingGymEnv()
