"""
Advanced Order Execution API
Provides partial take profit, advanced order types, TWAP/VWAP, and order scheduling.
"""
from fastapi import APIRouter, HTTPException, Query, BackgroundTasks
from typing import Optional, Dict, List
from datetime import datetime, timedelta
from pydantic import BaseModel
import asyncio
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/orders", tags=["Order Execution"])


# ============================================
# ORDER MODELS
# ============================================

class PartialTPConfig(BaseModel):
    """Partial Take Profit configuration"""
    tp1_percent: float = 50  # Close 50% at TP1
    tp1_target: float = 2.0  # 2% profit for TP1
    tp2_percent: float = 30  # Close 30% at TP2
    tp2_target: float = 4.0  # 4% profit for TP2
    tp3_percent: float = 20  # Close remaining at TP3
    tp3_target: float = 6.0  # 6% profit for TP3
    move_sl_to_breakeven: bool = True  # After TP1
    move_sl_to_tp1: bool = False  # After TP2


class TWAPConfig(BaseModel):
    """Time-Weighted Average Price execution config"""
    total_size_usd: float
    duration_minutes: int = 30
    num_slices: int = 6
    randomize_timing: bool = True
    randomize_amount: bool = True  # +/- 10%


class ScheduledOrder(BaseModel):
    """Scheduled order configuration"""
    symbol: str
    side: str  # BUY or SELL
    size_usd: float
    execute_at: datetime
    order_type: str = "market"  # market, limit
    limit_price: Optional[float] = None
    stop_loss_pct: float = 0.02
    take_profit_pct: float = 0.04


# ============================================
# IN-MEMORY STORAGE (Would use DB in production)
# ============================================

# Partial TP settings per trade
PARTIAL_TP_SETTINGS = {}  # trade_id -> PartialTPConfig

# Active TWAP orders
ACTIVE_TWAP_ORDERS = {}  # order_id -> TWAPConfig + state

# Scheduled orders
SCHEDULED_ORDERS = {}  # order_id -> ScheduledOrder

# Order execution history
ORDER_HISTORY = []


# ============================================
# PARTIAL TAKE PROFIT ENDPOINTS
# ============================================

@router.get("/partial-tp/settings")
async def get_partial_tp_settings():
    """Get default partial TP settings."""
    return {
        "default": {
            "tp1_percent": 50,
            "tp1_target": 2.0,
            "tp2_percent": 30,
            "tp2_target": 4.0,
            "tp3_percent": 20,
            "tp3_target": 6.0,
            "move_sl_to_breakeven": True,
            "move_sl_to_tp1": False
        },
        "active_configs": len(PARTIAL_TP_SETTINGS)
    }


@router.post("/partial-tp/configure/{trade_id}")
async def configure_partial_tp(
    trade_id: int,
    tp1_percent: float = Query(default=50, ge=0, le=100),
    tp1_target: float = Query(default=2.0, ge=0.1),
    tp2_percent: float = Query(default=30, ge=0, le=100),
    tp2_target: float = Query(default=4.0, ge=0.1),
    tp3_percent: float = Query(default=20, ge=0, le=100),
    tp3_target: float = Query(default=6.0, ge=0.1),
    move_sl_to_breakeven: bool = Query(default=True)
):
    """Configure partial take profit for a specific trade."""
    # Validate percentages sum to 100 (or less if user wants to keep some)
    total_pct = tp1_percent + tp2_percent + tp3_percent
    if total_pct > 100:
        raise HTTPException(status_code=400, detail="TP percentages cannot exceed 100%")
    
    config = PartialTPConfig(
        tp1_percent=tp1_percent,
        tp1_target=tp1_target,
        tp2_percent=tp2_percent,
        tp2_target=tp2_target,
        tp3_percent=tp3_percent,
        tp3_target=tp3_target,
        move_sl_to_breakeven=move_sl_to_breakeven
    )
    
    PARTIAL_TP_SETTINGS[trade_id] = {
        "config": config.dict(),
        "created_at": datetime.utcnow().isoformat(),
        "tp1_hit": False,
        "tp2_hit": False,
        "tp3_hit": False,
        "closed_percent": 0
    }
    
    logger.info(f"Partial TP configured for trade {trade_id}: {config.dict()}")
    
    return {
        "success": True,
        "trade_id": trade_id,
        "config": config.dict(),
        "message": f"Partial TP configured: {tp1_percent}% at +{tp1_target}%, {tp2_percent}% at +{tp2_target}%, {tp3_percent}% at +{tp3_target}%"
    }


