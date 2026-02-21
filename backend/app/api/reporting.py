"""
Reporting & Trade Journal API
Provides trade journaling, performance reports, tax reporting, and benchmark comparison.
"""
from fastapi import APIRouter, HTTPException, Query
from typing import Optional, Dict, List
from datetime import datetime, timedelta
from pydantic import BaseModel
import logging
import math

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/reports", tags=["Reporting"])


# ============================================
# IN-MEMORY STORAGE
# ============================================

# Trade journal entries
TRADE_JOURNAL = {}  # trade_id -> journal entry

# Performance snapshots
DAILY_SNAPSHOTS = []


# ============================================
# TRADE JOURNAL ENDPOINTS
# ============================================

@router.post("/journal/{trade_id}")
async def add_journal_entry(
    trade_id: int,
    notes: str = Query(default=""),
    setup_type: str = Query(default=""),  # e.g., "breakout", "reversal", "trend"
    emotion: str = Query(default="neutral"),  # calm, anxious, greedy, fearful
    market_condition: str = Query(default=""),  # trending, ranging, volatile
    lesson_learned: str = Query(default=""),
    rating: int = Query(default=3, ge=1, le=5),  # 1-5 trade quality rating
    tags: str = Query(default="")  # comma-separated tags
):
    """Add or update a journal entry for a trade."""
    entry = {
        "trade_id": trade_id,
        "notes": notes,
        "setup_type": setup_type,
        "emotion": emotion,
        "market_condition": market_condition,
        "lesson_learned": lesson_learned,
        "rating": rating,
        "tags": [t.strip() for t in tags.split(",") if t.strip()],
        "created_at": datetime.utcnow().isoformat(),
        "updated_at": datetime.utcnow().isoformat()
    }
    
    TRADE_JOURNAL[trade_id] = entry
    
    return {
        "success": True,
        "trade_id": trade_id,
        "entry": entry
    }


@router.get("/journal/{trade_id}")
async def get_journal_entry(trade_id: int):
    """Get journal entry for a specific trade."""
    if trade_id not in TRADE_JOURNAL:
        return {"trade_id": trade_id, "entry": None}
    return {"trade_id": trade_id, "entry": TRADE_JOURNAL[trade_id]}


@router.delete("/journal/{trade_id}")
async def delete_journal_entry(trade_id: int):
    """Delete a journal entry for a trade."""
    if trade_id not in TRADE_JOURNAL:
        raise HTTPException(status_code=404, detail="Journal entry not found")
    deleted = TRADE_JOURNAL.pop(trade_id)
    return {"success": True, "trade_id": trade_id, "deleted": deleted}


@router.get("/journal")
async def list_journal_entries(
    setup_type: Optional[str] = None,
    emotion: Optional[str] = None,
    min_rating: Optional[int] = None,
    limit: int = 50
):
    """List all journal entries with optional filtering."""
    entries = list(TRADE_JOURNAL.values())
    
    if setup_type:
        entries = [e for e in entries if e.get("setup_type") == setup_type]
    if emotion:
        entries = [e for e in entries if e.get("emotion") == emotion]
    if min_rating:
        entries = [e for e in entries if e.get("rating", 0) >= min_rating]
    
    entries = sorted(entries, key=lambda x: x.get("updated_at", ""), reverse=True)
    
    return {
        "entries": entries[:limit],
        "total": len(entries),
        "filters_applied": {
            "setup_type": setup_type,
            "emotion": emotion,
            "min_rating": min_rating
        }
    }


@router.get("/journal/insights")
async def get_journal_insights():
    """Get insights from journal entries."""
    if not TRADE_JOURNAL:
        return {"has_data": False, "message": "No journal entries yet"}
    
    entries = list(TRADE_JOURNAL.values())
    
    # Setup type distribution
    setup_types = {}
    for e in entries:
        st = e.get("setup_type", "unknown")
        setup_types[st] = setup_types.get(st, 0) + 1
    
    # Emotion distribution
    emotions = {}
    for e in entries:
        em = e.get("emotion", "neutral")
        emotions[em] = emotions.get(em, 0) + 1
    
    # Average rating
    ratings = [e.get("rating", 3) for e in entries]
    avg_rating = sum(ratings) / len(ratings) if ratings else 0
    
    # Common tags
    all_tags = []
    for e in entries:
        all_tags.extend(e.get("tags", []))
    tag_counts = {}
    for tag in all_tags:
        tag_counts[tag] = tag_counts.get(tag, 0) + 1
    
    return {
        "has_data": True,
        "total_entries": len(entries),
        "setup_type_distribution": setup_types,
        "emotion_distribution": emotions,
        "average_rating": round(avg_rating, 2),
        "top_tags": sorted(tag_counts.items(), key=lambda x: x[1], reverse=True)[:10]
    }


