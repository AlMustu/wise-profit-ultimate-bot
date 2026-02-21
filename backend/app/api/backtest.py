"""
Backtest Engine API
Provides historical backtesting with real data simulation and performance metrics.
"""
from fastapi import APIRouter, HTTPException, Query, BackgroundTasks
from typing import Optional, Dict, List
from datetime import datetime, timedelta
from pydantic import BaseModel
import random
import math
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/backtest", tags=["Backtest Engine"])


# ============================================
# BACKTEST MODELS
# ============================================

class BacktestConfig(BaseModel):
    """Backtest configuration"""
    symbol: str = "BTC/USDT"
    timeframe: str = "1h"
    start_date: str = None  # YYYY-MM-DD
    end_date: str = None
    initial_capital: float = 10000
    position_size_pct: float = 10  # % of capital per trade
    stop_loss_pct: float = 2
    take_profit_pct: float = 4
    strategy: str = "scanner_confluence"  # Any strategy from STRATEGY_REGISTRY
    commission_pct: float = 0.1
    slippage_pct: float = 0.05


class BacktestResult(BaseModel):
    """Backtest result summary"""
    total_trades: int
    winning_trades: int
    losing_trades: int
    win_rate: float
    profit_factor: float
    net_profit: float
    net_profit_pct: float
    max_drawdown: float
    max_drawdown_pct: float
    sharpe_ratio: float
    sortino_ratio: float
    calmar_ratio: float
    avg_win: float
    avg_loss: float
    largest_win: float
    largest_loss: float
    avg_trade_duration: str
    equity_curve: List[float]
    monthly_returns: Dict[str, float]


# ============================================
# IN-MEMORY STORAGE
# ============================================

BACKTEST_RESULTS = {}  # backtest_id -> results
RUNNING_BACKTESTS = {}  # backtest_id -> status


# ============================================
# MOCK HISTORICAL DATA GENERATOR
# ============================================

from app.engine.backtest_engine import backtest_engine
from app.engine.analytics.monte_carlo import monte_carlo
from app.engine.analytics.reporting import report_generator
from fastapi.responses import FileResponse
import os
import csv
from io import StringIO
from fastapi.responses import StreamingResponse

# ============================================
# ENDPOINTS
# ============================================

@router.post("/run")
async def run_backtest_endpoint(
    symbol: str = "BTC/USDT",
    timeframe: str = "1h",
    initial_capital: float = 10000,
    position_size_pct: float = 10,
    stop_loss_pct: float = 2,
    take_profit_pct: float = 4,
    strategy: str = "scanner_confluence",
    num_candles: int = 500
):
    """
    Run a backtest simulation using Real Historical Data.
    """
    try:
        backtest_id = f"BT-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
        
        # Prepare Config Override
        strategy_overrides = {
            "stop_loss_pct": stop_loss_pct / 100,
            "take_profit_pct": take_profit_pct / 100,
            "position_size_pct": position_size_pct / 100
        }
        
        logger.info(f"Starting Backtest {backtest_id}: {symbol} {strategy} ({num_candles} candles)")
        
        # Execute Real Engine
        results = await backtest_engine.run(
            symbol=symbol,
            timeframe=timeframe,
            limit=num_candles,
            initial_balance=initial_capital,
            strategy_name=strategy,
            strategy_overrides=strategy_overrides
        )
        
        if "error" in results:
             raise HTTPException(status_code=400, detail=results["error"])

        # Inject Metadata required by API
        results["backtest_id"] = backtest_id
        results["config"] = {
            "symbol": symbol,
            "timeframe": timeframe,
            "strategy": strategy,
            "initial_capital": initial_capital,
            "sl_pct": stop_loss_pct,
            "tp_pct": take_profit_pct
        }
        
        # Calculate Monthly Returns (Mocking or Implementing?)
        # For professional reports we need this. 
        # Engine gives equity curve (list of floats).
        # We can implement a helper here if needed, or Engine should have done it.
        # Engine currently output: equity_curve = [10000, 10100, ...] (per candle or trade?)
        # Actually backtest_engine code says: `results["equity_curve"].append(current_balance)` PER CANDLE.
        # So we have time-series equity.
        
        # Let's derive monthly returns here if possible, or leave empty for now.
        results["monthly_returns"] = {}
        
        BACKTEST_RESULTS[backtest_id] = results
        
        return results
        
    except Exception as e:
        logger.error(f"Backtest failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/results/{backtest_id}")
