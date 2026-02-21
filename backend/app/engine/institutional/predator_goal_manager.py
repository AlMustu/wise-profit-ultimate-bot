
import logging
from datetime import datetime, timedelta
from app.core.settings_manager import settings

logger = logging.getLogger("PredatorGoalManager")

class PredatorGoalManager:
    """
    "At Any Cost" Logic Engine.
    Scales Aggression (Risk & Trade Frequency) based on Goal Achievement gap.
    """
    
    def __init__(self):
        self.daily_target = 0.0
        self.current_pnl = 0.0
        self.start_time = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        
        
        # Load state on startup
        self._load_state()
        
    def set_target(self, target_amount: float):
        self.daily_target = target_amount
        logger.info(f"🎯 New Daily Target Set: ${self.daily_target}")
        self._save_state()
        
    def update_pnl(self, realized_pnl: float):
        self.current_pnl = realized_pnl
        # We might not want to save on every tick, but for now it's safer
        # to ensure dashboard syncs correctly on reload
        self._save_state()

    def _get_state_file(self):
        import os
        # Ensure data directory exists
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        data_dir = os.path.join(base_dir, "data")
        os.makedirs(data_dir, exist_ok=True)
        return os.path.join(data_dir, "predator_state.json")

    def _save_state(self):
        import json
        try:
            state = {
                "daily_target": self.daily_target,
                "current_pnl": self.current_pnl,
                "date": self.start_time.isoformat()
            }
            with open(self._get_state_file(), 'w') as f:
                json.dump(state, f)
        except Exception as e:
            logger.error(f"Failed to save state: {e}")

    def _load_state(self):
        import json
        import os
        try:
            filepath = self._get_state_file()
            if os.path.exists(filepath):
                with open(filepath, 'r') as f:
                    state = json.load(f)
                    
                # Check date to handle daily reset
                saved_date = datetime.fromisoformat(state.get("date"))
                if saved_date.date() == datetime.now().date():
                    self.daily_target = state.get("daily_target", 0.0)
                    self.current_pnl = state.get("current_pnl", 0.0)
                    logger.info(f"Loaded Predator State: Target=${self.daily_target}")
                else:
                    logger.info("New Day Detected. Resetting Predator State.")
                    # It's a new day, so we start fresh (0,0) which is default
        except Exception as e:
            logger.error(f"Failed to load state: {e}")

    def get_aggression_metrics(self):
        """
        Returns multipliers for Position Size and Thresholds.
        """
        if self.daily_target <= 0:
            return {"risk_mult": 1.0, "threshold_mod": 0, "mode": "STANDARD", "gap": 0.0}
            
        params = settings.get("risk", "predator_mode") or {}
        max_mult = params.get("max_risk_multiplier", 2.0)
        
        # Calculate Gap
        gap = self.daily_target - self.current_pnl
        if gap <= 0:
            return {"risk_mult": 1.0, "threshold_mod": 10, "mode": "SATISFIED", "gap": 0.0} # Chill Mode (raise threshold)
            
        progress_pct = self.current_pnl / self.daily_target
        time_now = datetime.now()
        day_end = self.start_time + timedelta(hours=24)
        time_left_hours = (day_end - time_now).total_seconds() / 3600
        
        # Urgency Factor: If < 4 hours left, panic
        urgency = 1.0
        if time_left_hours < 4: urgency = 1.5
        if time_left_hours < 1: urgency = 2.0
        
        # Base Multiplier based on Gap
        # If we are 0% done, mult is higher.
        gap_factor = (1.0 - progress_pct) 
        
        risk_mult = 1.0 + (gap_factor * urgency)
        risk_mult = min(risk_mult, max_mult) # Cap at Max Risk
        
        # Threshold Modifier (Lower threshold to take more trades)
        # e.g. 75 -> 65
        threshold_mod = 0
        if risk_mult > 1.2: threshold_mod = -5
        if risk_mult > 1.5: threshold_mod = -10
        if risk_mult > 1.8: threshold_mod = -15
        
        mode = "PREDATOR" if risk_mult > 1.1 else "STANDARD"
        
        return {
            "risk_mult": risk_mult,
            "threshold_mod": threshold_mod,
            "mode": mode,
            "gap": gap
        }

predator_manager = PredatorGoalManager()