@router.post("/partial-tp/check/{trade_id}")
async def check_partial_tp(
    trade_id: int,
    current_price: float,
    entry_price: float,
    side: str,
    quantity: float
):
    """
    Check if any partial TP levels are hit and return action to take.
    Called by the trade monitor worker.
    """
    if trade_id not in PARTIAL_TP_SETTINGS:
        return {"action": "none", "message": "No partial TP configured"}
    
    settings = PARTIAL_TP_SETTINGS[trade_id]
    config = settings["config"]
    
    # Calculate current profit percentage
    if side.upper() == "BUY":
        profit_pct = ((current_price - entry_price) / entry_price) * 100
    else:
        profit_pct = ((entry_price - current_price) / entry_price) * 100
    
    actions = []
    
    # Check TP1
    if not settings["tp1_hit"] and profit_pct >= config["tp1_target"]:
        close_qty = quantity * (config["tp1_percent"] / 100)
        settings["tp1_hit"] = True
        settings["closed_percent"] += config["tp1_percent"]
        actions.append({
            "action": "partial_close",
            "level": "TP1",
            "close_quantity": close_qty,
            "at_price": current_price,
            "profit_pct": profit_pct,
            "move_sl_to_breakeven": config["move_sl_to_breakeven"]
        })
    
    # Check TP2
    elif settings["tp1_hit"] and not settings["tp2_hit"] and profit_pct >= config["tp2_target"]:
        remaining_qty = quantity * (1 - settings["closed_percent"] / 100)
        close_qty = quantity * (config["tp2_percent"] / 100)
        settings["tp2_hit"] = True
        settings["closed_percent"] += config["tp2_percent"]
        actions.append({
            "action": "partial_close",
            "level": "TP2",
            "close_quantity": min(close_qty, remaining_qty),
            "at_price": current_price,
            "profit_pct": profit_pct
        })
    
    # Check TP3
    elif settings["tp2_hit"] and not settings["tp3_hit"] and profit_pct >= config["tp3_target"]:
        remaining_qty = quantity * (1 - settings["closed_percent"] / 100)
        settings["tp3_hit"] = True
        settings["closed_percent"] = 100
        actions.append({
            "action": "close_remaining",
            "level": "TP3",
            "close_quantity": remaining_qty,
            "at_price": current_price,
            "profit_pct": profit_pct
        })
    
    if actions:
        PARTIAL_TP_SETTINGS[trade_id] = settings
        return {"actions": actions, "settings": settings}
    
    return {
        "action": "hold",
        "current_profit_pct": round(profit_pct, 2),
        "next_tp_target": config["tp1_target"] if not settings["tp1_hit"] else 
                          config["tp2_target"] if not settings["tp2_hit"] else 
                          config["tp3_target"]
    }


# ============================================
# ADVANCED ORDER TYPES
# ============================================

