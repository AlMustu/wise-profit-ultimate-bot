"""
Risk Management API Router
Provides position sizing, circuit breakers, exposure limits, and VaR calculations.
"""
from fastapi import APIRouter, HTTPException, Query, Depends
from typing import Optional, Dict, List
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
import math
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/risk", tags=["Risk Management"])


# ============================================
# RISK SETTINGS (In-memory, can be persisted to DB/config)
# ============================================

DEFAULT_RISK_SETTINGS = {
    # Position Sizing
    "sizing_method": "fixed_dollar",  # fixed_dollar, fixed_percent, kelly, optimal_f
    "fixed_amount": 100.0,
    "risk_percent": 1.0,  # 1% of portfolio per trade
    "max_position_size": 1000.0,  # Max $ per position
    "max_position_percent": 10.0,  # Max % of portfolio per position
    "initial_capital": 10000.0,   # STARTING CAPITAL FOR PNL CALC
    
    # Circuit Breakers
    "max_daily_loss": 500.0,  # $ loss to stop trading
    "max_daily_loss_percent": 5.0,  # % loss to stop trading
    "max_drawdown": 15.0,  # % max drawdown before pause
    "max_consecutive_losses": 5,  # Consecutive losing trades
    "cooldown_minutes": 60,  # Pause duration after trigger
    "auto_resume": False,  # Auto-resume or manual reset
    
    # Exposure Limits
    "max_per_asset": 20.0,  # Max % in any single asset
    "max_per_sector": 40.0,  # Max % in any sector (crypto/forex/stocks)
    "max_correlated_positions": 3,  # Max positions with correlation > threshold
    "correlation_threshold": 0.7,  # Correlation limit
    "max_open_positions": 10,  # Total max open positions
    
    # VaR Settings
    "var_confidence": 0.95,  # 95% confidence level
    "var_horizon_days": 1,  # 1-day VaR
}

# Circuit breaker state
CIRCUIT_BREAKER_STATE = {
    "triggered": False,
    "trigger_reason": None,
    "trigger_time": None,
    "daily_pnl": 0.0,
    "consecutive_losses": 0,
    "last_reset": datetime.utcnow().date()
}


# ============================================
# HELPER FUNCTIONS
# ============================================

def get_portfolio_value(db: Session) -> float:
    """Get total portfolio value from trades and balance."""
    try:
        from app.models.models import Trade
        # Get open positions value
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        positions_value = sum(t.entry_price * (t.quantity or 0) for t in open_trades)
        
        # Base capital from settings
        base_capital = DEFAULT_RISK_SETTINGS.get("initial_capital", 10000.0)
        
        # Get realized PnL
        closed_trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        realized_pnl = sum(t.pnl or 0 for t in closed_trades)
        
        return base_capital + realized_pnl + positions_value
    except:
        return 10000.0


def calculate_kelly(win_rate: float, avg_win: float, avg_loss: float) -> float:
    """Calculate Kelly Criterion position size."""
    if avg_loss == 0 or win_rate == 0:
        return 0.0
    
    win_loss_ratio = avg_win / abs(avg_loss)
    kelly = win_rate - ((1 - win_rate) / win_loss_ratio)
    
    # Half Kelly for safety
    return max(0, min(kelly * 0.5, 0.25))  # Cap at 25%


def get_trade_statistics(db: Session) -> Dict:
    """Get win rate, avg win, avg loss from historical trades."""
    try:
        from app.models.models import Trade
        closed_trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        
        if not closed_trades:
            return {"win_rate": 0.5, "avg_win": 100, "avg_loss": 100, "total_trades": 0}
        
        wins = [t.pnl for t in closed_trades if (t.pnl or 0) > 0]
        losses = [t.pnl for t in closed_trades if (t.pnl or 0) < 0]
        
        win_rate = len(wins) / len(closed_trades) if closed_trades else 0.5
        avg_win = sum(wins) / len(wins) if wins else 100
        avg_loss = sum(losses) / len(losses) if losses else -100
        
        return {
            "win_rate": win_rate,
            "avg_win": avg_win,
            "avg_loss": abs(avg_loss),
            "total_trades": len(closed_trades),
            "total_wins": len(wins),
            "total_losses": len(losses)
        }
    except:
        return {"win_rate": 0.5, "avg_win": 100, "avg_loss": 100, "total_trades": 0}


# ============================================
# SETTINGS ENDPOINTS
# ============================================

