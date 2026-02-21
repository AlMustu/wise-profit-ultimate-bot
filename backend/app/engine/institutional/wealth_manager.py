
import logging
import json
import os
from datetime import datetime, timedelta
from typing import Dict, Optional
from app.core.settings_manager import settings

logger = logging.getLogger("WealthManager")

class WealthManager:
    """
    Advanced Goal System tracking Daily, Weekly, Monthly, and Annual financial targets.
    Automatically adjusts Daily Aggression (Predator Mode) based on long-term velocity.
    """
    
    TIMEFRAMES = {
        "daily": 1,
        "weekly": 7,
        "monthly": 30,
        "quarterly": 90,
        "biannual": 182,
        "annual": 365
    }

    def __init__(self):
        self._state_file = self._get_state_file()
        self.goals = {}
        self.history = []  # Track pnl history
        self._load_state()

        # If empty state (first run), init items
        if not self.goals:
            self._init_default_goals()

    def _get_state_file(self):
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        data_dir = os.path.join(base_dir, "data")
        os.makedirs(data_dir, exist_ok=True)
        return os.path.join(data_dir, "wealth_state.json")

    def _init_default_goals(self):
        """Initialize empty goals if none exist."""
        now = datetime.now()
        # Default Annual Target placeholder (can be set by user)
        default_annual = 100000.0 
        
        self.goals = {
            "daily": self._create_goal_obj(default_annual / 250, now, 1), # ~250 trading days
            "weekly": self._create_goal_obj(default_annual / 52, now, 7),
            "monthly": self._create_goal_obj(default_annual / 12, now, 30),
            "quarterly": self._create_goal_obj(default_annual / 4, now, 90),
            "annual": self._create_goal_obj(default_annual, now, 365)
        }
        self._save_state()

    def _create_goal_obj(self, target: float, start_time: datetime, days: int) -> Dict:
        return {
            "target": round(target, 2),
            "current": 0.0,
            "start_date": start_time.isoformat(),
            "end_date": (start_time + timedelta(days=days)).isoformat(),
            "status": "ACTIVE" 
        }

    def set_annual_goal(self, amount: float):
        """
        Sets the Annual Goal and Recalculates all sub-goals based on standard ratios.
        User can override specific sub-goals later if desired.
        """
        logger.info(f"💰 Setting Annual Wealth Goal: ${amount:,.2f}")
        now = datetime.now()
        
        # Reset mechanics
        self.goals["annual"] = self._create_goal_obj(amount, now, 365)
        self.goals["biannual"] = self._create_goal_obj(amount / 2, now, 182)
        self.goals["quarterly"] = self._create_goal_obj(amount / 4, now, 90)
        self.goals["monthly"] = self._create_goal_obj(amount / 12, now, 30)
        self.goals["weekly"] = self._create_goal_obj(amount / 52, now, 7)
        self.goals["daily"] = self._create_goal_obj(amount / 250, now, 1) # Business days approx
        
        self._save_state()

    def update_pnl(self, pnl: float):
        """
        Apply finalized trade PnL to all active timeframes.
        """
        now = datetime.now()
        
        for tf, goal in self.goals.items():
            # Check for expiry/reset
            end_date = datetime.fromisoformat(goal["end_date"])
            
            if now > end_date:
                # Goal Period Ended. Archive result and Reset.
                self._archive_goal(tf, goal)
                # Reset logic (keep target, reset current, new dates)
                duration = self.TIMEFRAMES.get(tf, 1)
                goal["current"] = 0.0
                goal["start_date"] = now.isoformat()
                goal["end_date"] = (now + timedelta(days=duration)).isoformat()
            
            # Update PnL
            goal["current"] += pnl
            
        self._save_state()

    def _archive_goal(self, timeframe: str, goal_data: Dict):
        """Log past performance for analytics"""
        # (Simplified for now, just log)
        success = goal_data['current'] >= goal_data['target']
        logger.info(f"🏁 {timeframe.upper()} Goal Finished. Result: ${goal_data['current']:.2f} / ${goal_data['target']:.2f} ({'Hit' if success else 'Miss'})")

    def get_status(self) -> Dict:
        """Returns the full status of all goals for the Dashboard"""
        self._check_resets() # Lazy check for expiries
        return self.goals

    def _check_resets(self):
        """Run a lazy check on date expiries to auto-reset daily/weekly goals"""
        now = datetime.now()
        dirty = False
        for tf, goal in self.goals.items():
            end_date = datetime.fromisoformat(goal["end_date"])
            if now > end_date:
                logger.info(f"🔄 Auto-Resetting {tf} goal")
                duration = self.TIMEFRAMES.get(tf, 1)
                goal["current"] = 0.0
                goal["start_date"] = now.isoformat()
                goal["end_date"] = (now + timedelta(days=duration)).isoformat()
                dirty = True
        
        if dirty:
            self._save_state()

    def get_aggression_metrics(self) -> Dict:
        """
        Calculates Risk Multiplier based on 'Earn the Right to Risk' philosophy.
        
        Three Modes:
        1. RECOVERY (Defensive): PnL < 0. Reduce Size, Tighten Standards.
           - We must protect principal when wrong.
        2. GROWTH (Standard): PnL >= 0 (but under target). Standard Size & Rules.
           - Baseline for reliable accumulation.
        3. PREDATOR (Offensive): PnL > Daily Target. Increase Size.
           - We trade with 'House Money' to compound winners aggressively.
        """
        # Primary Driver: Daily PnL
        daily = self.goals.get("daily", {})
        daily_target = daily.get("target", 1000)
        daily_current = daily.get("current", 0) # This is the Cumulative PnL for the period
        
        # Secondary Driver: Velocity
        annual = self.goals.get("annual", {})
        annual_target = annual.get("target", 100000)
        annual_current = annual.get("current", 0)
        
        # Calculate Progress vs Time Elapsed for Annual
        start = datetime.fromisoformat(annual["start_date"])
        total_days = 365
        days_elapsed = (datetime.now() - start).days + 1
        expected_progress_pct = days_elapsed / total_days
        actual_progress_pct = annual_current / annual_target
        
        # Velocity Ratio: 1.0 = On Track. < 1.0 = Behind.
        if expected_progress_pct < 0.01: expected_progress_pct = 0.01
        velocity = actual_progress_pct / expected_progress_pct
        
        # --- NEW LOGIC: CAPITAL PRESERVATION FIRST ---
        
        mode = "GROWTH"
        risk_mult = 1.0
        threshold_mod = 0 # 0 means standard threshold (e.g., 75)
        
        # 1. RECOVERY MODE (Drawdown Protection)
        # Trigger: Daily Loss OR Deep Annual Drawdown
        if daily_current < 0:
            mode = "RECOVERY (DAILY DRAWDOWN)"
            risk_mult = 0.5 # HALVE the risk to stop the bleeding
            threshold_mod = 5 # Demand HIGHER quality (e.g., 80 instead of 75)
            
        elif velocity < 0.4: # Critically behind on annual (Deep hole)
            mode = "RECOVERY (LONG TERM)"
            risk_mult = 0.75 # Reduce risk slightly
            threshold_mod = 3 # Be more selective
            
        # 2. PREDATOR MODE (Compound Winners)
        # Trigger: Daily Target Met (House Money) AND Good Velocity
        elif daily_current >= daily_target:
            mode = "PREDATOR (HOUSE MONEY)"
            excess_ratio = daily_current / daily_target
            risk_mult = min(1.0 + (excess_ratio - 1.0), 2.0) 
            threshold_mod = -5 
            
        # 3. CATCH-UP MODE (New Requirement: Achieve Targets in any case)
        # Trigger: Behind Schedule (Velocity < 0.8) but NOT in Drawdown
        elif velocity < 0.8 and daily_current >= 0:
            mode = "CATCH-UP (AGGRESSIVE)"
            # Slightly increase risk to make up ground
            risk_mult = 1.25
            # Lower threshold significantly to Find Opportunities (Scan Broadly)
            threshold_mod = -10
            
        # 4. GROWTH MODE (Standard)
        else:
             mode = "GROWTH (STANDARD)"
             risk_mult = 1.0
             threshold_mod = 0
             
        # Velocity Adjustment (Minor tweaks)
        # If we are super ahead on annual, we can afford to be slightly more patient (Preservation)
        if velocity > 1.5 and "RECOVERY" not in mode:
             risk_mult *= 0.9 # Protect the bag
             mode += " (SECURE)"
            
        return {
            "mode": mode,
            "risk_mult": float(round(risk_mult, 2)),
            "velocity": float(round(velocity, 2)),
            "gap": float(daily_target - daily_current), 
            "threshold_mod": int(threshold_mod)
        }

    def _save_state(self):
        try:
            with open(self._state_file, 'w') as f:
                json.dump(self.goals, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to save wealth state: {e}")

    def _load_state(self):
        if os.path.exists(self._state_file):
            try:
                with open(self._state_file, 'r') as f:
                    self.goals = json.load(f)
            except Exception as e:
                logger.error(f"Failed to load wealth state: {e}")

    def sync_from_db(self, db_session):
        """
        Reconcile 'current' progress from the Trade database.
        This fixes drift if the server was restarted or events were missed.
        """
        from app.models.models import Trade
        from sqlalchemy import func
        
        self._check_resets()
        dirty = False
        
        for tf, goal in self.goals.items():
            start_date = datetime.fromisoformat(goal["start_date"])
            end_date = datetime.fromisoformat(goal["end_date"])
            
            # Query sum of PnL for closed trades in this window
            pnl_sum = db_session.query(func.sum(Trade.pnl)).filter(
                Trade.status == "CLOSED",
                Trade.exit_time >= start_date,
                Trade.exit_time <= end_date
            ).scalar()
            
            new_val = float(pnl_sum or 0.0)
            
            if abs(goal["current"] - new_val) > 0.01:
                logger.info(f"🔄 Reconciled {tf} PnL: Was ${goal['current']:.2f}, Now ${new_val:.2f}")
                goal["current"] = new_val
                dirty = True
                
        if dirty:
            self._save_state()

# Global Instance
wealth_manager = WealthManager()
