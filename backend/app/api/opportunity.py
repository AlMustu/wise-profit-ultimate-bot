"""
Opportunity Hunter API
======================
Endpoints for cross-market opportunity scanning.
Hedge fund-level opportunity identification across all markets.
"""

from fastapi import APIRouter, Query, BackgroundTasks
from typing import Optional, List
import logging
from datetime import datetime

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/opportunities", tags=["Opportunities"])


# ============================================
# CACHED OPPORTUNITIES STATE
# ============================================

OPPORTUNITIES_CACHE = {
    "last_scan": None,
    "opportunities": [],
    "scan_in_progress": False,
    "total_target": 0,
    "progress_toward_target": 0
}


# ============================================
# SCAN ENDPOINTS
# ============================================

@router.post("/scan")
async def scan_opportunities(
    background_tasks: BackgroundTasks,
    daily_target: float = Query(default=500.0, description="Daily profit target in USD"),
    capital: float = Query(default=10000.0, description="Available capital"),
    max_risk_per_trade: float = Query(default=0.02, description="Max risk per trade (0.02 = 2%)"),
    markets: Optional[List[str]] = Query(default=None, description="Markets to scan: crypto, forex, metals, equities")
):
    """
    Start opportunity scan across markets to meet daily target.
    Returns immediately with scan status, results are cached.
    """
    if OPPORTUNITIES_CACHE["scan_in_progress"]:
        return {
            "success": False,
            "message": "Scan already in progress",
            "started_at": OPPORTUNITIES_CACHE.get("scan_started")
        }
    
    # Default to all markets
    if not markets:
        markets = ["crypto", "forex", "metals", "equities"]
    
    OPPORTUNITIES_CACHE["scan_in_progress"] = True
    OPPORTUNITIES_CACHE["scan_started"] = datetime.now().isoformat()
    OPPORTUNITIES_CACHE["total_target"] = daily_target
    
    # Run scan in background
    background_tasks.add_task(
        _run_opportunity_scan,
        daily_target=daily_target,
        capital=capital,
        max_risk_per_trade=max_risk_per_trade,
        markets=markets
    )
    
    return {
        "success": True,
        "message": "Opportunity scan started",
        "daily_target": daily_target,
        "capital": capital,
        "markets": markets,
        "check_results_at": "/api/opportunities/results"
    }


async def _run_opportunity_scan(
    daily_target: float,
    capital: float,
    max_risk_per_trade: float,
    markets: List[str]
):
    """Background task to run opportunity scan."""
    try:
        from app.engine.institutional.opportunity_hunter import OpportunityHunter
        
        hunter = OpportunityHunter(
            daily_target=daily_target,
            capital=capital,
            max_risk_per_trade=max_risk_per_trade
        )
        
        opportunities = await hunter.scan_all_markets()
        
        # Update cache
        OPPORTUNITIES_CACHE["opportunities"] = opportunities
        OPPORTUNITIES_CACHE["last_scan"] = datetime.now().isoformat()
        OPPORTUNITIES_CACHE["progress_toward_target"] = sum(
            o.get("expected_profit", 0) for o in opportunities
        )
        
        logger.info(f"Opportunity scan complete: {len(opportunities)} opportunities found")
        
    except Exception as e:
        logger.error(f"Opportunity scan failed: {e}")
        OPPORTUNITIES_CACHE["error"] = str(e)
    finally:
        OPPORTUNITIES_CACHE["scan_in_progress"] = False


@router.get("/results")
async def get_scan_results():
    """
    Get results from the latest opportunity scan.
    """
    return {
        "success": True,
        "scan_in_progress": OPPORTUNITIES_CACHE["scan_in_progress"],
        "last_scan": OPPORTUNITIES_CACHE["last_scan"],
        "total_opportunities": len(OPPORTUNITIES_CACHE["opportunities"]),
        "opportunities": OPPORTUNITIES_CACHE["opportunities"],
        "daily_target": OPPORTUNITIES_CACHE["total_target"],
        "expected_profit": OPPORTUNITIES_CACHE["progress_toward_target"],
        "target_achievable": OPPORTUNITIES_CACHE["progress_toward_target"] >= OPPORTUNITIES_CACHE["total_target"] * 0.8
    }


@router.get("/quick-scan/{market}")
async def quick_scan_market(
    market: str,
    limit: int = Query(default=5, description="Max opportunities to return")
):
    """
    Quick scan of a single market for immediate opportunities.
    """
    try:
        from app.engine.institutional.opportunity_hunter import OpportunityHunter
        
        hunter = OpportunityHunter()
        
        if market.lower() == "crypto":
            opportunities = await hunter.scan_crypto()
        elif market.lower() in ["forex", "fx"]:
            opportunities = await hunter.scan_forex()
        elif market.lower() in ["metals", "commodities"]:
            opportunities = await hunter.scan_metals()
        elif market.lower() in ["equities", "stocks"]:
            opportunities = await hunter.scan_equities()
        else:
            return {"success": False, "error": f"Unknown market: {market}"}
        
        # Sort by score and limit
        opportunities.sort(key=lambda x: x.get("score", 0), reverse=True)
        opportunities = opportunities[:limit]
        
        return {
            "success": True,
            "market": market,
            "count": len(opportunities),
            "opportunities": opportunities
        }
        
    except Exception as e:
        logger.error(f"Quick scan failed: {e}")
        return {"success": False, "error": str(e)}