@router.get("/settings")
async def get_risk_settings():
    """Get current risk management settings from Persistent Config."""
    from app.core.settings_manager import settings as config_manager
    risk_config = config_manager.get("risk") or {}
    
    # Sync persistent config to runtime memory
    if risk_config:
        DEFAULT_RISK_SETTINGS["fixed_amount"] = float(risk_config.get("min_position_size", 100.0))
        DEFAULT_RISK_SETTINGS["risk_percent"] = float(risk_config.get("risk_per_trade", 1.0))
        DEFAULT_RISK_SETTINGS["max_daily_loss"] = float(risk_config.get("max_daily_loss", 500.0))
        DEFAULT_RISK_SETTINGS["initial_capital"] = float(risk_config.get("initial_capital", 10000.0))
        
        # Sync Circuit Breakers & Exposure
        DEFAULT_RISK_SETTINGS["max_drawdown"] = float(risk_config.get("max_drawdown", 15.0))
        DEFAULT_RISK_SETTINGS["max_consecutive_losses"] = int(risk_config.get("max_consecutive_losses", 5))
        DEFAULT_RISK_SETTINGS["cooldown_minutes"] = int(risk_config.get("cooldown_minutes", 60))
        DEFAULT_RISK_SETTINGS["auto_resume"] = bool(risk_config.get("auto_resume", False))
        
        DEFAULT_RISK_SETTINGS["max_per_asset"] = float(risk_config.get("max_per_asset", 20.0))
        DEFAULT_RISK_SETTINGS["max_per_sector"] = float(risk_config.get("max_per_sector", 40.0))
        DEFAULT_RISK_SETTINGS["max_open_positions"] = int(risk_config.get("max_open_positions", 10))
        DEFAULT_RISK_SETTINGS["max_correlated_positions"] = int(risk_config.get("max_correlated_positions", 3))
        DEFAULT_RISK_SETTINGS["correlation_threshold"] = float(risk_config.get("correlation_threshold", 0.7))
        
        DEFAULT_RISK_SETTINGS["sizing_method"] = str(risk_config.get("sizing_method", "fixed_dollar"))
        DEFAULT_RISK_SETTINGS["max_position_size"] = float(risk_config.get("max_position_size", 1000.0))
        DEFAULT_RISK_SETTINGS["max_position_percent"] = float(risk_config.get("max_position_percent", 10.0))
        DEFAULT_RISK_SETTINGS["max_daily_loss_percent"] = float(risk_config.get("max_daily_loss_percent", 5.0))

    return {
        "settings": DEFAULT_RISK_SETTINGS,
        "circuit_breaker_state": CIRCUIT_BREAKER_STATE,
        "last_updated": datetime.utcnow().isoformat()
    }


