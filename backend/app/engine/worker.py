import asyncio
import logging
from datetime import datetime
from sqlalchemy.orm import Session
from app.models.database import SessionLocal
from app.models.models import Trade, AccountSettings

logger = logging.getLogger("TradingWorker")

class TradingWorker:
    def __init__(self):
        # Lazy import legacy engine
        from app.engine.confluence_engine import UnifiedConfluenceEngine
        self.engine = UnifiedConfluenceEngine()
        self.is_running = False

    def get_db(self):
        return SessionLocal()

    async def run(self):
        """Main execution loop."""
        self.is_running = True
        logger.info("Trading Worker Started")
        
        while self.is_running:
            print("[DEBUG] Worker Loop Cycle START")
            try:
                db = self.get_db()
                settings = db.query(AccountSettings).first()
                
                if not settings:
                    settings = AccountSettings()
                    settings.is_active = True # Force Active for Setup
                    db.add(settings)
                    db.commit()
                
                # SELF-CORRECTION: If bot is off, turn it on for the demo
                if not settings.is_active:
                    print("[DEBUG] Auto-Activating Bot for Demo...")
                    settings.is_active = True
                    db.commit()
                
                if not settings.is_active:
                    print("[DEBUG] CHECKPOINT: Bot is INACTIVE")
                    logger.info("Bot is INACTIVE. Waiting...")
                    db.close()
                    await asyncio.sleep(60)
                    continue

                print(f"[DEBUG] CHECKPOINT 1: Active=True. Updating Creds...")
                # Refresh Notification Credentials
                from app.engine.notifications import notification_service
                notification_service.update_credentials({
                    "telegram_token": settings.telegram_bot_token,
                    "telegram_chat_id": settings.telegram_chat_id
                })

                print("[DEBUG] CHECKPOINT 2: Monitor Open Trades Start")
                # 1. MONITOR OPEN TRADES (Trailing stops, etc.)
                await self.monitor_open_trades(db)
                print("[DEBUG] CHECKPOINT 3: Monitor Open Trades End")

                # 2. RUN SUPREME SCANNER (God Mode)
                # The ScannerService handles its own looping logic per asset.
                from app.engine.scanner_service import get_scanner_service
                scanner_service = get_scanner_service()
                
                # Check Pause State
                if not settings.is_active: 
                     await asyncio.sleep(5)
                     continue

                logger.info(f"Initiating Supreme Market Scan...")
                print("[DEBUG] CHECKPOINT 4: Calling scan_market()")
                try:
                    await scanner_service.scan_market()
                except Exception as scan_error:
                    logger.error(f"Scanner Error (non-fatal): {scan_error}")
                    print(f"[DEBUG] Scanner error: {scan_error}")
                
                db.close()
                
                # Wait for next cycle (defined in settings or default to 5s for HFT)
                scan_delay = settings.scan_interval_minutes * 60
                
                # Wealth Manager Acceleration
                from app.engine.institutional.wealth_manager import wealth_manager
                w_metrics = wealth_manager.get_aggression_metrics()
                if "CATCH-UP" in w_metrics["mode"]:
                    scan_delay = 10 # Force rapid scanning
                    logger.info("⚡ CATCH-UP MODE: Accelerating Scan Loop to 10s")
                    
                if scan_delay < 5: scan_delay = 5 # Safety floor
                
                print("[DEBUG] Worker Loop: Sleeping for 5 seconds (Fast Mode)")
                await asyncio.sleep(5) 
                
            except Exception as e:
                logger.error(f"Worker Loop Error: {e}")
                await asyncio.sleep(60)

    async def monitor_open_trades(self, db: Session):
        """Monitors open trades for SL/TP hits and trailing stop adjustments."""
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        if not open_trades:
            return

        from app.engine.macro.universal_adapter import universal_adapter
        from app.engine.trade_execution import execution_service

        for trade in open_trades:
            try:
                # Fetch current price via Universal Adapter (Supports Crypto, Forex, Stocks)
                curr_price = await universal_adapter.get_price(trade.symbol)
                if curr_price == 0: continue
                if curr_price == 0: continue

                # 1. Check for manual/paper SL/TP hits
                if trade.side == "BUY":
                    if curr_price <= trade.stop_loss:
                        logger.info(f"[EXIT] SL Hit for {trade.symbol} @ {curr_price}")
                        await execution_service.close_trade(trade.id, curr_price)
                        continue
                    if curr_price >= trade.take_profit:
                        logger.info(f"[EXIT] TP Hit for {trade.symbol} @ {curr_price}")
                        await execution_service.close_trade(trade.id, curr_price)
                        continue
                else: # SELL
                    if curr_price >= trade.stop_loss:
                        logger.info(f"[EXIT] SL Hit for {trade.symbol} @ {curr_price}")
                        await execution_service.close_trade(trade.id, curr_price)
                        continue
                    if curr_price <= trade.take_profit:
                        logger.info(f"[EXIT] TP Hit for {trade.symbol} @ {curr_price}")
                        await execution_service.close_trade(trade.id, curr_price)
                        continue

                # 2. Breakeven logic
                if trade.breakeven_level and not trade.trailing_active:
                    is_breakeven_hit = (trade.side == "BUY" and curr_price >= trade.breakeven_level) or \
                                      (trade.side == "SELL" and curr_price <= trade.breakeven_level)
                    if is_breakeven_hit:
                        # Move SL to entry + tiny buffer for fees (0.1%)
                        buffer = trade.entry_price * 0.001
                        new_sl = trade.entry_price + buffer if trade.side == "BUY" else trade.entry_price - buffer
                        trade.stop_loss = new_sl
                        trade.trailing_active = True # Use as flag that breakeven is set
                        logger.info(f"[RISK] Moved {trade.symbol} to Breakeven @ {new_sl}")
                        db.commit()

                # 3. Trailing Stop logic
                if trade.trailing_stop:
                    if trade.side == "BUY":
                        potential_sl = curr_price - trade.trailing_stop
                        if potential_sl > trade.stop_loss:
                            trade.stop_loss = potential_sl
                            logger.info(f"[RISK] Trailed {trade.symbol} SL to {potential_sl}")
                            db.commit()
                    else: # SELL
                        potential_sl = curr_price + trade.trailing_stop
                        if potential_sl < trade.stop_loss:
                            trade.stop_loss = potential_sl
                            logger.info(f"[RISK] Trailed {trade.symbol} SL to {potential_sl}")
                            db.commit()

            except Exception as e:
                logger.error(f"Error monitoring trade {trade.id}: {e}")

    async def process_symbol(self, symbol: str, db: Session, settings: AccountSettings):
        """Analyze a single symbol and execute if confluence is hit."""
        try:
            # 1. Check if we already have an open trade
            existing = db.query(Trade).filter(Trade.symbol == symbol, Trade.status == "OPEN").first()
            if existing: return

            # 2. Check max concurrent trades
            active_count = db.query(Trade).filter(Trade.status == "OPEN").count()
            if active_count >= settings.max_concurrent_trades: return

            # 3. Analyze Market
            score = await self.engine.get_confluence_score(symbol, timeframe="1h")
            
            # 4. Execute if high confluence
            if score.is_valid:
                logger.info(f"EXECUTION SIGNAL: {score.signal} on {symbol}")
                
                entry_price = score.technical_data.get('price', 0)
                risk = score.risk_parameters
                if not risk: return

                # Execute Trade
                result = await execution_service.execute_trade(
                    symbol=symbol,
                    side=score.signal,
                    quantity=risk['position_size'],
                    entry_price=entry_price,
                    stop_loss=risk['stop_loss'],
                    take_profit=risk['take_profit'],
                    trailing_stop=risk.get('trailing_stop'),
                    breakeven_level=risk.get('breakeven_level'),
                    confluence_score=score.final_score,
                    reasoning=score.reason.confluence_summary,
                    exchange_name="binance"
                )
                
                if result.get("success"):
                    logger.info(f"Trade successfully placed: {result.get('trade_id')}")
            else:
                logger.info(f"No valid setup for {symbol}.")

        except Exception as e:
            logger.error(f"Error processing {symbol}: {e}")

    def stop(self):
        self.is_running = False

# Singleton instance
trading_worker = TradingWorker()
