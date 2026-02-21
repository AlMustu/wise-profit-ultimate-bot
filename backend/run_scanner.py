import asyncio
import logging
import os
import sys

# Add backend directory to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.engine.scanner_service import scanner_service

# Configure Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(name)s: %(message)s')
logger = logging.getLogger("ScannerRunner")

async def main():
    logger.info("Initializing Autonomous Market Scanner...")
    logger.info("Strategies: [SMC, FinBERT, WhaleAlert, Macro]")
    logger.info("Risk: $20 Position, 10% TP, 5% SL")
    
    # Run the scan once (In production, this could loop with sleep)
    await scanner_service.scan_market()

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(main())
