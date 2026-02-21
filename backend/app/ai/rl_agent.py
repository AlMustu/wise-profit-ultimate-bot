import os
import numpy as np
import pandas as pd
import logging
import joblib

logger = logging.getLogger("RLAgent")

# Check if stable_baselines3 is available
try:
    from stable_baselines3 import PPO
    from stable_baselines3.common.vec_env import DummyVecEnv, VecNormalize
    SB3_AVAILABLE = True
except ImportError:
    SB3_AVAILABLE = False
    logger.warning("stable_baselines3 not installed. RL Agent will use fallback logic.")

# Model persistence paths
MODEL_DIR = os.path.join(os.path.dirname(__file__), '..', '..', 'models')
os.makedirs(MODEL_DIR, exist_ok=True)


class RLAgent:
    """
    Reinforcement Learning Agent using PPO with proper normalization handling.
    Supports both training and live inference with saved normalization stats.
    """
    
    def __init__(self, model_path="models/ppo_trader"):
        self.model_path = os.path.join(MODEL_DIR, os.path.basename(model_path))
        self.stats_path = self.model_path + "_vecnormalize.pkl"
        self.obs_stats_path = self.model_path + "_obs_stats.joblib"
        self.model = None
        self.env = None
        self.venv = None
        
        # Observation normalization stats for live inference
        self.obs_mean = None
        self.obs_var = None
        self.obs_clip = 10.0
        
        # Ensure models directory exists
        os.makedirs(os.path.dirname(self.model_path), exist_ok=True)
        
        # Try to load existing model
        self._load_inference_stats()

    def _load_inference_stats(self):
        """Load observation normalization stats for live inference."""
        if os.path.exists(self.obs_stats_path):
            try:
                stats = joblib.load(self.obs_stats_path)
                self.obs_mean = stats['mean']
                self.obs_var = stats['var']
                logger.info("Loaded observation normalization stats")
            except Exception as e:
                logger.warning(f"Could not load obs stats: {e}")

    def _save_inference_stats(self):
        """Save observation normalization stats for live inference."""
        if self.venv is not None and hasattr(self.venv, 'obs_rms'):
            try:
                stats = {
                    'mean': self.venv.obs_rms.mean.copy(),
                    'var': self.venv.obs_rms.var.copy()
                }
                joblib.dump(stats, self.obs_stats_path)
                logger.info("Saved observation normalization stats")
            except Exception as e:
                logger.warning(f"Could not save obs stats: {e}")

    def _normalize_observation(self, obs: np.ndarray) -> np.ndarray:
        """Normalize observation using saved stats for live inference."""
        if self.obs_mean is None or self.obs_var is None:
            logger.warning("No normalization stats available, using raw observation")
            return obs
        
        obs = np.array(obs, dtype=np.float32)
        normalized = (obs - self.obs_mean) / np.sqrt(self.obs_var + 1e-8)
        return np.clip(normalized, -self.obs_clip, self.obs_clip)

    def train(self, data: pd.DataFrame, time_steps: int = 10000):
        """
        Train the PPO agent on historical data.
        """
        if not SB3_AVAILABLE:
            logger.error("stable_baselines3 not installed. Cannot train.")
            return
            
        if data.empty:
            logger.warning("No data provided for training.")
            return

        # Import TradingEnv here to avoid circular imports
        from app.ai.trading_env import TradingEnv
        
        # Initialize Environment
        def make_env():
            return TradingEnv(data)
            
        self.env = DummyVecEnv([make_env])
        self.venv = VecNormalize(self.env, norm_obs=True, norm_reward=True, clip_obs=self.obs_clip)
        
        # Initialize PPO Model
        self.model = PPO(
            "MlpPolicy", 
            self.venv, 
            verbose=1,
            learning_rate=3e-4,
            n_steps=2048,
            batch_size=64,
            n_epochs=10,
            gamma=0.99,
            gae_lambda=0.95,
            clip_range=0.2,
            ent_coef=0.01
        )
        
        logger.info(f"Starting Training for {time_steps} steps...")
        self.model.learn(total_timesteps=time_steps)
        logger.info("Training Complete.")
        
        self.save()

    def predict(self, observation) -> list:
        """
        Predict the best action for the given observation.
        Returns: [action, position_size_modifier]
        Actions: 0 = HOLD, 1 = BUY, 2 = SELL
        """
        if not SB3_AVAILABLE:
            # Fallback: Use simple rule-based logic
            return self._fallback_predict(observation)
            
        if not self.model:
            self.load()
            
        if not self.model:
            return self._fallback_predict(observation)

        # Normalize the observation using saved stats
        obs_normalized = self._normalize_observation(observation)
        
        try:
            action, _states = self.model.predict(obs_normalized, deterministic=True)
            return action.tolist() if hasattr(action, 'tolist') else [action, 0]
        except Exception as e:
            logger.error(f"Prediction failed: {e}")
            return self._fallback_predict(observation)

    def _fallback_predict(self, observation) -> list:
        """
        Simple rule-based fallback when RL model is not available.
        Observation expected: [price, returns, volatility, rsi, trend]
        """
        try:
            if len(observation) >= 4:
                rsi = observation[3] if observation[3] != 0 else 50
                
                # Simple RSI-based logic
                if rsi < 30:
                    return [1, 0.5]  # BUY with moderate size
                elif rsi > 70:
                    return [2, 0.5]  # SELL with moderate size
                else:
                    return [0, 0]  # HOLD
        except Exception as e:
            logger.debug(f"Fallback predict error: {e}")
        
        return [0, 0]  # Default: HOLD

    def save(self):
        """Save model and normalization stats."""
        if self.model:
            self.model.save(self.model_path)
            if self.venv:
                self.venv.save(self.stats_path)
                self._save_inference_stats()
            logger.info(f"Model and Stats saved to {self.model_path}")

    def load(self):
        """Load model for inference."""
        if not SB3_AVAILABLE:
            logger.warning("stable_baselines3 not available, using fallback")
            return
            
        model_file = f"{self.model_path}.zip"
        if os.path.exists(model_file):
            try:
                self.model = PPO.load(self.model_path)
                self._load_inference_stats()
                logger.info(f"Loaded RL model from {self.model_path}")
            except Exception as e:
                logger.error(f"Failed to load RL model: {e}")
                self.model = None
        else:
            logger.info(f"No pre-trained model found at {model_file}")
            self.model = None

    def get_trading_action(self, market_data: dict) -> dict:
        """
        High-level interface for getting trading action from market data.
        
        Args:
            market_data: Dict with keys like 'price', 'returns', 'volatility', 'rsi', 'trend'
        
        Returns:
            Dict with 'action' (BUY/SELL/HOLD), 'confidence', 'size_modifier'
        """
        # Construct observation from market data
        observation = np.array([
            market_data.get('price', 0),
            market_data.get('returns', 0),
            market_data.get('volatility', 0),
            market_data.get('rsi', 50),
            market_data.get('trend', 0)
        ], dtype=np.float32)
        
        action_result = self.predict(observation)
        action_idx = action_result[0] if isinstance(action_result, list) else action_result
        
        action_map = {0: "HOLD", 1: "BUY", 2: "SELL"}
        
        return {
            "action": action_map.get(action_idx, "HOLD"),
            "confidence": 0.6 if self.model else 0.3,  # Lower confidence for fallback
            "size_modifier": action_result[1] if len(action_result) > 1 else 0.5,
            "source": "PPO_RL" if self.model else "FALLBACK_RULES"
        }


# Global instance
rl_agent = RLAgent()
            # without the original env structure.
            # Strategy: We will accept raw PPO usage for this iteration, 
            # or require 'data' to be passed to constructor for 'live' mode.
            
            # For now, we log success but acknowledge the limitation.
            logger.info("Model loaded successfully.")
        else:
            logger.warning("No pre-trained model found.")

rl_agent = RLAgent()
