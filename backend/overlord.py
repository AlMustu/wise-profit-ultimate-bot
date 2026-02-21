import subprocess
import time
import sys
import logging
import os
from datetime import datetime

# Configure Logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [OVERLORD] %(message)s",
    handlers=[
        logging.FileHandler("overlord_audit.log"),
        logging.StreamHandler(sys.stdout)
    ]
)

logger = logging.getLogger("Overlord")

CHECK_INTERVAL = 5 # Seconds
MAX_RESTARTS_PER_HOUR = 10
BOT_SCRIPT = "main.py" 

class Overlord:
    def __init__(self):
        self.process = None
        self.restart_count = 0
        self.last_restart_time = time.time()
        self.active = True

    def start_bot(self):
        """Launches the Child Bot Process"""
        logger.info(f"Summoning Wise Profit Bot ({BOT_SCRIPT})...")
        # Ensure we are running from backend dir
        cmd = [sys.executable, "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
        
        # Windows specific: create new console group so Ctrl+C doesn't kill both immediately?
        # For now, standard subprocess
        self.process = subprocess.Popen(cmd)
        logger.info(f"[+] Bot Active (PID: {self.process.pid})")

    def monitor(self):
        """Main Watchdog Loop"""
        logger.info("[*] Overlord works is watching...")
        
        while self.active:
            try:
                # 1. Check if process is alive
                ret_code = self.process.poll()
                
                if ret_code is not None:
                    # Bot has died
                    logger.warning(f"[!] Bot Died! (Exit Code: {ret_code}). Prepare for Resurrection.")
                    self.handle_crash()
                else:
                    # Bot is alive
                    # Optional: Ping Health Endpoint to ensure it's not "Frozen"
                    # requests.get("http://localhost:8000/api/health")
                    pass

                time.sleep(CHECK_INTERVAL)
            except KeyboardInterrupt:
                logger.info("[x] Overlord stopped by Admin.")
                self.stop_bot()
                break
            except Exception as e:
                logger.error(f"Overlord Error: {e}")
                time.sleep(5)

    def handle_crash(self):
        """Restarts the bot with rate limiting"""
        current_time = time.time()
        
        # Reset counter if hour passed
        if current_time - self.last_restart_time > 3600:
            self.restart_count = 0
            
        self.restart_count += 1
        self.last_restart_time = current_time
        
        if self.restart_count > MAX_RESTARTS_PER_HOUR:
            logger.critical("[!!!] CRITICAL FAILURE: Bot crashing too frequently. Overlord giving up.")
            # Trigger "Genesis" Auto-Patcher here?
            try:
                from app.engine.genesis_self_coding import genesis
                logger.info("[^] Invoking Genesis Protocol to attempt self-repair...")
                genesis.attempt_repair()
                self.restart_count = 0 # Reset and try again after patch
            except ImportError:
                self.active = False
                return
            except Exception as e:
                logger.error(f"Genesis repair failed: {e}")

        logger.info(f"[R] Restarting... ({self.restart_count}/{MAX_RESTARTS_PER_HOUR})")
        time.sleep(2) # Cooldown
        self.start_bot()

    def stop_bot(self):
        if self.process:
            logger.info("Killing Bot Process...")
            self.process.terminate()
            self.active = False

if __name__ == "__main__":
    guard = Overlord()
    guard.start_bot()
    guard.monitor()