@router.put("/settings")
async def update_risk_settings(
    # Core
    initial_capital: Optional[float] = Query(default=None),
    
    # Position Sizing
    sizing_method: Optional[str] = Query(default=None),
    fixed_amount: Optional[float] = Query(default=None),
    risk_percent: Optional[float] = Query(default=None),
    max_position_size: Optional[float] = Query(default=None),
    max_position_percent: Optional[float] = Query(default=None),
    
    # Circuit Breakers
    max_daily_loss: Optional[float] = Query(default=None),
    max_daily_loss_percent: Optional[float] = Query(default=None),
    max_drawdown: Optional[float] = Query(default=None),
    max_consecutive_losses: Optional[int] = Query(default=None),
    cooldown_minutes: Optional[int] = Query(default=None),
    auto_resume: Optional[bool] = Query(default=None),
    
    # Exposure Limits
    max_per_asset: Optional[float] = Query(default=None),
    max_per_sector: Optional[float] = Query(default=None),
    max_correlated_positions: Optional[int] = Query(default=None),
    correlation_threshold: Optional[float] = Query(default=None),
    max_open_positions: Optional[int] = Query(default=None)
):
    """Update risk management settings and persist them."""
    updated = []
    
    # Update In-Memory Defaults
    if initial_capital is not None:
        DEFAULT_RISK_SETTINGS["initial_capital"] = max(initial_capital, 0.0)
        updated.append(f"initial_capital={initial_capital}")

    # Position Sizing
    if sizing_method and sizing_method in ["fixed_dollar", "fixed_percent", "kelly", "optimal_f"]:
        DEFAULT_RISK_SETTINGS["sizing_method"] = sizing_method
        updated.append(f"sizing_method={sizing_method}")
    if fixed_amount is not None:
        DEFAULT_RISK_SETTINGS["fixed_amount"] = fixed_amount
        updated.append(f"fixed_amount={fixed_amount}")
    if risk_percent is not None:
        DEFAULT_RISK_SETTINGS["risk_percent"] = min(max(risk_percent, 0.1), 10.0)
        updated.append(f"risk_percent={risk_percent}")
    if max_position_size is not None:
        DEFAULT_RISK_SETTINGS["max_position_size"] = max_position_size
        updated.append(f"max_position_size={max_position_size}")
    if max_position_percent is not None:
        DEFAULT_RISK_SETTINGS["max_position_percent"] = min(max(max_position_percent, 1), 100)
        updated.append(f"max_position_percent={max_position_percent}")
    
    # Update circuit breakers
    if max_daily_loss is not None:
        DEFAULT_RISK_SETTINGS["max_daily_loss"] = max_daily_loss
        updated.append(f"max_daily_loss={max_daily_loss}")
    if max_daily_loss_percent is not None:
        DEFAULT_RISK_SETTINGS["max_daily_loss_percent"] = max_daily_loss_percent
        updated.append(f"max_daily_loss_percent={max_daily_loss_percent}")
    if max_drawdown is not None:
        DEFAULT_RISK_SETTINGS["max_drawdown"] = min(max(max_drawdown, 1), 50)
        updated.append(f"max_drawdown={max_drawdown}")
    if max_consecutive_losses is not None:
        DEFAULT_RISK_SETTINGS["max_consecutive_losses"] = max(max_consecutive_losses, 1)
        updated.append(f"max_consecutive_losses={max_consecutive_losses}")
    if cooldown_minutes is not None:
        DEFAULT_RISK_SETTINGS["cooldown_minutes"] = max(cooldown_minutes, 0)
        updated.append(f"cooldown_minutes={cooldown_minutes}")
    if auto_resume is not None:
        DEFAULT_RISK_SETTINGS["auto_resume"] = auto_resume
        updated.append(f"auto_resume={auto_resume}")
    
    # Update exposure limits
    if max_per_asset is not None:
        DEFAULT_RISK_SETTINGS["max_per_asset"] = min(max(max_per_asset, 5), 100)
        updated.append(f"max_per_asset={max_per_asset}")
    if max_per_sector is not None:
        DEFAULT_RISK_SETTINGS["max_per_sector"] = min(max(max_per_sector, 10), 100)
        updated.append(f"max_per_sector={max_per_sector}")
    if max_correlated_positions is not None:
        DEFAULT_RISK_SETTINGS["max_correlated_positions"] = max(max_correlated_positions, 1)
        updated.append(f"max_correlated_positions={max_correlated_positions}")
    if correlation_threshold is not None:
        DEFAULT_RISK_SETTINGS["correlation_threshold"] = min(max(correlation_threshold, 0.5), 0.99)
        updated.append(f"correlation_threshold={correlation_threshold}")
    if max_open_positions is not None:
        DEFAULT_RISK_SETTINGS["max_open_positions"] = max(max_open_positions, 1)
        updated.append(f"max_open_positions={max_open_positions}")
    
    # === PERSIST TO CONFIG.JSON ===
    from app.core.settings_manager import settings as config_manager
    
    risk_update = {
        # Core
        "min_position_size": DEFAULT_RISK_SETTINGS["fixed_amount"],
        "risk_per_trade": DEFAULT_RISK_SETTINGS["risk_percent"],
        "max_daily_loss": DEFAULT_RISK_SETTINGS["max_daily_loss"],
        "initial_capital": DEFAULT_RISK_SETTINGS.get("initial_capital", 10000.0), # Persist Capital
        
        # New Persistent Fields
        "sizing_method": DEFAULT_RISK_SETTINGS["sizing_method"],
        "max_position_size": DEFAULT_RISK_SETTINGS["max_position_size"],
        "max_position_percent": DEFAULT_RISK_SETTINGS["max_position_percent"],
        "max_daily_loss_percent": DEFAULT_RISK_SETTINGS["max_daily_loss_percent"],
        "max_drawdown": DEFAULT_RISK_SETTINGS["max_drawdown"],
        "max_consecutive_losses": DEFAULT_RISK_SETTINGS["max_consecutive_losses"],
        "cooldown_minutes": DEFAULT_RISK_SETTINGS["cooldown_minutes"],
        "auto_resume": DEFAULT_RISK_SETTINGS["auto_resume"],
        "max_open_positions": DEFAULT_RISK_SETTINGS["max_open_positions"],
        "max_per_asset": DEFAULT_RISK_SETTINGS["max_per_asset"],
        "max_per_sector": DEFAULT_RISK_SETTINGS["max_per_sector"],
        "max_correlated_positions": DEFAULT_RISK_SETTINGS["max_correlated_positions"],
        "correlation_threshold": DEFAULT_RISK_SETTINGS["correlation_threshold"],
        
        # Maintain Legacy
        "take_profit_pct": 0.03,
        "stop_loss_pct": 0.015,
        "trailing_stop": True
    }
    
    # Update persistent store
    for k, v in risk_update.items():
        config_manager.update("risk", k, v)
    
    logger.info(f"Risk settings updated & persisted: {', '.join(updated)}")
    
    return {
        "success": True,
        "updated": updated,
        "settings": DEFAULT_RISK_SETTINGS
    }


