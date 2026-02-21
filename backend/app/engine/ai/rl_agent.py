import os
from stable_baselines3 import PPO
from app.engine.ai.trading_env import CryptoTradingEnv
from app.engine.ai.train_data_builder import TrainDataBuilder
from app.api.crypto import crypto_service
import pandas as pd
import asyncio

MODEL_PATH = "trained_ppo_model"

class RLAgent:
    """
    Manages the PPO Reinforcement Learning Agent.
    """
    
    def __init__(self):
        self.model = None
        self.builder = TrainDataBuilder()
        
    def load_model(self):
        if os.path.exists(MODEL_PATH + ".zip"):
            self.model = PPO.load(MODEL_PATH)
            return True
        return False
        
    async def train(self, symbol="BTC/USDT", episodes=10000):
        print(f"Fetching data for {symbol}...")
        # In real scenario, fetch huge history. Here mock or short history.
        df = await crypto_service.get_historical_data(symbol, "1h", limit=1000)
        
        if df.empty:
            print("No data for training.")
            return

        processed_df = self.builder.prepare_data(df)
        
        # Create Env
        env = CryptoTradingEnv(processed_df)
        
        # Init PPO
        print("Initializing PPO...")
        self.model = PPO("MlpPolicy", env, verbose=1)
        
        # Train
        print(f"Training for {episodes} timesteps...")
        self.model.learn(total_timesteps=episodes)
        
        # Save
        self.model.save(MODEL_PATH)
        print("Model Saved!")

    def predict(self, obs):
        if not self.model: return 0 # Hold
        action, _states = self.model.predict(obs)
        return action

rl_agent = RLAgent()
