import json
import os
import logging
from typing import Dict, Any, Union
from cryptography.fernet import Fernet

logger = logging.getLogger("SettingsManager")

CONFIG_FILE = "config.json"
KEY_FILE = "secret.key"

DEFAULT_CONFIG = {
    "strategy": {
        "styles": {
            "SMC": True,
            "HARMONICS": True,
            "ASTRO": False,
            "SENTIMENT": True,
            "VOL_PROFILE": True,
            "LINREG": False,
            "MTF_FILTER": True,
            "KILL_ZONES": True,
            "PATTERNS": True,
            "SNR": True,
            "DIVERGENCE": True
        },
        "weights": {
            "WEIGHT_EMA": 3.0,
            "WEIGHT_RSI_LEVEL": 1.0,
            "WEIGHT_SMC_OB": 2.0,
            "WEIGHT_SMC_FVG": 2.0,
            "WEIGHT_SMC_BOS": 1.5,
            "WEIGHT_VOL_POC": 1.5,
            "WEIGHT_LINREG": 1.0,
            "WEIGHT_ASTRO": 0.3,
            "WEIGHT_HARMONIC": 1.0,
            "WEIGHT_HIDDEN_DIV": 2.5,
            "WEIGHT_PATTERN_CDL": 1.0,
            "WEIGHT_PATTERN_CHART": 2.0,
            "WEIGHT_SNR": 2.0,
            "WEIGHT_LIQUIDITY_SWEEP": 3.0,
            "WEIGHT_SENTIMENT": 2.5
        },
        "timeframe": "15m",
        "confluence_threshold": 75,
        "min_price": 0.0,
        "max_price": 100000.0,
        "assets": [
            "BTC/USDT", "ETH/USDT", "SOL/USDT", "DOGE/USDT", "PEPE/USDT", "ADA/USDT", 
            "1INCH/USDT", "AAVE/USDT", "ALGO/USDT", "ATOM/USDT", "AVAX/USDT", 
            "BNB/USDT", "LINK/USDT", "XRP/USDT", "LUNC/USDT", "GMT/USDT",
            "EURUSD", "GBPUSD", "USDJPY", "XAUUSD",
            "AAPL", "TSLA", "NVDA", "SPY"
        ]
    },
    "risk": {
        "min_position_size": 100.0,
        "risk_per_trade": 10.0,
        "max_daily_loss": 200.0,
        "take_profit_pct": 0.03,
        "stop_loss_pct": 0.015,
        "trailing_stop": True,
        "max_drawdown": 15.0,
        "max_consecutive_losses": 5,
        "cooldown_minutes": 60,
        "auto_resume": False,
        "max_open_positions": 10,
        "max_per_asset": 20.0,
        "max_per_sector": 40.0,
        "max_correlated_positions": 3,
        "correlation_threshold": 0.85,
        "sizing_method": "fixed_dollar",
        "max_position_size": 1000.0,
        "max_position_percent": 10.0,
        "max_daily_loss_percent": 5.0,
        "initial_capital": 10000.0,
        "max_asset_allocation_pct": 0.20,
        "max_sector_allocation_pct": 0.40,
        "restricted_assets": ["LUNA", "FTT"]
    },
    "exchanges": {
        "binance": {
            "api_key": "", 
            "secret": "", 
            "enabled": True
        },
        "kucoin": {"api_key": "", "secret": "", "passphrase": "", "enabled": False},
        "mt5": {"login": "", "server": "", "password": "", "enabled": False},
        "alpaca": {"api_key": "", "secret": "", "paper": True, "enabled": False},
        "finnhub": {"api_key": "", "enabled": True}
    },
    "stealth": {
        "enabled": True,
        "max_delay_ms": 2500,
        "fracture_orders": True,
        "min_fracture_size": 1000.0,
        "use_fake_comments": True
    },
    "system": {
        "telegram_notifications": True,
        "dark_mode": True,
        "trading_mode": "demo"
    },
    "scanner": {
        "enabled": True,
        "top_coins_limit": 100,
        "min_market_cap": 10000000,
        "min_volume_24h": 1000000,
        "scan_interval_minutes": 5,
        "use_multi_source": True,
        "fallback_on_error": True,
        "include_forex": True,
        "include_stocks": True,
        "include_crypto": True
    },
    "data_sources": {
        "market_data_apis": ["coingecko", "coincap", "coinpaprika"],
        "exchange_priority": ["binance", "kucoin", "bybit", "okx", "gate", "mexc", "kraken", "bitget", "huobi", "coinbase"],
        "news_apis": ["cryptopanic", "newsapi", "finnhub"],
        "cache_ttl_minutes": 15,
        "retry_attempts": 3,
        "retry_delay_seconds": 2
    }
}