# ============================================
# PERFORMANCE REPORTS
# ============================================

@router.get("/performance/summary")
async def get_performance_summary():
    """Get advanced performance metrics: Sharpe ratio, profit factor, max drawdown, streaks."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade

        db = next(get_db())
        trades = db.query(Trade).filter(Trade.status == "CLOSED").order_by(Trade.exit_time).all()

        if not trades:
            return {
                "has_data": False,
                "total_trades": 0,
                "sharpe_ratio": 0,
                "profit_factor": 0,
                "max_drawdown": 0,
                "max_drawdown_pct": 0,
                "current_streak": {"type": "none", "count": 0},
                "best_win_streak": 0,
                "worst_loss_streak": 0,
                "avg_winner": 0,
                "avg_loser": 0,
                "largest_winner": 0,
                "largest_loser": 0,
                "expectancy": 0,
                "recovery_factor": 0,
            }

        pnls = [t.pnl or 0 for t in trades]
        gross_profit = sum(p for p in pnls if p > 0)
        gross_loss = abs(sum(p for p in pnls if p < 0))
        wins = [p for p in pnls if p > 0]
        losses = [p for p in pnls if p < 0]

        # Profit Factor
        profit_factor = round(gross_profit / gross_loss, 2) if gross_loss > 0 else float('inf') if gross_profit > 0 else 0

        # Sharpe Ratio (annualized, assuming daily returns)
        mean_pnl = sum(pnls) / len(pnls) if pnls else 0
        if len(pnls) > 1:
            variance = sum((p - mean_pnl) ** 2 for p in pnls) / (len(pnls) - 1)
            std_pnl = math.sqrt(variance)
            sharpe = round((mean_pnl / std_pnl) * math.sqrt(252), 2) if std_pnl > 0 else 0
        else:
            sharpe = 0

        # Max Drawdown
        cumulative = 0
        peak = 0
        max_dd = 0
        for p in pnls:
            cumulative += p
            if cumulative > peak:
                peak = cumulative
            dd = peak - cumulative
            if dd > max_dd:
                max_dd = dd
        total_pnl = sum(pnls)
        max_dd_pct = round((max_dd / peak) * 100, 2) if peak > 0 else 0

        # Streaks
        current_streak_type = "win" if pnls[-1] > 0 else "loss"
        current_streak_count = 0
        for p in reversed(pnls):
            if (p > 0 and current_streak_type == "win") or (p <= 0 and current_streak_type == "loss"):
                current_streak_count += 1
            else:
                break

        best_win = 0
        worst_loss = 0
        streak = 0
        streak_type = None
        for p in pnls:
            is_win = p > 0
            if streak_type == is_win:
                streak += 1
            else:
                streak = 1
                streak_type = is_win
            if is_win and streak > best_win:
                best_win = streak
            if not is_win and streak > worst_loss:
                worst_loss = streak

        # Averages
        avg_winner = round(sum(wins) / len(wins), 2) if wins else 0
        avg_loser = round(sum(losses) / len(losses), 2) if losses else 0
        win_rate = len(wins) / len(pnls) if pnls else 0
        expectancy = round(win_rate * avg_winner + (1 - win_rate) * avg_loser, 2)
        recovery_factor = round(total_pnl / max_dd, 2) if max_dd > 0 else 0

        return {
            "has_data": True,
            "total_trades": len(trades),
            "total_pnl": round(total_pnl, 2),
            "sharpe_ratio": sharpe,
            "profit_factor": profit_factor if profit_factor != float('inf') else 999.99,
            "max_drawdown": round(max_dd, 2),
            "max_drawdown_pct": max_dd_pct,
            "current_streak": {"type": current_streak_type, "count": current_streak_count},
            "best_win_streak": best_win,
            "worst_loss_streak": worst_loss,
            "avg_winner": avg_winner,
            "avg_loser": avg_loser,
            "largest_winner": round(max(wins), 2) if wins else 0,
            "largest_loser": round(min(losses), 2) if losses else 0,
            "expectancy": expectancy,
            "recovery_factor": recovery_factor,
            "win_rate": round(win_rate * 100, 2),
        }
    except Exception as e:
        logger.error(f"Performance summary error: {e}")
        return {"has_data": False, "error": str(e)}


@router.get("/performance/history")
async def get_pnl_history(days: int = Query(default=30, ge=1, le=365)):
    """Get daily P&L history for equity curve."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade

        db = next(get_db())
        cutoff = datetime.utcnow() - timedelta(days=days)
        trades = db.query(Trade).filter(
            Trade.status == "CLOSED",
            Trade.exit_time >= cutoff
        ).order_by(Trade.exit_time).all()

        daily_pnl = {}
        for t in trades:
            day = t.exit_time.strftime("%Y-%m-%d") if t.exit_time else None
            if day:
                daily_pnl[day] = daily_pnl.get(day, 0) + (t.pnl or 0)

        # Build equity curve
        cumulative = 0
        curve = []
        for day in sorted(daily_pnl.keys()):
            cumulative += daily_pnl[day]
            curve.append({
                "date": day,
                "daily_pnl": round(daily_pnl[day], 2),
                "cumulative_pnl": round(cumulative, 2),
            })

        return {
            "days": days,
            "data_points": len(curve),
            "curve": curve,
            "total_pnl": round(cumulative, 2),
        }
    except Exception as e:
        logger.error(f"PnL history error: {e}")
        return {"days": days, "data_points": 0, "curve": [], "total_pnl": 0}


