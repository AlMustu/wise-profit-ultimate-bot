from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Dict, Any
from datetime import datetime

from app.engine.institutional.wealth_manager import wealth_manager
from app.models.database import get_db
from sqlalchemy.orm import Session

router = APIRouter()

class TargetUpdate(BaseModel):
    annual_target: float


def _enrich_goal(tf: str, goal: dict) -> dict:
    """Add computed fields the frontend needs (progress %, time %, pace status)."""
    target = goal.get("target", 1)
    current = goal.get("current", 0)
    start = goal.get("start_date", "")
    end = goal.get("end_date", "")
    progress_pct = round(min((current / target) * 100, 999) if target else 0, 2)

    # Time elapsed
    try:
        s = datetime.fromisoformat(start)
        e = datetime.fromisoformat(end)
        total = (e - s).total_seconds()
        elapsed = (datetime.now() - s).total_seconds()
        time_pct = round(min(max(elapsed / total * 100, 0), 100), 2) if total > 0 else 0
    except Exception:
        time_pct = 0.0

    # Pace: is PnL progress ahead or behind time
    pace = "on_track"
    if progress_pct < 0:
        pace = "drawdown"
    elif time_pct > 0 and progress_pct / max(time_pct, 0.01) < 0.5:
        pace = "behind"
    elif time_pct > 0 and progress_pct / max(time_pct, 0.01) > 1.2:
        pace = "ahead"

    return {
        **goal,
        "timeframe": tf,
        "progress_pct": progress_pct,
        "time_pct": time_pct,
        "pace": pace,
    }


@router.get("/wealth/status")
async def get_wealth_status():
    """Returns enriched status of all Multi-Timeframe Goals."""
    raw = wealth_manager.get_status()
    return {tf: _enrich_goal(tf, g) for tf, g in raw.items()}


@router.get("/wealth/mode")
async def get_wealth_mode():
    """Returns the current Aggression Mode (Growth vs Predator vs Recovery)."""
    return wealth_manager.get_aggression_metrics()


@router.get("/wealth/summary")
async def get_wealth_summary():
    """Single call returning status + mode + computed stats for the dashboard."""
    raw = wealth_manager.get_status()
    goals = {tf: _enrich_goal(tf, g) for tf, g in raw.items()}
    mode = wealth_manager.get_aggression_metrics()
    annual = goals.get("annual", {})
    return {
        "goals": goals,
        "mode": mode,
        "annual_target": annual.get("target", 0),
        "annual_current": annual.get("current", 0),
        "annual_progress_pct": annual.get("progress_pct", 0),
        "total_timeframes": len(goals),
    }


@router.post("/wealth/target")
async def set_wealth_target(payload: TargetUpdate):
    """Updates the Annual Goal and recalculates sub-goals."""
    if payload.annual_target <= 0:
        raise HTTPException(status_code=400, detail="Annual target must be positive")
    wealth_manager.set_annual_goal(payload.annual_target)
    raw = wealth_manager.get_status()
    return {"status": "success", "new_goals": {tf: _enrich_goal(tf, g) for tf, g in raw.items()}}


@router.post("/wealth/sync")
async def sync_wealth_db(db: Session = Depends(get_db)):
    """Forces reconciliation with the Trade Database."""
    wealth_manager.sync_from_db(db)
    return {"status": "success", "message": "Wealth Manager synced with Ledger."}