@router.post("/limit")
async def create_limit_order(
    symbol: str,
    side: str,
    size_usd: float,
    limit_price: float,
    stop_loss_pct: float = 0.02,
    take_profit_pct: float = 0.04,
    time_in_force: str = "GTC"  # GTC, IOC, FOK
):
    """Create a limit order that executes when price reaches limit_price."""
    order_id = f"LMT-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
    
    order = {
        "order_id": order_id,
        "type": "LIMIT",
        "symbol": symbol,
        "side": side.upper(),
        "size_usd": size_usd,
        "limit_price": limit_price,
        "stop_loss_pct": stop_loss_pct,
        "take_profit_pct": take_profit_pct,
        "time_in_force": time_in_force,
        "status": "PENDING",
        "created_at": datetime.utcnow().isoformat()
    }
    
    ORDER_HISTORY.append(order)
    
    logger.info(f"Limit order created: {order_id} - {side} {symbol} @ {limit_price}")
    
    return {
        "success": True,
        "order": order,
        "message": f"Limit order placed: {side} {symbol} when price reaches ${limit_price}"
    }


@router.post("/stop")
async def create_stop_order(
    symbol: str,
    side: str,
    size_usd: float,
    stop_price: float,
    stop_loss_pct: float = 0.02,
    take_profit_pct: float = 0.04
):
    """Create a stop order that triggers when price reaches stop_price."""
    order_id = f"STP-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
    
    order = {
        "order_id": order_id,
        "type": "STOP",
        "symbol": symbol,
        "side": side.upper(),
        "size_usd": size_usd,
        "stop_price": stop_price,
        "stop_loss_pct": stop_loss_pct,
        "take_profit_pct": take_profit_pct,
        "status": "PENDING",
        "created_at": datetime.utcnow().isoformat()
    }
    
    ORDER_HISTORY.append(order)
    
    return {
        "success": True,
        "order": order,
        "message": f"Stop order placed: {side} {symbol} when price reaches ${stop_price}"
    }


@router.post("/bracket")
async def create_bracket_order(
    symbol: str,
    side: str,
    size_usd: float,
    entry_price: Optional[float] = None,  # None = market order
    stop_loss: Optional[float] = None,
    take_profit: Optional[float] = None,
    stop_loss_pct: float = 0.02,
    take_profit_pct: float = 0.04
):
    """
    Create a bracket order: Entry + Stop Loss + Take Profit as a single unit.
    If entry_price is None, enters at market.
    """
    order_id = f"BKT-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
    
    # If no explicit SL/TP, calculate from percentages
    # (Would need current price for market orders)
    
    order = {
        "order_id": order_id,
        "type": "BRACKET",
        "symbol": symbol,
        "side": side.upper(),
        "size_usd": size_usd,
        "entry_price": entry_price,
        "entry_type": "LIMIT" if entry_price else "MARKET",
        "stop_loss": stop_loss,
        "stop_loss_pct": stop_loss_pct,
        "take_profit": take_profit,
        "take_profit_pct": take_profit_pct,
        "status": "PENDING",
        "created_at": datetime.utcnow().isoformat()
    }
    
    ORDER_HISTORY.append(order)
    
    return {
        "success": True,
        "order": order,
        "message": f"Bracket order placed: {side} {symbol} with SL/TP attached"
    }


@router.post("/oco")
async def create_oco_order(
    symbol: str,
    size_usd: float,
    buy_limit_price: float,
    sell_stop_price: float,
    stop_loss_pct: float = 0.02,
    take_profit_pct: float = 0.04
):
    """
    Create OCO (One-Cancels-Other) order.
    If buy_limit is hit, cancel sell_stop and vice versa.
    """
    order_id = f"OCO-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
    
    order = {
        "order_id": order_id,
        "type": "OCO",
        "symbol": symbol,
        "size_usd": size_usd,
        "leg1": {
            "type": "LIMIT",
            "side": "BUY",
            "price": buy_limit_price
        },
        "leg2": {
            "type": "STOP",
            "side": "SELL",
            "price": sell_stop_price
        },
        "stop_loss_pct": stop_loss_pct,
        "take_profit_pct": take_profit_pct,
        "status": "PENDING",
        "active_leg": None,
        "created_at": datetime.utcnow().isoformat()
    }
    
    ORDER_HISTORY.append(order)
    
    return {
        "success": True,
        "order": order,
        "message": f"OCO order placed: BUY @ {buy_limit_price} or SELL @ {sell_stop_price}"
    }


