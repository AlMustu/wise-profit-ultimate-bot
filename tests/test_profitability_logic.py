
import sys
import os
import unittest
from datetime import datetime, timedelta

# Add backend to path
sys.path.append(os.path.join(os.getcwd(), 'backend'))

from app.engine.institutional.wealth_manager import WealthManager

class TestWealthManagerLogic(unittest.TestCase):
    def setUp(self):
        self.wm = WealthManager()
        # Mock default goals to predictable values
        now = datetime.now()
        
        # Set Annual to start 100 days ago to test velocity properly
        start_date = now - timedelta(days=100)
        
        self.wm.goals = {
            "daily": {"target": 1000.0, "current": 0.0, "start_date": now.isoformat(), "end_date": now.isoformat()},
            "annual": {
                "target": 365000.0, 
                "current": 100000.0, # 100k in 100 days = 1k/day = On Track (Velocity ~1.0)
                "start_date": start_date.isoformat(), 
                "end_date": (start_date + timedelta(days=365)).isoformat()
            }
        }

    def test_growth_mode_standard(self):
        """Test Standard Growth Mode (PnL >= 0 but < Target)"""
        self.wm.goals["daily"]["current"] = 500.0 # Profit, but not target
        metrics = self.wm.get_aggression_metrics()
        
        print(f"\n[TEST] Growth Mode: {metrics}")
        self.assertIn("GROWTH", metrics["mode"])
        self.assertEqual(metrics["risk_mult"], 1.0)
        self.assertEqual(metrics["threshold_mod"], 0)

    def test_recovery_mode_drawdown(self):
        """Test Recovery Mode (PnL < 0)"""
        self.wm.goals["daily"]["current"] = -200.0 # Loss
        metrics = self.wm.get_aggression_metrics()
        
        print(f"\n[TEST] Recovery Mode (Drawdown): {metrics}")
        self.assertIn("RECOVERY", metrics["mode"])
        self.assertEqual(metrics["risk_mult"], 0.5) # Should halve risk
        self.assertEqual(metrics["threshold_mod"], 5) # Should tighten standards

    def test_predator_mode_house_money(self):
        """Test Predator Mode (PnL > Target)"""
        self.wm.goals["daily"]["current"] = 1500.0 # 1.5x Target
        metrics = self.wm.get_aggression_metrics()
        
        print(f"\n[TEST] Predator Mode: {metrics}")
        self.assertIn("PREDATOR", metrics["mode"])
        # Expected Mult: 1.0 + (1.5 - 1.0) = 1.5
        self.assertEqual(metrics["risk_mult"], 1.5)
        self.assertEqual(metrics["threshold_mod"], -5)

    def test_predator_mode_cap(self):
        """Test Predator Mode Risk Cap (Avg 2.5x Target)"""
        self.wm.goals["daily"]["current"] = 5000.0 # 5x Target
        metrics = self.wm.get_aggression_metrics()
        
        print(f"\n[TEST] Predator Mode (Cap): {metrics}")
        self.assertIn("PREDATOR", metrics["mode"])
        self.assertEqual(metrics["risk_mult"], 2.0) # Should be capped at 2.0
        
    def test_long_term_recovery(self):
        """Test Long Term Recovery (Velocity < 0.4)"""
        self.wm.goals["daily"]["current"] = 0.0 
        # Set Annual to be way behind
        # Target 365k, 180 days elapsed (50% time), Current 10k (~3% progress)
        # Velocity = 0.03 / 0.5 = 0.06 < 0.4
        
        start_date = datetime.now() - timedelta(days=180)
        self.wm.goals["annual"]["start_date"] = start_date.isoformat()
        self.wm.goals["annual"]["current"] = 10000.0 
        
        metrics = self.wm.get_aggression_metrics()
        print(f"\n[TEST] Long Term Recovery: {metrics}")
        
        self.assertIn("RECOVERY", metrics["mode"])
        self.assertEqual(metrics["risk_mult"], 0.75)
        self.assertEqual(metrics["threshold_mod"], 3)

if __name__ == '__main__':
    unittest.main()