@router.get("/performance/daily")
async def get_daily_report():
    """Get today's performance summary."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        today = datetime.utcnow().date()
        
        # Get today's closed trades
        trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        today_trades = [t for t in trades if t.exit_time and t.exit_time.date() == today]
        
        total_pnl = sum(t.pnl or 0 for t in today_trades)
        wins = len([t for t in today_trades if (t.pnl or 0) > 0])
        losses = len([t for t in today_trades if (t.pnl or 0) <= 0])
        
        return {
            "date": today.isoformat(),
            "total_trades": len(today_trades),
            "winning_trades": wins,
            "losing_trades": losses,
            "win_rate": round(wins / len(today_trades) * 100, 2) if today_trades else 0,
            "total_pnl": round(total_pnl, 2),
            "avg_pnl": round(total_pnl / len(today_trades), 2) if today_trades else 0,
            "best_trade": max((t.pnl or 0) for t in today_trades) if today_trades else 0,
            "worst_trade": min((t.pnl or 0) for t in today_trades) if today_trades else 0
        }
    except Exception as e:
        return {"date": datetime.utcnow().date().isoformat(), "error": str(e), "total_trades": 0}


@router.get("/performance/weekly")
async def get_weekly_report():
    """Get this week's performance summary."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        today = datetime.utcnow().date()
        week_start = today - timedelta(days=today.weekday())
        
        trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        week_trades = [t for t in trades if t.exit_time and t.exit_time.date() >= week_start]
        
        # Daily breakdown
        daily_pnl = {}
        for t in week_trades:
            day = t.exit_time.strftime("%A")
            daily_pnl[day] = daily_pnl.get(day, 0) + (t.pnl or 0)
        
        total_pnl = sum(t.pnl or 0 for t in week_trades)
        wins = len([t for t in week_trades if (t.pnl or 0) > 0])
        
        return {
            "week_start": week_start.isoformat(),
            "week_end": today.isoformat(),
            "total_trades": len(week_trades),
            "winning_trades": wins,
            "win_rate": round(wins / len(week_trades) * 100, 2) if week_trades else 0,
            "total_pnl": round(total_pnl, 2),
            "daily_breakdown": daily_pnl,
            "avg_daily_pnl": round(total_pnl / 7, 2)
        }
    except Exception as e:
        return {"error": str(e)}