class SettingsManager:
    """
    Manages persistent configuration for the bot with Encryption at Rest.
    """
    
    def __init__(self):
        # Anchor config to the backend directory, not CWD
        self.backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        self.config_path = os.path.join(self.backend_dir, CONFIG_FILE)
        self.key_path = os.path.join(self.backend_dir, KEY_FILE)
        
        self.cipher = self._load_cipher()
        self.config = self.load_config()

    def _load_cipher(self):
        """Loads or creates the encryption key."""
        if not os.path.exists(self.key_path):
            key = Fernet.generate_key()
            with open(self.key_path, "wb") as key_file:
                key_file.write(key)
            logger.info("Generated new encryption key.")
        else:
            with open(self.key_path, "rb") as key_file:
                key = key_file.read()
        return Fernet(key)

    def _encrypt(self, value: str) -> str:
        if not value: return ""
        if value.startswith("ENC:"): return value # Already encrypted
        return "ENC:" + self.cipher.encrypt(value.encode()).decode()

    def _decrypt(self, value: str) -> str:
        if not value or not isinstance(value, str): return value
        if not value.startswith("ENC:"): return value # Not encrypted
        try:
            return self.cipher.decrypt(value[4:].encode()).decode()
        except Exception as e:
            logger.error(f"Decryption failed: {e}")
            return ""

    def _process_recursive(self, data: Any, func) -> Any:
        """Recursively encrypts/decrypts specific keys."""
        if isinstance(data, dict):
            new_dict = {}
            for k, v in data.items():
                if k in ["api_key", "secret", "password", "login", "admin_password_hash", "twilio_token", "smtp_password", "vapid_private_key"] and isinstance(v, str):
                    new_dict[k] = func(v)
                else:
                    new_dict[k] = self._process_recursive(v, func)
            return new_dict
        elif isinstance(data, list):
            return [self._process_recursive(item, func) for item in data]
        else:
            return data

    def load_config(self) -> Dict[str, Any]:
        """Loads config from file or returns defaults."""
        if not os.path.exists(self.config_path):
            logger.info("Config file not found, creating default.")
            self.save_config(DEFAULT_CONFIG) # Will encrypt on save
            return DEFAULT_CONFIG
            
        try:
            with open(self.config_path, 'r') as f:
                raw_config = json.load(f)
            
            # Decrypt in memory so app sees plain text
            return self._process_recursive(raw_config, self._decrypt)
            
        except Exception as e:
            logger.error(f"Error loading config: {e}. Using defaults.")
            return DEFAULT_CONFIG

    def save_config(self, new_config: Dict[str, Any]):
        """Saves config to file (Encrypted)."""
        try:
            # Encrypt sensitive fields before writing
            encrypted_config = self._process_recursive(new_config, self._encrypt)
            
            with open(self.config_path, 'w') as f:
                json.dump(encrypted_config, f, indent=4)
            
            # Update local memory with plain text (so we don't have double encryption if we re-save)
            # Actually, `new_config` passed in is usually plain text.
            # So `self.config` should be set to `new_config`.
            self.config = new_config
            logger.info("Configuration saved successfully (Encrypted).")
        except Exception as e:
            logger.error(f"Error saving config: {e}")

    def get(self, section: str, key: str = None):
        """Variable access helper. Reloads from disk to ensure freshness."""
        # Optimization: Don't reload on every get if we are the only writer, 
        # but for safety in multi-process (Overlord vs Backend), we should reload or handle signal.
        # For now, we trust load_config's decryption.
        self.config = self.load_config() 
        if key:
            return self.config.get(section, {}).get(key)
        return self.config.get(section, {})

    def update(self, section: str, key: str, value: Any):
        """Updates a specific setting."""
        # Ensure we have latest
        self.config = self.load_config()
        
        if section not in self.config:
            self.config[section] = {}
        self.config[section][key] = value
        
        self.save_config(self.config)

settings = SettingsManager()