# ============================================
# POSITION SIZING ENDPOINTS
# ============================================

@router.get("/position-size")
async def calculate_position_size(
    symbol: str,
    entry_price: float,
    stop_loss: Optional[float] = None
):
    """
    Calculate recommended position size based on current settings.
    """
    try:
        from app.models.database import get_db
        db = next(get_db())
        
        portfolio_value = get_portfolio_value(db)
        settings = DEFAULT_RISK_SETTINGS
        method = settings["sizing_method"]
        
        if method == "fixed_dollar":
            position_usd = settings["fixed_amount"]
            
        elif method == "fixed_percent":
            position_usd = portfolio_value * (settings["risk_percent"] / 100)
            
        elif method == "kelly":
            stats = get_trade_statistics(db)
            kelly_fraction = calculate_kelly(
                stats["win_rate"], 
                stats["avg_win"], 
                stats["avg_loss"]
            )
            position_usd = portfolio_value * kelly_fraction
            
        elif method == "optimal_f":
            # Optimal F based on risk per trade
            if stop_loss and entry_price and stop_loss != entry_price:
                risk_per_unit = abs(entry_price - stop_loss)
                risk_amount = portfolio_value * (settings["risk_percent"] / 100)
                position_usd = (risk_amount / risk_per_unit) * entry_price
            else:
                position_usd = settings["fixed_amount"]
        else:
            position_usd = settings["fixed_amount"]
        
        # Apply limits
        max_by_size = settings["max_position_size"]
        max_by_percent = portfolio_value * (settings["max_position_percent"] / 100)
        position_usd = min(position_usd, max_by_size, max_by_percent)
        
        # Calculate quantity
        quantity = position_usd / entry_price if entry_price > 0 else 0
        
        return {
            "symbol": symbol,
            "method": method,
            "recommended_position_usd": round(position_usd, 2),
            "quantity": round(quantity, 6),
            "entry_price": entry_price,
            "portfolio_value": round(portfolio_value, 2),
            "risk_percent": settings["risk_percent"],
            "limits_applied": {
                "max_position_size": max_by_size,
                "max_position_percent": max_by_percent
            }
        }
        
    except Exception as e:
        logger.error(f"Position size calculation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================
# CIRCUIT BREAKER ENDPOINTS
# ============================================

@router.get("/circuit-breaker/status")
async def get_circuit_breaker_status():
    """Get current circuit breaker status."""
    global CIRCUIT_BREAKER_STATE
    
    # Check if we need to reset daily PnL
    today = datetime.utcnow().date()
    if CIRCUIT_BREAKER_STATE["last_reset"] != today:
        CIRCUIT_BREAKER_STATE["daily_pnl"] = 0.0
        CIRCUIT_BREAKER_STATE["last_reset"] = today
        
        # Check auto-resume
        if DEFAULT_RISK_SETTINGS["auto_resume"]:
            CIRCUIT_BREAKER_STATE["triggered"] = False
            CIRCUIT_BREAKER_STATE["trigger_reason"] = None
    
    # Check cooldown expiry
    if CIRCUIT_BREAKER_STATE["triggered"] and CIRCUIT_BREAKER_STATE["trigger_time"]:
        cooldown = timedelta(minutes=DEFAULT_RISK_SETTINGS["cooldown_minutes"])
        if datetime.utcnow() > CIRCUIT_BREAKER_STATE["trigger_time"] + cooldown:
            if DEFAULT_RISK_SETTINGS["auto_resume"]:
                CIRCUIT_BREAKER_STATE["triggered"] = False
                CIRCUIT_BREAKER_STATE["trigger_reason"] = None
    
    return {
        "triggered": CIRCUIT_BREAKER_STATE["triggered"],
        "trigger_reason": CIRCUIT_BREAKER_STATE["trigger_reason"],
        "trigger_time": CIRCUIT_BREAKER_STATE["trigger_time"].isoformat() if CIRCUIT_BREAKER_STATE["trigger_time"] else None,
        "daily_pnl": CIRCUIT_BREAKER_STATE["daily_pnl"],
        "consecutive_losses": CIRCUIT_BREAKER_STATE["consecutive_losses"],
        "trading_allowed": not CIRCUIT_BREAKER_STATE["triggered"],
        "settings": {
            "max_daily_loss": DEFAULT_RISK_SETTINGS["max_daily_loss"],
            "max_consecutive_losses": DEFAULT_RISK_SETTINGS["max_consecutive_losses"],
            "cooldown_minutes": DEFAULT_RISK_SETTINGS["cooldown_minutes"],
            "auto_resume": DEFAULT_RISK_SETTINGS["auto_resume"]
        }
    }


@router.post("/circuit-breaker/record-trade")
async def record_trade_for_circuit_breaker(
    pnl: float,
    is_win: bool
):
    """Record a closed trade for circuit breaker monitoring."""
    global CIRCUIT_BREAKER_STATE
    
    # Reset if new day
    today = datetime.utcnow().date()
    if CIRCUIT_BREAKER_STATE["last_reset"] != today:
        CIRCUIT_BREAKER_STATE["daily_pnl"] = 0.0
        CIRCUIT_BREAKER_STATE["consecutive_losses"] = 0
        CIRCUIT_BREAKER_STATE["last_reset"] = today
    
    # Update daily PnL
    CIRCUIT_BREAKER_STATE["daily_pnl"] += pnl
    
    # Update consecutive losses
    if is_win:
        CIRCUIT_BREAKER_STATE["consecutive_losses"] = 0
    else:
        CIRCUIT_BREAKER_STATE["consecutive_losses"] += 1
    
    # Check triggers
    trigger_reasons = []
    
    # Daily loss limit
    if CIRCUIT_BREAKER_STATE["daily_pnl"] <= -DEFAULT_RISK_SETTINGS["max_daily_loss"]:
        trigger_reasons.append(f"Daily loss limit hit: ${abs(CIRCUIT_BREAKER_STATE['daily_pnl']):.2f}")
    
    # Consecutive losses
    if CIRCUIT_BREAKER_STATE["consecutive_losses"] >= DEFAULT_RISK_SETTINGS["max_consecutive_losses"]:
        trigger_reasons.append(f"Max consecutive losses: {CIRCUIT_BREAKER_STATE['consecutive_losses']}")
    
    if trigger_reasons:
        CIRCUIT_BREAKER_STATE["triggered"] = True
        CIRCUIT_BREAKER_STATE["trigger_reason"] = "; ".join(trigger_reasons)
        CIRCUIT_BREAKER_STATE["trigger_time"] = datetime.utcnow()
        logger.warning(f"Circuit breaker triggered: {CIRCUIT_BREAKER_STATE['trigger_reason']}")
    
    return {
        "recorded": True,
        "pnl": pnl,
        "daily_pnl": CIRCUIT_BREAKER_STATE["daily_pnl"],
        "consecutive_losses": CIRCUIT_BREAKER_STATE["consecutive_losses"],
        "circuit_breaker_triggered": CIRCUIT_BREAKER_STATE["triggered"],
        "trigger_reason": CIRCUIT_BREAKER_STATE["trigger_reason"]
    }


@router.post("/circuit-breaker/reset")
async def reset_circuit_breaker():
    """Manually reset the circuit breaker."""
    global CIRCUIT_BREAKER_STATE
    
    CIRCUIT_BREAKER_STATE["triggered"] = False
    CIRCUIT_BREAKER_STATE["trigger_reason"] = None
    CIRCUIT_BREAKER_STATE["trigger_time"] = None
    CIRCUIT_BREAKER_STATE["consecutive_losses"] = 0
    # Note: Don't reset daily_pnl - that's factual data
    
    logger.info("Circuit breaker manually reset")
    
    return {
        "success": True,
        "message": "Circuit breaker reset",
        "state": CIRCUIT_BREAKER_STATE
    }


# ============================================
# EXPOSURE LIMITS ENDPOINTS
# ============================================

@router.get("/exposure")
async def get_current_exposure():
    """Get current portfolio exposure by asset and sector."""
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        portfolio_value = get_portfolio_value(db)
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        
        # Calculate per-asset exposure
        asset_exposure = {}
        sector_exposure = {"CRYPTO": 0, "FOREX": 0, "STOCKS": 0, "OTHER": 0}
        
        for trade in open_trades:
            position_value = trade.entry_price * (trade.quantity or 0)
            exposure_pct = (position_value / portfolio_value * 100) if portfolio_value > 0 else 0
            
            # Asset exposure
            if trade.symbol not in asset_exposure:
                asset_exposure[trade.symbol] = {"value": 0, "percent": 0, "positions": 0}
            asset_exposure[trade.symbol]["value"] += position_value
            asset_exposure[trade.symbol]["percent"] += exposure_pct
            asset_exposure[trade.symbol]["positions"] += 1
            
            # Sector exposure (simple classification)
            symbol_upper = trade.symbol.upper()
            if any(c in symbol_upper for c in ["BTC", "ETH", "USDT", "SOL", "ADA", "XRP"]):
                sector_exposure["CRYPTO"] += exposure_pct
            elif any(c in symbol_upper for c in ["USD", "EUR", "GBP", "JPY", "XAU", "XAG"]):
                sector_exposure["FOREX"] += exposure_pct
            elif any(c in symbol_upper for c in ["AAPL", "GOOGL", "MSFT", "AMZN", "TSLA"]):
                sector_exposure["STOCKS"] += exposure_pct
            else:
                sector_exposure["OTHER"] += exposure_pct
        
        # Check limit breaches
        breaches = []
        settings = DEFAULT_RISK_SETTINGS
        
        for symbol, data in asset_exposure.items():
            if data["percent"] > settings["max_per_asset"]:
                breaches.append(f"{symbol}: {data['percent']:.1f}% > {settings['max_per_asset']}% limit")
        
        for sector, pct in sector_exposure.items():
            if pct > settings["max_per_sector"]:
                breaches.append(f"{sector}: {pct:.1f}% > {settings['max_per_sector']}% limit")
        
        if len(open_trades) > settings["max_open_positions"]:
            breaches.append(f"Open positions: {len(open_trades)} > {settings['max_open_positions']} limit")
        
        return {
            "portfolio_value": round(portfolio_value, 2),
            "open_positions": len(open_trades),
            "asset_exposure": asset_exposure,
            "sector_exposure": {k: round(v, 2) for k, v in sector_exposure.items()},
            "breaches": breaches,
            "within_limits": len(breaches) == 0,
            "limits": {
                "max_per_asset": settings["max_per_asset"],
                "max_per_sector": settings["max_per_sector"],
                "max_open_positions": settings["max_open_positions"]
            }
        }
        
    except Exception as e:
        logger.error(f"Exposure calculation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================
# VALUE AT RISK (VaR) ENDPOINTS
# ============================================

@router.get("/var")
async def calculate_var():
    """
    Calculate Value at Risk using historical simulation.
    """
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        import numpy as np
        
        db = next(get_db())
        portfolio_value = get_portfolio_value(db)
        
        # Get historical returns from closed trades
        closed_trades = db.query(Trade).filter(Trade.status == "CLOSED").order_by(Trade.exit_time.desc()).limit(100).all()
        
        if len(closed_trades) < 10:
            return {
                "has_data": False,
                "message": "Need at least 10 closed trades for VaR calculation",
                "portfolio_value": round(portfolio_value, 2)
            }
        
        # Calculate returns
        returns = []
        for trade in closed_trades:
            if trade.pnl is not None and trade.entry_price and trade.quantity:
                position_value = trade.entry_price * trade.quantity
                if position_value > 0:
                    ret = trade.pnl / position_value
                    returns.append(ret)
        
        if len(returns) < 10:
            return {
                "has_data": False,
                "message": "Insufficient return data",
                "portfolio_value": round(portfolio_value, 2)
            }
        
        returns = np.array(returns)
        confidence = DEFAULT_RISK_SETTINGS["var_confidence"]
        
        # Historical VaR
        var_percentile = np.percentile(returns, (1 - confidence) * 100)
        var_dollar = abs(var_percentile * portfolio_value)
        
        # Parametric VaR (assuming normal distribution)
        from scipy import stats
        mean_return = np.mean(returns)
        std_return = np.std(returns)
        z_score = stats.norm.ppf(1 - confidence)
        parametric_var = abs((mean_return + z_score * std_return) * portfolio_value)
        
        # Expected Shortfall (CVaR)
        tail_returns = returns[returns <= var_percentile]
        cvar = abs(np.mean(tail_returns) * portfolio_value) if len(tail_returns) > 0 else var_dollar
        
        return {
            "has_data": True,
            "portfolio_value": round(portfolio_value, 2),
            "confidence_level": confidence,
            "horizon_days": DEFAULT_RISK_SETTINGS["var_horizon_days"],
            "historical_var": round(var_dollar, 2),
            "parametric_var": round(parametric_var, 2),
            "conditional_var_cvar": round(cvar, 2),
            "var_percent": round(abs(var_percentile) * 100, 2),
            "interpretation": f"With {confidence*100:.0f}% confidence, max daily loss is ${var_dollar:.2f}",
            "sample_size": len(returns),
            "mean_return": round(mean_return * 100, 2),
            "return_volatility": round(std_return * 100, 2)
        }
        
    except Exception as e:
        logger.error(f"VaR calculation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ============================================
# PRE-TRADE RISK CHECK
# ============================================

@router.post("/check-trade")
async def pre_trade_risk_check(
    symbol: str,
    side: str,
    size_usd: float
):
    """
    Comprehensive risk check before placing a trade.
    Returns whether trade is allowed and any warnings.
    """
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        
        checks = []
        warnings = []
        blocked = False
        
        # 1. Circuit Breaker Check
        if CIRCUIT_BREAKER_STATE["triggered"]:
            checks.append({"check": "Circuit Breaker", "status": "BLOCKED", "reason": CIRCUIT_BREAKER_STATE["trigger_reason"]})
            blocked = True
        else:
            checks.append({"check": "Circuit Breaker", "status": "OK"})
        
        # 2. Position Size Check
        settings = DEFAULT_RISK_SETTINGS
        if size_usd > settings["max_position_size"]:
            checks.append({"check": "Position Size", "status": "WARNING", "reason": f"${size_usd} > max ${settings['max_position_size']}"})
            warnings.append("Position size exceeds limit")
        else:
            checks.append({"check": "Position Size", "status": "OK"})
        
        # 3. Open Positions Check
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        if len(open_trades) >= settings["max_open_positions"]:
            checks.append({"check": "Max Positions", "status": "BLOCKED", "reason": f"{len(open_trades)} >= {settings['max_open_positions']}"})
            blocked = True
        else:
            checks.append({"check": "Max Positions", "status": "OK", "current": len(open_trades), "max": settings["max_open_positions"]})
        
        # 4. Duplicate Position Check
        existing_position = next((t for t in open_trades if t.symbol == symbol), None)
        if existing_position:
            checks.append({"check": "Duplicate Position", "status": "WARNING", "reason": f"Already have open position in {symbol}"})
            warnings.append(f"Existing {symbol} position")
        else:
            checks.append({"check": "Duplicate Position", "status": "OK"})
        
        # 5. Exposure Check
        portfolio_value = get_portfolio_value(db)
        exposure_pct = (size_usd / portfolio_value * 100) if portfolio_value > 0 else 0
        if exposure_pct > settings["max_per_asset"]:
            checks.append({"check": "Exposure Limit", "status": "WARNING", "reason": f"{exposure_pct:.1f}% > {settings['max_per_asset']}%"})
            warnings.append("Exposure limit exceeded")
        else:
            checks.append({"check": "Exposure Limit", "status": "OK"})
        
        return {
            "symbol": symbol,
            "side": side,
            "size_usd": size_usd,
            "allowed": not blocked,
            "blocked": blocked,
            "warnings": warnings,
            "checks": checks,
            "recommendation": "PROCEED" if not blocked and len(warnings) == 0 else "REVIEW" if not blocked else "BLOCKED"
        }
        
    except Exception as e:
        logger.error(f"Pre-trade risk check failed: {e}")
        return {
            "symbol": symbol,
            "allowed": True,  # Fail-open for now
            "error": str(e),
            "warning": "Risk check failed, proceeding with caution"
        }

# ============================================
# INSTITUTIONAL CIRCUIT BREAKER ENDPOINTS
# ============================================

@router.get("/circuit-breaker/status")
async def get_circuit_breaker_status():
    """
    Get comprehensive circuit breaker status from institutional module.
    """
    try:
        from app.engine.institutional.circuit_breaker import circuit_breaker
        
        return {
            "success": True,
            "status": circuit_breaker.get_status(),
            "legacy_state": CIRCUIT_BREAKER_STATE  # Include legacy for compatibility
        }
    except ImportError:
        # Fallback to legacy circuit breaker
        return {
            "success": True,
            "status": {
                "is_halted": CIRCUIT_BREAKER_STATE["triggered"],
                "halt_reason": CIRCUIT_BREAKER_STATE.get("trigger_reason"),
                "halted_at": CIRCUIT_BREAKER_STATE.get("triggered_at"),
                "trading_allowed": not CIRCUIT_BREAKER_STATE["triggered"]
            },
            "legacy_mode": True
        }


@router.post("/circuit-breaker/halt")
async def halt_trading(reason: str = "Manual halt requested"):
    """
    Manually halt all trading via circuit breaker.
    """
    try:
        from app.engine.institutional.circuit_breaker import circuit_breaker
        
        circuit_breaker.manual_halt(reason)
        
        # Sync with legacy state
        CIRCUIT_BREAKER_STATE["triggered"] = True
        CIRCUIT_BREAKER_STATE["trigger_reason"] = reason
        CIRCUIT_BREAKER_STATE["triggered_at"] = datetime.now().isoformat()
        
        logger.warning(f"Trading manually halted: {reason}")
        
        return {
            "success": True,
            "message": "Trading halted",
            "reason": reason,
            "status": circuit_breaker.get_status()
        }
    except ImportError:
        CIRCUIT_BREAKER_STATE["triggered"] = True
        CIRCUIT_BREAKER_STATE["trigger_reason"] = reason
        CIRCUIT_BREAKER_STATE["triggered_at"] = datetime.now().isoformat()
        
        return {
            "success": True,
            "message": "Trading halted (legacy mode)",
            "reason": reason
        }


@router.post("/circuit-breaker/resume")
async def resume_trading():
    """
    Resume trading after manual review.
    """
    try:
        from app.engine.institutional.circuit_breaker import circuit_breaker
        
        success = circuit_breaker.resume()
        
        if success:
            # Sync with legacy state
            CIRCUIT_BREAKER_STATE["triggered"] = False
            CIRCUIT_BREAKER_STATE["trigger_reason"] = None
            CIRCUIT_BREAKER_STATE["triggered_at"] = None
            
            logger.info("Trading resumed")
            
        return {
            "success": success,
            "message": "Trading resumed" if success else "Cannot resume - conditions not met",
            "status": circuit_breaker.get_status()
        }
    except ImportError:
        CIRCUIT_BREAKER_STATE["triggered"] = False
        CIRCUIT_BREAKER_STATE["trigger_reason"] = None
        
        return {
            "success": True,
            "message": "Trading resumed (legacy mode)"
        }


@router.post("/circuit-breaker/record-trade")
async def record_trade_for_breaker(
    pnl: float,
    pnl_percent: float,
    symbol: str = "UNKNOWN"
):
    """
    Record trade result for circuit breaker monitoring.
    Called after each trade closes.
    """
    try:
        from app.engine.institutional.circuit_breaker import circuit_breaker
        
        was_halted_before = circuit_breaker.is_halted
        circuit_breaker.record_trade_result(pnl, pnl_percent, symbol)
        halted_now = circuit_breaker.is_halted
        
        if halted_now and not was_halted_before:
            # Sync with legacy
            CIRCUIT_BREAKER_STATE["triggered"] = True
            status = circuit_breaker.get_status()
            CIRCUIT_BREAKER_STATE["trigger_reason"] = status.get("halt_reason")
            
        return {
            "success": True,
            "pnl_recorded": pnl,
            "was_halted": was_halted_before,
            "is_halted": halted_now,
            "triggered_halt": halted_now and not was_halted_before
        }
    except ImportError:
        return {"success": True, "legacy_mode": True, "message": "No advanced circuit breaker"}


@router.get("/circuit-breaker/metrics")
async def get_circuit_breaker_metrics():
    """
    Get detailed metrics from circuit breaker for dashboard.
    """
    try:
        from app.engine.institutional.circuit_breaker import circuit_breaker
        
        status = circuit_breaker.get_status()
        
        return {
            "success": True,
            "metrics": {
                "daily_pnl": status["metrics"]["daily_pnl"],
                "daily_pnl_percent": status["metrics"]["daily_pnl_percent"],
                "max_drawdown": status["metrics"]["max_drawdown"],
                "consecutive_losses": status["metrics"]["consecutive_losses"],
                "total_trades_today": status["metrics"]["total_trades_today"],
                "winning_trades": status["metrics"]["winning_trades"],
                "losing_trades": status["metrics"]["losing_trades"],
                "win_rate": status["metrics"]["winning_trades"] / max(status["metrics"]["total_trades_today"], 1) * 100
            },
            "limits": {
                "max_daily_loss_pct": status["limits"]["max_daily_loss_pct"],
                "max_drawdown_pct": status["limits"]["max_drawdown_pct"],
                "max_consecutive_losses": status["limits"]["max_consecutive_losses"]
            },
            "trading_allowed": status["trading_allowed"],
            "is_halted": status["is_halted"]
        }
    except ImportError:
        return {
            "success": True,
            "legacy_mode": True,
            "is_halted": CIRCUIT_BREAKER_STATE["triggered"],
            "metrics": {"message": "Install institutional circuit breaker for full metrics"}
        }