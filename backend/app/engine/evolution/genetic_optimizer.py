import random
import logging
import copy
import asyncio
from typing import Dict, List, Tuple
from app.core.settings_manager import settings

logger = logging.getLogger("GeneticEvolution")

class GeneticOptimizer:
    """
    Simulates Natural Selection to evolve strategy weights.
    "Survival of the Fittest" Strategy Optimization.
    """
    
    def __init__(self, population_size: int = 50, mutation_rate: float = 0.1):
        self.population_size = population_size
        self.mutation_rate = mutation_rate
        self.base_genome = settings.get("strategy", "weights")
        if not self.base_genome:
            # Fallback default genome
            self.base_genome = {
                'WEIGHT_EMA': 1.5, 'WEIGHT_RSI_LEVEL': 1.0, 
                'WEIGHT_SMC_OB': 2.0, 'WEIGHT_SMC_FVG': 1.0,
                'WEIGHT_VOL_POC': 1.0, 'WEIGHT_LINREG': 0.5, 
                'WEIGHT_ASTRO': 0.5, 'WEIGHT_HARMONIC': 1.0
            }

    def create_population(self) -> List[Dict]:
        """
        Spawns 'population_size' variations of the base genome.
        """
        population = []
        # Keep the original as one candidate (Elitism)
        population.append(self.base_genome.copy())
        
        for _ in range(self.population_size - 1):
            mutant = self.mutate(self.base_genome.copy())
            population.append(mutant)
            
        return population

    def mutate(self, genome: Dict) -> Dict:
        """
        Randomly alters genes (weights) by +/- 20%.
        """
        for gene, value in genome.items():
            if random.random() < self.mutation_rate:
                # Mutation Factor: 0.8 to 1.2
                mutation_factor = random.uniform(0.8, 1.2)
                genome[gene] = round(value * mutation_factor, 2)
        return genome

    def crossover(self, parent_a: Dict, parent_b: Dict) -> Dict:
        """
        Combines two parents to create a child (Mixing genes).
        """
        child = {}
        for gene in parent_a.keys():
            # 50/50 chance from either parent
            if random.random() > 0.5:
                child[gene] = parent_a[gene]
            else:
                child[gene] = parent_b.get(gene, parent_a[gene])
        return child

    async def evaluate_fitness(self, genome: Dict) -> float:
        """
        Runs a simulation (Backtest) using this genome.
        Returns: Sharpe Ratio (Fitness Score).
        """
        # In a real system, this calls the Backtest Engine on last 30 days data.
        # Here we simulate fitness for demonstration.
        
        # Mock Fitness: Random score but slightly biased by 'good' known weights
        # e.g. High SMC weight => Better score
        score = 1.0
        if genome.get('WEIGHT_SMC_OB', 0) > 1.5: score += 0.5
        if genome.get('WEIGHT_RSI', 0) > 3.0: score -= 0.5 # Overfit penalty
        
        # Add random noise (Market volatility)
        noise = random.uniform(-0.5, 0.5)
        
        return max(0.0, score + noise)

    async def run_evolution(self, generations: int = 5):
        """
        Main Loop: Evolution process.
        """
        logger.info(f"🧬 Starting Evolution: {generations} gens, {self.population_size} candidates.")
        population = self.create_population()
        
        for gen in range(generations):
            # 1. Evaluate Fitness
            scores = []
            for genome in population:
                fitness = await self.evaluate_fitness(genome)
                scores.append((fitness, genome))
            
            # Sort by Fitness (Desc)
            scores.sort(key=lambda x: x[0], reverse=True)
            
            best_score, best_genome = scores[0]
            logger.info(f"Generation {gen+1} Best Fitness: {best_score:.2f}")
            
            # 2. Selection (Top 20%)
            survivors = scores[:int(self.population_size * 0.2)]
            parent_pool = [s[1] for s in survivors]
            
            # 3. Reproduction (Fill rest of pop)
            next_gen = []
            # Elitism: Keep Top 2
            next_gen.extend([scores[0][1], scores[1][1]])
            
            while len(next_gen) < self.population_size:
                p1 = random.choice(parent_pool)
                p2 = random.choice(parent_pool)
                child = self.crossover(p1, p2)
                child = self.mutate(child) # Chance of mutation
                next_gen.append(child)
                
            population = next_gen
            
        # Evolution Complete
        logger.info("🏆 Evolution Complete. Applying fittest genes.")
        # Apply best weights to settings
        # settings.update("strategy", "weights", best_genome) # Apply Logic
        return best_genome

genetic_optimizer = GeneticOptimizer()
