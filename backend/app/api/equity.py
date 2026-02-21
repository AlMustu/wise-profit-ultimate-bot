
from fastapi import APIRouter
from typing import Dict, List
import datetime
import logging

logger = logging.getLogger("EquityCurveAPI")
router = APIRouter(prefix="/equity", tags=["EquityCurve"])

@router.get("/curve")
async def get_equity_curve() -> Dict:
    """
    Returns the REAL equity curve data based on actual trade history.
    Structure matches what the Frontend expects.
    """
    from app.models.database import SessionLocal
    from app.models.models import Trade
    from app.core.settings_manager import settings as config_manager
    
    db = SessionLocal()
    try:
        # Get starting balance from settings
        risk_config = config_manager.get("risk") or {}
        start_balance = float(risk_config.get("starting_capital", 10000))
        
        # Get all closed trades ordered by exit time
        trades = db.query(Trade).filter(Trade.status == "CLOSED").order_by(Trade.exit_time).all()
        
        dates = []
        equity = []
        
        # Build daily PnL aggregates for last 30 days
        daily_pnl = {}
        for i in range(30):
            d = datetime.datetime.now() - datetime.timedelta(days=30-i)
            date_str = d.strftime("%Y-%m-%d")
            dates.append(date_str)
            daily_pnl[date_str] = 0.0
        
        # Aggregate trade PnL by day
        for trade in trades:
            if trade.exit_time and trade.pnl:
                trade_date = trade.exit_time.strftime("%Y-%m-%d")
                if trade_date in daily_pnl:
                    daily_pnl[trade_date] += trade.pnl
        
        # Build cumulative equity curve
        balance = start_balance
        total_winning_trades = 0
        total_losing_trades = 0
        gross_profit = 0.0
        gross_loss = 0.0
        
        for date_str in dates:
            balance += daily_pnl[date_str]
            equity.append(round(balance, 2))
        
        # Calculate real stats from trades
        for trade in trades:
            if trade.pnl:
                if trade.pnl > 0:
                    total_winning_trades += 1
                    gross_profit += trade.pnl
                else:
                    total_losing_trades += 1
                    gross_loss += abs(trade.pnl)
        
        total_trades = total_winning_trades + total_losing_trades
        win_rate = (total_winning_trades / max(total_trades, 1)) * 100
        profit_factor = gross_profit / max(gross_loss, 1)
        
        final_balance = equity[-1] if equity else start_balance
        
        return {
            "dates": dates,
            "equity": equity,
            "stats": {
                "total_pnl": round(final_balance - start_balance, 2),
                "pnl_percent": round(((final_balance - start_balance) / start_balance) * 100, 2),
                "win_rate": round(win_rate, 1),
                "profit_factor": round(profit_factor, 2),
                "total_trades": total_trades
            }
        }
    except Exception as e:
        logger.error(f"Error calculating equity curve: {e}")
        return {
            "dates": [],
            "equity": [],
            "stats": {
                "total_pnl": 0,
                "pnl_percent": 0,
                "win_rate": 0,
                "profit_factor": 0,
                "error": str(e)
            }
        }
    finally:
        db.close()