@router.get("/performance/monthly")
async def get_monthly_report():
    """Get this month's performance summary."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        today = datetime.utcnow().date()
        month_start = today.replace(day=1)
        
        trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        month_trades = [t for t in trades if t.exit_time and t.exit_time.date() >= month_start]
        
        # Weekly breakdown
        weekly_pnl = {}
        for t in month_trades:
            week_num = t.exit_time.isocalendar()[1]
            weekly_pnl[f"Week {week_num}"] = weekly_pnl.get(f"Week {week_num}", 0) + (t.pnl or 0)
        
        total_pnl = sum(t.pnl or 0 for t in month_trades)
        wins = len([t for t in month_trades if (t.pnl or 0) > 0])
        
        return {
            "month": today.strftime("%B %Y"),
            "month_start": month_start.isoformat(),
            "total_trades": len(month_trades),
            "winning_trades": wins,
            "win_rate": round(wins / len(month_trades) * 100, 2) if month_trades else 0,
            "total_pnl": round(total_pnl, 2),
            "weekly_breakdown": weekly_pnl,
            "avg_trade_pnl": round(total_pnl / len(month_trades), 2) if month_trades else 0
        }
    except Exception as e:
        return {"error": str(e)}


# ============================================
# TAX REPORTING
# ============================================

@router.get("/tax")
async def get_tax_report(
    year: Optional[int] = None,
    method: str = "FIFO"  # FIFO or LIFO
):
    """Generate tax report for realized gains/losses."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        year = year or datetime.utcnow().year
        
        trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        year_trades = [t for t in trades if t.exit_time and t.exit_time.year == year]
        
        # Calculate realized gains
        short_term_gains = 0
        long_term_gains = 0
        total_proceeds = 0
        total_cost_basis = 0
        
        for t in year_trades:
            if t.pnl is None:
                continue
            
            # All crypto trades typically short-term for most traders
            proceeds = (t.exit_price or 0) * (t.quantity or 0)
            cost_basis = t.entry_price * (t.quantity or 0)
            
            total_proceeds += proceeds
            total_cost_basis += cost_basis
            
            if t.pnl > 0:
                short_term_gains += t.pnl
            else:
                short_term_gains += t.pnl  # Losses are negative
        
        return {
            "tax_year": year,
            "method": method,
            "total_trades": len(year_trades),
            "total_proceeds": round(total_proceeds, 2),
            "total_cost_basis": round(total_cost_basis, 2),
            "net_realized_gain": round(short_term_gains, 2),
            "short_term_gains": round(max(0, short_term_gains), 2),
            "short_term_losses": round(min(0, short_term_gains), 2),
            "long_term_gains": 0,  # Would need holding period tracking
            "disclaimer": "This is not tax advice. Consult a tax professional."
        }
    except Exception as e:
        return {"error": str(e)}


@router.get("/tax/export")
async def export_tax_csv(year: Optional[int] = None):
    """Export trades as CSV for tax software."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        year = year or datetime.utcnow().year
        
        trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        year_trades = [t for t in trades if t.exit_time and t.exit_time.year == year]
        
        # Format for CSV
        rows = []
        for t in year_trades:
            rows.append({
                "date_acquired": t.entry_time.strftime("%Y-%m-%d") if t.entry_time else "",
                "date_sold": t.exit_time.strftime("%Y-%m-%d") if t.exit_time else "",
                "asset": t.symbol,
                "quantity": t.quantity,
                "cost_basis": round(t.entry_price * (t.quantity or 0), 2),
                "proceeds": round((t.exit_price or 0) * (t.quantity or 0), 2),
                "gain_loss": round(t.pnl or 0, 2),
                "type": "Short-term"
            })
        
        return {
            "year": year,
            "rows": rows,
            "total_rows": len(rows),
            "format": "CSV-ready JSON"
        }
    except Exception as e:
        return {"error": str(e)}


# ============================================
# BENCHMARK COMPARISON
# ============================================

@router.get("/benchmark")
async def compare_to_benchmark(
    benchmark: str = "BTC"  # BTC, ETH, SPY
):
    """Compare portfolio performance to a benchmark."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        
        # Get all closed trades
        trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        
        if not trades:
            return {"has_data": False, "message": "No closed trades for comparison"}
        
        # Calculate portfolio return
        total_pnl = sum(t.pnl or 0 for t in trades)
        
        # Mock benchmark returns (would fetch real data in production)
        benchmark_returns = {
            "BTC": 15.5,   # Mock YTD return
            "ETH": 22.3,
            "SPY": 8.7
        }
        
        portfolio_return = total_pnl  # Simplified - would calculate % return
        benchmark_return = benchmark_returns.get(benchmark, 0)
        
        alpha = portfolio_return - benchmark_return
        
        return {
            "benchmark": benchmark,
            "portfolio_pnl": round(total_pnl, 2),
            "benchmark_return_pct": benchmark_return,
            "outperformance": alpha > 0,
            "alpha": round(alpha, 2),
            "total_trades": len(trades),
            "note": "Benchmark returns are simulated for demonstration"
        }
    except Exception as e:
        return {"error": str(e)}


