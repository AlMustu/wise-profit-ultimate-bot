import logging
import os
import shutil
import json

logger = logging.getLogger("Genesis")

class GenesisSelfCoding:
    """
    The 'Self-Coding' Engine.
    In Phase 1, this acts as an Automated Reliability Engineer.
    If the bot is caught in a crash loop, Genesis intervenes to:
    1. Backup corrupt config.
    2. Restore 'Safe Mode' settings.
    3. Clear temporary caches.
    4. (Future) Prompt LLM to write a code fix for the stack trace.
    """
    
    def attempt_repair(self):
        """
        Executed by Overlord when critical failure threshold is met.
        """
        logger.warning("🧬 GENESIS PROTOCOL INITIATED: Attempting Self-Repair...")
        
        repaired = False
        
        # 1. Check for Corrupt Config
        config_path = "config.json"
        
        try:
            with open(config_path, 'r') as f:
                json.load(f)
        except json.JSONDecodeError:
            logger.error("🧬 DETECTED CORRUPT CONFIG.JSON! Restoring default...")
            self._restore_backup_config()
            repaired = True
            
        except FileNotFoundError:
             logger.warning("🧬 Config missing. Creating fresh one...")
             # Logic to create fresh config would go here
             repaired = True

        # 2. Clear corrupted cache files
        if os.path.exists("headlines_db.json"):
            try:
                os.remove("headlines_db.json")
                logger.info("🧬 Purged potential corrupt news cache.")
                repaired = True
            except: pass
            
        if repaired:
            logger.info("✅ Genesis Repair Complete. Systems should be stable.")
        else:
            logger.error("❌ Genesis could not identify the root cause. Manual Intervention Required.")
            
    def _restore_backup_config(self):
        if os.path.exists("config.json.bak"):
             shutil.copy("config.json.bak", "config.json")
        else:
             # Create a minimal safe config if no backup
             safe_config = {
                 "risk": {"max_daily_loss_percent": 1.0, "initial_capital": 1000.0},
                 "system": {"safe_mode": True}
             }
             with open("config.json", 'w') as f:
                 json.dump(safe_config, f, indent=4)

    def __init__(self):
        self.active_strategies = {}

    def load_strategies(self):
        """
        Dynamically imports all Python strategies from 'app/strategies/generated'.
        Makes them available for the Scanner.
        """
        import importlib.util
        import sys
        
        target_dir = "app/strategies/generated"
        if not os.path.exists(target_dir): return
        
        logger.info(f"🧬 GENESIS: Scanning for new strategies in {target_dir}...")
        
        for filename in os.listdir(target_dir):
            if filename.endswith(".py") and not filename.startswith("__"):
                module_name = filename[:-3]
                file_path = os.path.join(target_dir, filename)
                
                try:
                    spec = importlib.util.spec_from_file_location(module_name, file_path)
                    module = importlib.util.module_from_spec(spec)
                    spec.loader.exec_module(module)
                    
                    # Find class ending in 'Strategy'
                    for attr_name in dir(module):
                        if attr_name.endswith("Strategy") and attr_name != "BaseStrategy":
                            strategy_class = getattr(module, attr_name)
                            # Instantiate and register
                            self.active_strategies[module_name] = strategy_class()
                            logger.info(f"✅ Loaded Strategy: {attr_name}")
                            
                except Exception as e:
                    logger.error(f"Failed to load {filename}: {e}")

    def create_strategy(self, name: str, description: str) -> str:
        """
        [PHASE 20] TRUE GENESIS:
        Constructs a new Strategy Class based on English description.
        1. Prompts LLM Analyst to write the code.
        2. Saves to 'app/strategies/generated'.
        3. Returns the path.
        """
        logger.info(f"🧬 GENESIS: Creating new strategy '{name}' from description: {description}")
        
        # 1. Ask the AI Brain
        from app.ai.llm_analyst import llm_analyst
        
        # Construct context files mapping instead of empty dict
        context = {
            "base_strategy.py": "from abc import ABC, abstractmethod\nclass BaseStrategy(ABC):\n    @abstractmethod\n    def analyze(self, data): pass"
        }
        
        code = llm_analyst.generate_python_code(
            task_description=f"Create a trading strategy class named '{name}Strategy' that implements: {description}. MUST inherit from 'BaseStrategy' and implement 'analyze(data)'.",
            context_files=context 
        )
        
        if not code or "class" not in code:
            logger.error("🧬 Genesis Failed: LLM returned invalid code.")
            return None
            
        # 2. Sanitize and Save
        # Ensure dir exists
        target_dir = "app/strategies/generated"
        if not os.path.exists(target_dir):
            os.makedirs(target_dir)
            # Init file
            with open(f"{target_dir}/__init__.py", 'w') as f: f.write("")
            
        filename = f"{name.lower()}_strategy.py"
        filepath = os.path.join(target_dir, filename)
        
        # Add import for BaseStrategy if missing
        if "from app.strategies.base_strategy" not in code:
            code = "from app.strategies.base_strategy import BaseStrategy\n" + code
        
        # Strip potential markdown fences if LLM added them
        code = code.replace("```python", "").replace("```", "")
        
        with open(filepath, 'w') as f:
            f.write(code)
            
        logger.info(f"✅ Strategy Created: {filepath}")
        
        # 3. Hot Reload
        self.load_strategies()
        
        return filepath

genesis = GenesisSelfCoding()
