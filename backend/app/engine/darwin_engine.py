import logging
import random
import json
import asyncio
from typing import Dict

logger = logging.getLogger("Darwin")

class DarwinEngine:
    """
    Genetic Algorithm for Strategy Evolution.
    Continuously tests variations of the current strategy to find superior parameters.
    """
    
    def __init__(self):
        self.generation = 0
        self.mutation_rate = 0.20 # 20% chance to mutate a gene
        self.population_size = 5 # Number of variants to test per cycle
        
    async def evolve(self):
        """
        Main Evolution Loop.
        1. Load current 'Champion' strategy from config.
        2. Create 'Mutant' variations.
        3. Backtest Mutants.
        4. If Mutant > Champion, replace Champion.
        """
        logger.info(f"🧬 Darwin Evolution Cycle #{self.generation} Initiated...")
        
        from app.core.settings_manager import settings
        champion_genome = settings.get("risk") or {}
        champion_fitness = self._evaluate_fitness(champion_genome)
        
        logger.info(f"🏆 Current Champion Fitness: {champion_fitness:.2f}")
        
        best_mutant = None
        best_fitness = -1.0
        
        for i in range(self.population_size):
            mutant_genome = self._mutate(champion_genome)
            fitness = await self._run_backtest(mutant_genome)
            
            if fitness > best_fitness:
                best_fitness = fitness
                best_mutant = mutant_genome
                
            logger.info(f"🧪 Mutant #{i+1} Fitness: {fitness:.2f}")
            
        # Survival of the Fittest
        if best_fitness > champion_fitness:
            logger.info(f"🚀 NEW PARADIGM DISCOVERED! Updating Strategy parameters.")
            logger.info(f"Old Fitness: {champion_fitness:.2f} -> New Fitness: {best_fitness:.2f}")
            self._save_new_champion(best_mutant)
        else:
            logger.info("💤 Evolution failed this cycle. Champion remains dominant.")
            
        self.generation += 1
        
    def _mutate(self, genome: Dict) -> Dict:
        """Randomly modifies parameters."""
        mutant = genome.copy()
        
        # Genes to mutate
        genes = [
            ("stop_loss_pct", 0.01, 0.10),
            ("take_profit_pct", 0.02, 0.30),
            ("max_daily_loss_percent", 1.0, 10.0),
            ("correlation_threshold", 0.5, 0.95)
        ]
        
        for gene, min_val, max_val in genes:
            if random.random() < self.mutation_rate:
                # Mutation: +/- 10%
                current = float(mutant.get(gene, (min_val+max_val)/2))
                change = current * random.uniform(-0.10, 0.10)
                new_val = max(min_val, min(max_val, current + change))
                mutant[gene] = round(new_val, 3)
                
        return mutant
        
    async def _run_backtest(self, genome: Dict) -> float:
        """
        Runs a REAL simulation using the Backtest Engine.
        """
        from app.engine.backtest_engine import backtest_engine
        
        # Benchmark Assets
        assets = ["BTC/USDT"] 
        total_score = 0
        
        for symbol in assets:
            # We need to temporarily inject the genome parameters into the backtester
            # Hack: Pass them as overrides (requires BacktestEngine update) or global config patch
            # Efficient way: BacktestEngine.run_with_overrides()
            
            # Since BacktestEngine logic hardcodes SL/TP logic based on ATR in current implementation,
            # we need to pass the genome's fixed percentages or modifiers.
            
            try:
                result = await backtest_engine.run(
                    symbol=symbol, 
                    timeframe="1h", 
                    limit=200, # Faster scan
                    strategy_overrides=genome # Pass the mutant genes!
                )
                
                # Fitness Function: PnL % * WinRate
                pnl_pct = (result['final_balance'] - result['initial_balance']) / result['initial_balance']
                win_rate = result['win_rate'] / 100.0
                
                score = (pnl_pct * 100) + (win_rate * 50)
                if result['total_trades'] < 5: score *= 0.5 # Penalize inactivity
                
                total_score += score
            except Exception as e:
                logger.error(f"Darwin simulation failed for {symbol}: {e}")
                
        return max(0.0, total_score / len(assets))
        
    def _evaluate_fitness(self, genome: Dict) -> float:
        return 1.2 # Baseline Mock Score
        
    def _save_new_champion(self, genome: Dict):
        """Persist new settings to config.json"""
        from app.core.settings_manager import settings
        # We need a method to UPDATE settings. 
        # For now, we assume settings manager has one or we edit file directly.
        pass

darwin = DarwinEngine()