# ============================================
# TWAP/VWAP EXECUTION
# ============================================

@router.post("/twap")
async def create_twap_order(
    background_tasks: BackgroundTasks,
    symbol: str,
    side: str,
    total_size_usd: float,
    duration_minutes: int = 30,
    num_slices: int = 6,
    randomize: bool = True
):
    """
    Create a TWAP (Time-Weighted Average Price) order.
    Splits the order into smaller slices executed over time.
    """
    order_id = f"TWAP-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
    
    slice_interval = duration_minutes / num_slices
    slice_size = total_size_usd / num_slices
    
    order = {
        "order_id": order_id,
        "type": "TWAP",
        "symbol": symbol,
        "side": side.upper(),
        "total_size_usd": total_size_usd,
        "duration_minutes": duration_minutes,
        "num_slices": num_slices,
        "slice_size": slice_size,
        "slice_interval_minutes": slice_interval,
        "randomize": randomize,
        "status": "ACTIVE",
        "slices_executed": 0,
        "total_filled": 0,
        "avg_price": 0,
        "created_at": datetime.utcnow().isoformat(),
        "scheduled_completition": (datetime.utcnow() + timedelta(minutes=duration_minutes)).isoformat()
    }
    
    ACTIVE_TWAP_ORDERS[order_id] = order
    ORDER_HISTORY.append(order)
    
    # Start TWAP execution in background
    background_tasks.add_task(execute_twap_order, order_id)
    
    return {
        "success": True,
        "order": order,
        "message": f"TWAP order started: {num_slices} slices of ${slice_size:.2f} over {duration_minutes} minutes"
    }


async def execute_twap_order(order_id: str):
    """Background task to execute TWAP order."""
    if order_id not in ACTIVE_TWAP_ORDERS:
        return
    
    order = ACTIVE_TWAP_ORDERS[order_id]
    import random
    from app.engine.crypto_exchange import crypto_service
    
    for i in range(order["num_slices"]):
        if order_id not in ACTIVE_TWAP_ORDERS:
            break  # Order was cancelled
        
        # Calculate slice size with optional randomization
        slice_size = order["slice_size"]
        if order["randomize"]:
            slice_size *= random.uniform(0.9, 1.1)
        
        # Execute the slice
        try:
            # Fetch real price from exchange
            symbol = order.get("symbol", "BTC/USDT")
            try:
                exec_price = await crypto_service.get_current_price(symbol)
                if exec_price <= 0:
                    exec_price = 100.0  # Fallback
            except Exception:
                exec_price = 100.0  # Fallback
            
            order["slices_executed"] += 1
            order["total_filled"] += slice_size
            
            # Update average price
            if order["avg_price"] == 0:
                order["avg_price"] = exec_price
            else:
                order["avg_price"] = (order["avg_price"] + exec_price) / 2
            
            logger.info(f"TWAP {order_id} slice {i+1}/{order['num_slices']} executed: ${slice_size:.2f} @ {exec_price:.2f}")
            
        except Exception as e:
            logger.error(f"TWAP slice execution failed: {e}")
        
        # Wait for next slice (with optional randomization)
        wait_time = order["slice_interval_minutes"] * 60
        if order["randomize"]:
            wait_time *= random.uniform(0.8, 1.2)
        
        if i < order["num_slices"] - 1:  # Don't wait after last slice
            await asyncio.sleep(wait_time)
    
    # Mark as complete
    if order_id in ACTIVE_TWAP_ORDERS:
        ACTIVE_TWAP_ORDERS[order_id]["status"] = "COMPLETED"
        logger.info(f"TWAP {order_id} completed: ${order['total_filled']:.2f} @ avg {order['avg_price']:.2f}")


@router.get("/twap/{order_id}")
async def get_twap_status(order_id: str):
    """Get status of a TWAP order."""
    if order_id not in ACTIVE_TWAP_ORDERS:
        raise HTTPException(status_code=404, detail="TWAP order not found")
    
    return ACTIVE_TWAP_ORDERS[order_id]


