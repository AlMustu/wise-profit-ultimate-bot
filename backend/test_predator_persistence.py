
import os
import sys

# Add backend to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), 'app', '..')))

# Mock settings
from app.core import settings_manager
settings_manager.settings = type('Settings', (), {'get': lambda self, x, y: {}})()

from app.engine.institutional.predator_goal_manager import PredatorGoalManager

def test_persistence():
    print("Test 1: Setting Target...")
    pm1 = PredatorGoalManager()
    pm1.set_target(5000.0)
    print(f"PM1 Target: {pm1.daily_target}")
    
    # Check if file exists
    filepath = pm1._get_state_file()
    if os.path.exists(filepath):
        print(f"[OK] File created at {filepath}")
    else:
        print("[FAIL] File NOT created")
        return

    print("\nTest 2: Simulating Restart...")
    pm2 = PredatorGoalManager()
    print(f"PM2 Target (loaded): {pm2.daily_target}")
    
    if pm2.daily_target == 5000.0:
        print("[SUCCESS] Persistence verified!")
    else:
        print(f"[FAIL] Exepcted 5000.0, got {pm2.daily_target}")

if __name__ == "__main__":
    test_persistence()