async def get_backtest_results(backtest_id: str):
    """Get results of a specific backtest."""
    if backtest_id not in BACKTEST_RESULTS:
        raise HTTPException(status_code=404, detail="Backtest not found")
    return BACKTEST_RESULTS[backtest_id]


@router.get("/analyze/{backtest_id}")
async def analyze_backtest(backtest_id: str):
    """
    Run Monte Carlo Stress Test on a completed backtest.
    """
    if backtest_id not in BACKTEST_RESULTS:
        raise HTTPException(status_code=404, detail="Backtest not found")
        
    result = BACKTEST_RESULTS[backtest_id]
    trades = result.get("trades", [])
    
    if not trades:
         return {"error": "No trades to analyze"}
         
    # Extract PnLs (Cash)
    pnls = [t["pnl_cash"] for t in trades]
    initial_cap = result["config"]["initial_capital"]
    
    # Run Simulation
    mc_results = monte_carlo.run(pnls, initial_cap)
    
    # Attach to result
    result["monte_carlo"] = mc_results
    return mc_results


@router.get("/report/{backtest_id}")
async def generate_report(backtest_id: str):
    """
    Generate and Download PDF Report.
    """
    if backtest_id not in BACKTEST_RESULTS:
        raise HTTPException(status_code=404, detail="Backtest not found")
        
    result = BACKTEST_RESULTS[backtest_id]
    
    try:
        pdf_path = report_generator.generate_report(result, filename=f"{backtest_id}.pdf")
        return FileResponse(pdf_path, media_type='application/pdf', filename=f"{backtest_id}.pdf")
    except Exception as e:
        logger.error(f"PDF Gen failed: {e}")
        raise HTTPException(status_code=500, detail="Report generation failed")


@router.get("/csv/{backtest_id}")
async def export_csv(backtest_id: str):
    """
    Export Trades to CSV.
    """
    if backtest_id not in BACKTEST_RESULTS:
        raise HTTPException(status_code=404, detail="Backtest not found")
        
    trades = BACKTEST_RESULTS[backtest_id].get("trades", [])
    if not trades:
        raise HTTPException(status_code=400, detail="No trades to export")
        
    output = StringIO()
    writer = csv.DictWriter(output, fieldnames=["entry_time", "exit_time", "side", "entry", "exit", "qty", "pnl_cash", "exit_reason"])
    writer.writeheader()
    for t in trades:
        # Filter keys for CSV
        row = {
            "entry_time": t.get("entry_time"),
            "exit_time": t.get("exit_time"),
            "side": t.get("side"),
            "entry": t.get("entry_price") or t.get("entry"), # Handle schema variance
            "exit": t.get("exit_price") or t.get("exit"),
            "qty": t.get("qty"),
            "pnl_cash": t.get("pnl_cash") or t.get("pnl"),
            "exit_reason": t.get("exit_reason") or t.get("exit_type")
        }
        writer.writerow(row)
        
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={backtest_id}_trades.csv"}
    )


@router.get("/history")
async def list_backtests(limit: int = 10):
    """List recent backtests."""
    results = list(BACKTEST_RESULTS.values())[-limit:]
    return {
        "backtests": [
            {
                "id": r.get("backtest_id"),
                "symbol": r.get("config", {}).get("symbol"),
                "strategy": r.get("config", {}).get("strategy"),
                "win_rate": r.get("win_rate"),
                "net_profit_pct": r.get("net_profit_pct"),
                "total_trades": r.get("total_trades")
            }
            for r in results
        ],
        "total": len(BACKTEST_RESULTS)
    }


@router.get("/strategies")
async def list_strategies():
    """List all available backtest strategies (built-in + AI-generated)."""
    from app.engine.backtest_engine import STRATEGY_REGISTRY, list_generated_strategies
    # Merge built-in + dynamically discovered custom strategies
    all_strategies = list(STRATEGY_REGISTRY) + list_generated_strategies()
    # Group by category for frontend
    categories = {}
    for s in all_strategies:
        cat = s["category"]
        if cat not in categories:
            categories[cat] = []
        categories[cat].append(s)
    return {
        "strategies": all_strategies,
        "categories": categories,
    }