@router.get("/best")
async def get_best_opportunities(
    limit: int = Query(default=10, description="Number of opportunities"),
    min_score: float = Query(default=0.5, description="Minimum opportunity score (0-1)")
):
    """
    Get the best opportunities from the latest scan.
    """
    opportunities = OPPORTUNITIES_CACHE.get("opportunities", [])
    
    # Filter by score and sort
    filtered = [o for o in opportunities if o.get("score", 0) >= min_score]
    filtered.sort(key=lambda x: x.get("score", 0), reverse=True)
    
    return {
        "success": True,
        "count": len(filtered[:limit]),
        "opportunities": filtered[:limit],
        "filtered_out": len(opportunities) - len(filtered)
    }


@router.get("/by-market")
async def get_opportunities_by_market():
    """
    Get opportunities grouped by market type.
    """
    opportunities = OPPORTUNITIES_CACHE.get("opportunities", [])
    
    by_market = {
        "crypto": [],
        "forex": [],
        "metals": [],
        "equities": []
    }
    
    for opp in opportunities:
        market = opp.get("market", "unknown").lower()
        if market in by_market:
            by_market[market].append(opp)
    
    return {
        "success": True,
        "by_market": by_market,
        "counts": {k: len(v) for k, v in by_market.items()},
        "total": len(opportunities)
    }


@router.post("/execute/{opportunity_id}")
async def execute_opportunity(
    opportunity_id: str,
    confirm: bool = Query(default=False, description="Confirm execution")
):
    """
    Execute a specific opportunity.
    Requires confirmation to actually place the trade.
    """
    # Find opportunity
    opportunities = OPPORTUNITIES_CACHE.get("opportunities", [])
    opportunity = next(
        (o for o in opportunities if o.get("id") == opportunity_id),
        None
    )
    
    if not opportunity:
        return {"success": False, "error": f"Opportunity {opportunity_id} not found"}
    
    if not confirm:
        return {
            "success": True,
            "message": "Opportunity found - set confirm=true to execute",
            "opportunity": opportunity,
            "requires_confirmation": True
        }
    
    try:
        from app.engine.institutional.opportunity_hunter import OpportunityHunter
        
        hunter = OpportunityHunter()
        result = await hunter.execute_opportunity(opportunity)
        
        return {
            "success": result.get("success", False),
            "message": "Trade executed" if result.get("success") else "Execution failed",
            "trade_id": result.get("trade_id"),
            "opportunity": opportunity,
            "execution_result": result
        }
        
    except Exception as e:
        logger.error(f"Opportunity execution failed: {e}")
        return {"success": False, "error": str(e)}


@router.get("/target-progress")
async def get_target_progress():
    """
    Get progress toward daily profit target.
    """
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        from datetime import date
        
        db = next(get_db())
        
        # Get today's closed trades
        today = date.today()
        closed_trades = db.query(Trade).filter(
            Trade.status == "CLOSED",
            Trade.closed_at >= datetime.combine(today, datetime.min.time())
        ).all()
        
        realized_pnl = sum(t.pnl or 0 for t in closed_trades)
        
        # Get open positions unrealized PnL
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        unrealized_pnl = sum(t.unrealized_pnl or 0 for t in open_trades)
        
        # Get target from opportunities
        daily_target = OPPORTUNITIES_CACHE.get("total_target", 500.0)
        expected_from_opportunities = OPPORTUNITIES_CACHE.get("progress_toward_target", 0)
        
        total_progress = realized_pnl + unrealized_pnl
        target_percent = (total_progress / daily_target * 100) if daily_target > 0 else 0
        
        return {
            "success": True,
            "daily_target": daily_target,
            "realized_pnl": realized_pnl,
            "unrealized_pnl": unrealized_pnl,
            "total_progress": total_progress,
            "target_percent": round(target_percent, 1),
            "remaining_to_target": max(0, daily_target - total_progress),
            "closed_trades_today": len(closed_trades),
            "open_positions": len(open_trades),
            "expected_from_pending_opportunities": expected_from_opportunities,
            "on_track": target_percent >= 50 or (target_percent >= 0 and datetime.now().hour < 12)
        }
        
    except Exception as e:
        logger.error(f"Target progress calculation failed: {e}")
        return {
            "success": False,
            "error": str(e),
            "daily_target": OPPORTUNITIES_CACHE.get("total_target", 500.0)
        }
