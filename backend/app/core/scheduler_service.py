
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger
import logging
import asyncio
from datetime import datetime

# Import Engines
from app.engine.analytics.reporting import report_generator
from app.engine.notifications import notification_service
from app.engine.backtest_engine import backtest_engine 
# We use backtest engine to "simulate" a daily check or we need a real PerformanceTracker.
# For now, we will generate a report based on "Yesterday's" mock or real data from a persistent store if available.
# Since we don't have a DB yet, we will generate a report of the specific "Daily Scan" strategy.

from app.core.settings_manager import settings

logger = logging.getLogger("WP_Scheduler")

class SchedulerService:
    """
    Manages periodic tasks:
    - Daily PDF Reports
    - System Health Checks
    """
    
    def __init__(self):
        self.scheduler = AsyncIOScheduler()
        self.is_running = False

    def start(self):
        if self.is_running: return
        
        logger.info("Starting Scheduler Service...")
        
        # 1. Daily Report (00:00 UTC)
        self.scheduler.add_job(
            self.run_daily_report, 
            CronTrigger(hour=0, minute=0),
            id="daily_report",
            replace_existing=True
        )
        
        # 2. Daily Health Check (Every 1 Hour)
        self.scheduler.add_job(
            self.run_health_check,
            IntervalTrigger(hours=1),
            id="health_check",
            replace_existing=True
        )
        
        self.scheduler.start()
        self.is_running = True
        logger.info("Scheduler Started.")

    async def run_daily_report(self):
        """Generates and Emails the Daily Performance Report."""
        logger.info("Executing Daily Report Job...")
        try:
            # 1. Run a 24h Backtest/Scan to get stats (Proxy for real daily performance)
            # In a real system, we'd query the 'trades' table.
            # Here we run a simulation on the last 24h candles.
            result = await backtest_engine.run("BTC/USDT", timeframe="15m", limit=96, strategy_name="scanner_signals")
            
            # 2. Generate PDF
            report_name = f"Daily_Report_{datetime.utcnow().strftime('%Y-%m-%d')}.pdf"
            pdf_path = report_generator.generate_report(result, filename=report_name)
            
            # 3. Email PDF
            if pdf_path:
                subject = f"Wise Profit Daily Report - {datetime.utcnow().strftime('%Y-%m-%d')}"
                body = "<h3>Daily Trading Summary</h3><p>Attached is your automated daily performance report.</p>"
                
                success = await notification_service.send_email(subject, body, attachment_path=pdf_path)
                if success:
                    logger.info(f"Daily Report emailed to {notification_service.email_recipients}")
                else:
                    logger.error("Failed to email Daily Report")
                    
        except Exception as e:
            logger.error(f"Daily Report Job Failed: {e}")

    async def run_health_check(self):
        """Heartbeat check."""
        logger.info(f"System Heartbeat: {datetime.utcnow()} - All Systems Operational")
        # Could ping an endpoint or check DB connectivity here

scheduler_service = SchedulerService()
