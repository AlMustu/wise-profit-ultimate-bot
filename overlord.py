import subprocess
import time
import sys
import os
import logging
import urllib.request
import requests
from datetime import datetime

# Force UTF-8 for Windows Console to support emojis
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

# Configure Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - [%(name)s] - %(message)s',
    handlers=[
        logging.FileHandler("overlord.log", encoding='utf-8'),
        logging.StreamHandler(sys.stdout)
    ]
)

logger = logging.INFO

class Overlord:
    """
    Project Citadel Supervisor.
    Monitors the Trading Bot process and restarts it if it crashes.
    """
    def __init__(self, target_script: str):
        self.target_script = target_script
        self.process = None
        self.max_restarts = 100
        self.restart_count = 0
        self.consecutive_crashes = 0
        self.last_crash_time = 0

    def start_process(self):
        logging.info(f"SUMMONING TRADING BOT...")
        try:
            # Determine paths
            root_dir = os.getcwd()
            backend_dir = os.path.join(root_dir, "backend")
            python_exe = os.path.join(root_dir, "venv", "Scripts", "python.exe")
            
            # Fallback if venv not found (e.g. Docker or global python)
            if not os.path.exists(python_exe):
                python_exe = "python"
                
            cmd = f'"{python_exe}" -m uvicorn main:app --host 0.0.0.0 --port 8000'
            
            self.process = subprocess.Popen(
                cmd, 
                shell=True,
                cwd=backend_dir
            )
            logging.info(f"Bot Process Spawned (PID: {self.process.pid})")
        except Exception as e:
            logging.error(f"Failed to summon bot: {e}")

    def wait_for_health(self, max_retries=10, delay=2):
        """Wait for health endpoint to become available with retries."""
        for i in range(max_retries):
            if self.check_health():
                logging.info(f"Health check passed on attempt {i+1}")
                return True
            logging.info(f"Waiting for bot to start (attempt {i+1}/{max_retries})...")
            time.sleep(delay)
        return False

    def check_health(self):
        """Pings the bot to ensure it's responsive."""
        try:
            with urllib.request.urlopen("http://127.0.0.1:8000/api/health", timeout=5) as response:
                return response.status == 200
        except Exception:
            return False

    def kill_port(self, port=8000):
        """Kill any process using the given port."""
        try:
            if sys.platform == "win32":
                # Find and kill process using port
                result = subprocess.run(
                    f'netstat -ano | findstr :{port}',
                    shell=True,
                    capture_output=True,
                    text=True
                )
                for line in result.stdout.strip().split('\n'):
                    if 'LISTENING' in line:
                        parts = line.split()
                        pid = parts[-1]
                        if pid.isdigit():
                            subprocess.run(f'taskkill /F /PID {pid}', shell=True, capture_output=True)
                            logging.info(f"Killed process {pid} on port {port}")
        except Exception as e:
            logging.warning(f"Error clearing port: {e}")

    def monitor(self):
        logging.info("Overlord is watching...")
        
        while True:
            try:
                if self.process is None:
                    # Clear any zombie processes on the port
                    self.kill_port(8000)
                    time.sleep(2)
                    
                    self.start_process()
                    
                    # Wait for health with retries instead of blind wait
                    if not self.wait_for_health(max_retries=15, delay=2):
                        logging.warning("Bot failed to become healthy after startup")
                        continue
                
                # 1. Process Exist Check
                ret_code = self.process.poll()
                
                # 2. Application Health Ping
                is_healthy = self.check_health()
                
                if ret_code is not None or not is_healthy:
                    reason = f"Exit Code {ret_code}" if ret_code is not None else "Health Check Failed"
                    
                    # Process died or hung
                    now = time.time()
                    logging.warning(f"⚠️ Bot Failure detected: {reason}")
                    
                    if self.process and ret_code is None:
                         # If hung, kill it forcefully
                         self.process.terminate()
                         try:
                            self.process.wait(timeout=5)
                         except:
                            self.process.kill()

                    if now - self.last_crash_time < 60:
                        self.consecutive_crashes += 1
                    else:
                        self.consecutive_crashes = 0
                        
                    self.last_crash_time = now
                    
                    if self.consecutive_crashes > 5:
                        logging.critical("Too many crashes. Hibernating for 5 minutes.")
                        time.sleep(300)
                        self.consecutive_crashes = 0
                    
                    logging.info("Resurrecting Bot in 5 seconds...")
                    time.sleep(5)
                    
                    # Clear the port before restart
                    self.kill_port(8000)
                    time.sleep(2)
                    
                    self.process = None  # Reset so wait_for_health is used
                    self.start_process()
                    
                    # Wait for health with retries
                    if not self.wait_for_health(max_retries=15, delay=2):
                        logging.warning("Bot failed to become healthy after restart")
                        self.process = None
                        continue
                        
                    self.restart_count += 1
                
                else:
                    # Healthy
                    pass
                
                time.sleep(10) # Check every 10 seconds
                
            except KeyboardInterrupt:
                logging.info("Overlord Shutdown Requested.")
                if self.process:
                    self.process.terminate()
                break
            except Exception as e:
                logging.error(f"Overlord Internal Error: {e}")
                time.sleep(10)

if __name__ == "__main__":
    supervisor = Overlord("backend_service")
    supervisor.monitor()