# ============================================
# PORTFOLIO MANAGEMENT
# ============================================

# Multi-account storage
ACCOUNTS = {}
REBALANCE_CONFIG = {
    "enabled": False,
    "threshold_pct": 5,  # Rebalance when drift > 5%
    "target_allocations": {
        "BTC": 50,
        "ETH": 30,
        "USDT": 20
    }
}


@router.get("/accounts")
async def list_accounts():
    """List all connected accounts."""
    return {
        "accounts": list(ACCOUNTS.values()),
        "total": len(ACCOUNTS)
    }


@router.post("/accounts")
async def add_account(
    name: str,
    exchange: str,
    api_key: str = Query(default="***"),
    account_type: str = "spot"  # spot, margin, futures
):
    """Add a new exchange account."""
    account_id = f"ACC-{len(ACCOUNTS) + 1}"
    
    ACCOUNTS[account_id] = {
        "id": account_id,
        "name": name,
        "exchange": exchange,
        "api_key_masked": api_key[:4] + "***" if len(api_key) > 4 else "***",
        "account_type": account_type,
        "connected": True,
        "balance": 0,
        "added_at": datetime.utcnow().isoformat()
    }
    
    return {
        "success": True,
        "account": ACCOUNTS[account_id]
    }


@router.get("/rebalance/config")
async def get_rebalance_config():
    """Get auto-rebalancing configuration."""
    return REBALANCE_CONFIG


@router.put("/rebalance/config")
async def update_rebalance_config(
    enabled: Optional[bool] = None,
    threshold_pct: Optional[float] = None,
    btc_pct: Optional[float] = None,
    eth_pct: Optional[float] = None,
    usdt_pct: Optional[float] = None
):
    """Update auto-rebalancing configuration."""
    if enabled is not None:
        REBALANCE_CONFIG["enabled"] = enabled
    if threshold_pct is not None:
        REBALANCE_CONFIG["threshold_pct"] = threshold_pct
    if btc_pct is not None:
        REBALANCE_CONFIG["target_allocations"]["BTC"] = btc_pct
    if eth_pct is not None:
        REBALANCE_CONFIG["target_allocations"]["ETH"] = eth_pct
    if usdt_pct is not None:
        REBALANCE_CONFIG["target_allocations"]["USDT"] = usdt_pct
    
    return {
        "success": True,
        "config": REBALANCE_CONFIG
    }


@router.get("/rebalance/check")
async def check_rebalance_needed():
    """Check if portfolio needs rebalancing."""
    # Mock current allocations (would fetch real data)
    current = {"BTC": 55, "ETH": 25, "USDT": 20}
    target = REBALANCE_CONFIG["target_allocations"]
    threshold = REBALANCE_CONFIG["threshold_pct"]
    
    drift = {}
    needs_rebalance = False
    
    for asset, target_pct in target.items():
        current_pct = current.get(asset, 0)
        drift[asset] = round(current_pct - target_pct, 2)
        if abs(drift[asset]) > threshold:
            needs_rebalance = True
    
    return {
        "needs_rebalance": needs_rebalance and REBALANCE_CONFIG["enabled"],
        "current_allocations": current,
        "target_allocations": target,
        "drift": drift,
        "threshold": threshold,
        "enabled": REBALANCE_CONFIG["enabled"]
    }
