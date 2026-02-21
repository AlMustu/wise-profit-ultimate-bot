import logging
import random
from typing import Dict, List

logger = logging.getLogger("TheHive")

class SubBot:
    """A specialized trading bot instance."""
    def __init__(self, name: str, strategy_type: str):
        self.name = name
        self.strategy_type = strategy_type
        self.allocation = 0.0
        self.pnl = 0.0

    def execute_logic(self):
        """Simulate strategy execution."""
        # Random outcome based on "Strategy Personality"
        performance = random.uniform(-0.01, 0.02) # -1% to +2%
        if self.strategy_type == "SCALPER":
            performance = random.uniform(-0.02, 0.03) # High Vol
        elif self.strategy_type == "HODL":
            performance = random.uniform(-0.005, 0.01) # Stable
            
        self.pnl += self.allocation * performance
        return performance

class HiveMind:
    """
    The Hive: Multi-Strategy Swarm Intelligence.
    Manages capital allocation across multiple sub-bots.
    """
    
    def __init__(self, total_capital: float = 10000.0):
        self.total_capital = total_capital
        self.bots = [
            SubBot("Alpha-1", "SCALPER"),
            SubBot("Beta-2", "SWING"),
            SubBot("Gamma-3", "HODL"),
            SubBot("Delta-4", "ARBITRAGE"),
            SubBot("Omega-5", "SNIPER")
        ]
        self.rebalance()

    def rebalance(self):
        """Allocate mostly to winners."""
        # Simple Equal Weight to start
        base = self.total_capital / len(self.bots)
        for bot in self.bots:
            bot.allocation = base
        
        logger.info(f"Hive Rebalanced: ${base:.2f} per drone.")

    def run_cycle(self):
        """Run one trading cycle for all bots."""
        logger.info("🐝 Hive Cycle Started...")
        results = {}
        for bot in self.bots:
            perf = bot.execute_logic()
            results[bot.name] = perf
        
        # Identify Winner
        winner = max(self.bots, key=lambda b: b.pnl)
        logger.info(f"🏆 Top Drone: {winner.name} (PnL: ${winner.pnl:.2f})")
        
        # Dynamic Re-allocation (Reward the winner)
        winner.allocation += 100 # Mock transfer
        logger.info(f"Allocating +$100 capital to {winner.name}")

hive = HiveMind()
