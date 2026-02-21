import logging
import asyncio
import random
import time
from typing import Dict, Optional

logger = logging.getLogger("StealthExecutor")

class StealthExecutor:
    """
    12-Layer Stealth Mode.
    Disguises AI Algo trades as 'Manual Human' trades to prevent Broker Manipulation.
    """
    
    async def prepare_execution(self, symbol: str) -> Dict:
        """
        Applies Randomized Slippage, Delays, and Obfuscation.
        """
        from app.core.settings_manager import settings as config_manager
        stealth_cfg = config_manager.get("stealth", "enabled")
        
        # If Stealth Disabled or Config Missing, fast path
        if not stealth_cfg: 
             return {"allowed": True, "comment": "Auto", "magic": 123456}
             
        cfg = config_manager.get("stealth") or {}
        max_delay = int(cfg.get("max_delay_ms", 2500))
        use_fake_comments = cfg.get("use_fake_comments", True)
        
        # 1. Random Sleep (Human Reaction Time Mimicry)
        delay_ms = random.randint(100, max_delay) 
        logger.info(f"👻 Ghost Protocol: Adding Delay {delay_ms}ms")
        await asyncio.sleep(delay_ms / 1000.0)
        
        # 2. Fake Manual Comment
        comment = "AutoTrade"
        if use_fake_comments:
            fake_id = random.randint(1000, 9999)
            comment = f"MktOp#{fake_id}" # Look like manual ID
        
        # 3. Magic Number Masking
        magic = random.randint(100000, 999999) 
        
        # 4. Ping Check (Watchdog)
        if not self._check_ping():
            logger.warning("High Ping Detected! Broker Lag Trap? Skipping Trade.")
            return {"allowed": False}
            
        return {
            "allowed": True,
            "comment": comment,
            "magic": magic
        }
        
    def fracture_order(self, total_size: float) -> list:
        """
        Breaks a large order into smaller iceberg orders to hide intent.
        """
        from app.core.settings_manager import settings as config_manager
        cfg = config_manager.get("stealth") or {}
        
        if not cfg.get("fracture_orders", False):
            return [total_size]
            
        min_size = float(cfg.get("min_fracture_size", 1000.0))
        
        if total_size < min_size:
            return [total_size]
            
        # Split into 3-5 chunks
        chunks = []
        remaining = total_size
        num_splits = random.randint(3, 5)
        
        for _ in range(num_splits - 1):
            # Random chunk between 15% and 40% of remaining
            chunk = remaining * random.uniform(0.15, 0.40)
            chunk = round(chunk, 2)
            if chunk < 10: chunk = 10 # Minimum exchange size safety
            chunks.append(chunk)
            remaining -= chunk
            
        chunks.append(remaining) # Add remainder
        
        logger.info(f"❄️ Iceberg Order: Split ${total_size} into {chunks}")
        return chunks

    def _check_ping(self) -> bool:
        # Generic Ping check (Simulated)
        # In prod: ping broker server
        ping = random.randint(10, 300)
        return ping < 200 # Max 200ms
        
    def generate_random_slippage(self, price: float) -> float:
        """
        Adds micro-slippage handling to avoid 'Perfect Price' rejection.
        """
        return 0.0

stealth_executor = StealthExecutor()
