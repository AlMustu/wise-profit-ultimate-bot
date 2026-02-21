import sys
import os
import asyncio
# Add project root to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.models.database import SessionLocal
from app.models.models import Trade
from app.engine.macro.universal_adapter import universal_adapter
from app.engine.trade_execution import execution_service

async def cleanup_stuck_trades():
    db = SessionLocal()
    try:
        print("[INFO] Scanning Open Trades for Missed Exits...")
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        print(f"Found {len(open_trades)} open trades.")
        
        closed_count = 0
        
        for trade in open_trades:
            try:
                curr_price = await universal_adapter.get_price(trade.symbol)
                if curr_price == 0:
                    print(f"[WARN] Zero price for {trade.symbol}, skipping.")
                    continue
                
                should_close = False
                reason = ""
                
                if trade.side == "BUY":
                    if curr_price <= trade.stop_loss:
                        should_close = True
                        reason = "SL Hit"
                    elif curr_price >= trade.take_profit:
                        should_close = True
                        reason = "TP Hit"
                elif trade.side == "SELL":
                    if curr_price >= trade.stop_loss:
                        should_close = True
                        reason = "SL Hit"
                    elif curr_price <= trade.take_profit:
                        should_close = True
                        reason = "TP Hit"
                        
                if should_close:
                    print(f"[ACTION] CLOSING {trade.symbol} ({reason}) | Price: {curr_price} | Entry: {trade.entry_price}")
                    await execution_service.close_trade(trade.id, curr_price)
                    closed_count += 1
                else:
                    # Optional: Print status of healthy trades
                    # print(f"[OK] {trade.symbol} is active. PnL: {curr_price - trade.entry_price}")
                    pass
                    
            except Exception as e:
                print(f"[ERROR] Error processing {trade.symbol}: {e}")
                
        print(f"\n[DONE] Cleanup Complete. Closed {closed_count} stuck trades.")
        
    finally:
        db.close()

if __name__ == "__main__":
    asyncio.run(cleanup_stuck_trades())