@router.delete("/twap/{order_id}")
async def cancel_twap_order(order_id: str):
    """Cancel an active TWAP order."""
    if order_id not in ACTIVE_TWAP_ORDERS:
        raise HTTPException(status_code=404, detail="TWAP order not found")
    
    order = ACTIVE_TWAP_ORDERS.pop(order_id)
    order["status"] = "CANCELLED"
    
    return {
        "success": True,
        "order_id": order_id,
        "slices_executed": order["slices_executed"],
        "total_filled": order["total_filled"],
        "message": "TWAP order cancelled"
    }


# ============================================
# ORDER SCHEDULING
# ============================================

@router.post("/schedule")
async def schedule_order(
    symbol: str,
    side: str,
    size_usd: float,
    execute_at: str,  # ISO format datetime
    order_type: str = "market",
    limit_price: Optional[float] = None,
    stop_loss_pct: float = 0.02,
    take_profit_pct: float = 0.04,
    recurring: bool = False,
    recurrence_interval_hours: int = 24  # For DCA
):
    """
    Schedule an order to execute at a specific time.
    Can be one-time or recurring (for DCA).
    """
    try:
        exec_time = datetime.fromisoformat(execute_at.replace('Z', '+00:00'))
    except:
        raise HTTPException(status_code=400, detail="Invalid datetime format. Use ISO format.")
    
    if exec_time < datetime.utcnow():
        raise HTTPException(status_code=400, detail="Execution time must be in the future")
    
    order_id = f"SCH-{datetime.utcnow().strftime('%Y%m%d%H%M%S')}"
    
    order = {
        "order_id": order_id,
        "type": "SCHEDULED",
        "symbol": symbol,
        "side": side.upper(),
        "size_usd": size_usd,
        "order_type": order_type,
        "limit_price": limit_price,
        "execute_at": exec_time.isoformat(),
        "stop_loss_pct": stop_loss_pct,
        "take_profit_pct": take_profit_pct,
        "recurring": recurring,
        "recurrence_interval_hours": recurrence_interval_hours if recurring else None,
        "status": "SCHEDULED",
        "executions": 0,
        "created_at": datetime.utcnow().isoformat()
    }
    
    SCHEDULED_ORDERS[order_id] = order
    ORDER_HISTORY.append(order)
    
    return {
        "success": True,
        "order": order,
        "message": f"Order scheduled for {exec_time.strftime('%Y-%m-%d %H:%M UTC')}" + 
                   (f" (recurring every {recurrence_interval_hours}h)" if recurring else "")
    }


@router.get("/scheduled")
async def list_scheduled_orders():
    """List all scheduled orders."""
    return {
        "orders": list(SCHEDULED_ORDERS.values()),
        "count": len(SCHEDULED_ORDERS)
    }


@router.delete("/schedule/{order_id}")
async def cancel_scheduled_order(order_id: str):
    """Cancel a scheduled order."""
    if order_id not in SCHEDULED_ORDERS:
        raise HTTPException(status_code=404, detail="Scheduled order not found")
    
    order = SCHEDULED_ORDERS.pop(order_id)
    order["status"] = "CANCELLED"
    
    return {
        "success": True,
        "order_id": order_id,
        "message": "Scheduled order cancelled"
    }


# ============================================
# ORDER HISTORY
# ============================================

@router.get("/history")
async def get_order_history(
    order_type: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 50
):
    """Get order execution history."""
    orders = ORDER_HISTORY.copy()
    
    if order_type:
        orders = [o for o in orders if o.get("type") == order_type.upper()]
    if status:
        orders = [o for o in orders if o.get("status") == status.upper()]
    
    # Sort by created_at descending
    orders = sorted(orders, key=lambda x: x.get("created_at", ""), reverse=True)
    
    return {
        "orders": orders[:limit],
        "total": len(orders)
    }
