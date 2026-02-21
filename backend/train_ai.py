import asyncio
import pandas as pd
import logging
import os
import sys

# Add backend directory to path so we can import app modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.engine.crypto_exchange import CryptoExchangeService
from app.ai.price_predictor import price_predictor
from app.ai.rl_agent import rl_agent

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("AI_Trainer")

async def fetch_training_data(symbol="BTC/USDT", limit=1000):
    """
    Fetches historical data for training.
    """
    logger.info(f"Fetching {limit} candles for {symbol}...")
    exchange = CryptoExchangeService() # Default: Binance, Public
    try:
        df = await exchange.get_ohlcv(symbol, timeframe="1h", limit=limit)
        await exchange.close()
        
        if df.empty:
            logger.error("Failed to fetch data or data is empty.")
            return None
        
        logger.info(f"Successfully fetched {len(df)} data points.")
        return df
    except Exception as e:
        logger.error(f"Error during data fetch: {e}")
        await exchange.close()
        return None

async def train_lstm(df: pd.DataFrame):
    """
    Trains the Deep Learning Price Predictor (LSTM).
    """
    logger.info(">>> Starting LSTM Price Predictor Training <<<")
    try:
        # Train for 50 epochs
        price_predictor.train(df, epochs=50)
        
        # Validate
        last_price = df['close'].iloc[-1]
        prediction = price_predictor.predict_next_price(df)
        logger.info(f"Training Complete. Current: {last_price} -> Predicted: {prediction}")
        
    except Exception as e:
        logger.error(f"LSTM Training Failed: {e}")

async def train_rl(df: pd.DataFrame):
    """
    Trains the Reinforcement Learning PPO Agent.
    """
    logger.info(">>> Starting RL PPO Agent Training <<<")
    try:
        # Train for 20,000 timesteps
        rl_agent.train(data=df, time_steps=20000)
        logger.info("RL Agent Trained and Saved to 'models/ppo_trader'.")
    except Exception as e:
        logger.error(f"RL Training Failed: {e}")

async def train_regime(df: pd.DataFrame):
    """
    Trains the Regime Classifier (Random Forest).
    """
    logger.info(">>> Starting Regime Classifier Training <<<")
    from app.ai.regime_classifier import regime_classifier
    try:
        regime_classifier.train(df)
        logger.info("Regime Classifier Trained.")
    except Exception as e:
        logger.error(f"Regime Training Failed: {e}")

async def main():
    logger.info("Initializing AI Training Session...")
    
    # 1. Get Data
    df = await fetch_training_data()
    
    if df is not None and not df.empty:
        # 2. Train LSTM
        await train_lstm(df)
        
        # 3. Train RL
        await train_rl(df)
        
        # 4. Train Regime Classifier
        await train_regime(df)
        
        logger.info("All AI Models Trained Successfully.")
    else:
        logger.error("Aborting Training due to missing data.")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(main())
