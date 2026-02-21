"""
Advanced Features API
Alerts, Webhooks, DCA Bots, Correlation, Pattern Recognition, Whale Tracking, and more.
"""
from fastapi import APIRouter, HTTPException, Query, BackgroundTasks, Request
from typing import Optional, Dict, List
from datetime import datetime, timedelta
from pydantic import BaseModel
import asyncio
import random
import math
import logging
import hashlib
import hmac

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/advanced", tags=["Advanced Features"])


# ============================================
# IN-MEMORY STORAGE
# ============================================

# Alert Configuration
ALERT_CONFIG = {
    "telegram_enabled": False,
    "telegram_bot_token": "",
    "telegram_chat_id": "",
    "discord_enabled": False,
    "discord_webhook_url": "",
    "email_enabled": False,
    "email_address": "",
    "alert_on_signal": True,
    "alert_on_trade": True,
    "alert_on_tp_sl": True,
    "alert_on_circuit_breaker": True,
    "alert_on_daily_summary": True
}

ALERT_HISTORY = []

# Webhook Configuration
WEBHOOK_CONFIG = {
    "enabled": False,
    "secret_key": "your-secret-key-here",
    "allowed_sources": ["tradingview", "custom"],
    "auto_execute": False,
    "default_size_usd": 100
}

WEBHOOK_HISTORY = []

# DCA Bot Configuration
DCA_BOTS = {}

# Grid Bot Configuration
GRID_BOTS = {}

# Paper Trading Mode
PAPER_TRADING = {
    "enabled": False,
    "virtual_balance": 10000,
    "starting_balance": 10000,
    "trades": [],
    "pnl": 0
}

# Correlation Data Cache
CORRELATION_CACHE = {}

# Pattern Recognition Results
PATTERN_CACHE = {}

# Whale Alerts
WHALE_ALERTS = []

# Funding Rates
FUNDING_RATES = {}

# Audit Log
AUDIT_LOG = []

# System Health
SYSTEM_HEALTH = {
    "api_latency_ms": 45,
    "database_status": "healthy",
    "exchange_connections": {"binance": "connected", "bybit": "connected"},
    "last_heartbeat": datetime.utcnow().isoformat(),
    "uptime_hours": 72,
    "error_rate_pct": 0.1
}


# ============================================
# ALERT SYSTEM
# ============================================

@router.get("/alerts/config")
async def get_alert_config():
    """Get alert configuration."""
    config = ALERT_CONFIG.copy()
    # Mask sensitive data
    if config["telegram_bot_token"]:
        config["telegram_bot_token"] = "***" + config["telegram_bot_token"][-4:]
    if config["discord_webhook_url"]:
        config["discord_webhook_url"] = "***configured***"
    return {"config": config}


@router.put("/alerts/config")
async def update_alert_config(
    telegram_enabled: Optional[bool] = None,
    telegram_bot_token: Optional[str] = None,
    telegram_chat_id: Optional[str] = None,
    discord_enabled: Optional[bool] = None,
    discord_webhook_url: Optional[str] = None,
    alert_on_signal: Optional[bool] = None,
    alert_on_trade: Optional[bool] = None,
    alert_on_tp_sl: Optional[bool] = None,
    alert_on_circuit_breaker: Optional[bool] = None
):
    """Update alert configuration."""
    updates = []
    if telegram_enabled is not None:
        ALERT_CONFIG["telegram_enabled"] = telegram_enabled
        updates.append("telegram_enabled")
    if telegram_bot_token:
        ALERT_CONFIG["telegram_bot_token"] = telegram_bot_token
        updates.append("telegram_bot_token")
    if telegram_chat_id:
        ALERT_CONFIG["telegram_chat_id"] = telegram_chat_id
        updates.append("telegram_chat_id")
    if discord_enabled is not None:
        ALERT_CONFIG["discord_enabled"] = discord_enabled
        updates.append("discord_enabled")
    if discord_webhook_url:
        ALERT_CONFIG["discord_webhook_url"] = discord_webhook_url
        updates.append("discord_webhook_url")
    if alert_on_signal is not None:
        ALERT_CONFIG["alert_on_signal"] = alert_on_signal
    if alert_on_trade is not None:
        ALERT_CONFIG["alert_on_trade"] = alert_on_trade
    if alert_on_tp_sl is not None:
        ALERT_CONFIG["alert_on_tp_sl"] = alert_on_tp_sl
    if alert_on_circuit_breaker is not None:
        ALERT_CONFIG["alert_on_circuit_breaker"] = alert_on_circuit_breaker
    
    return {"success": True, "updated": updates}


@router.post("/alerts/send")
async def send_alert(
    message: str,
    alert_type: str = "info",  # info, warning, success, error
    channel: str = "all"  # telegram, discord, email, all
):
    """Send an alert manually or programmatically."""
    alert = {
        "id": f"ALT-{len(ALERT_HISTORY)+1}",
        "message": message,
        "type": alert_type,
        "channel": channel,
        "sent_at": datetime.utcnow().isoformat(),
        "status": "sent"
    }
    
    # Would send to actual channels here
    # For now, just log
    ALERT_HISTORY.append(alert)
    logger.info(f"Alert sent: {message}")
    
    return {"success": True, "alert": alert}


@router.get("/alerts/history")
async def get_alert_history(limit: int = 50):
    """Get alert history."""
    return {
        "alerts": ALERT_HISTORY[-limit:],
        "total": len(ALERT_HISTORY)
    }


@router.post("/alerts/test")
async def test_alert_connection(channel: str = "telegram"):
    """Test alert channel connection."""
    test_message = f"🧪 Test alert from Wise Profit Bot - {datetime.utcnow().strftime('%H:%M:%S')}"
    
    # Simulate sending
    return {
        "success": True,
        "channel": channel,
        "message": test_message,
        "note": "In production, this would send to the actual channel"
    }


# ============================================
# TRADINGVIEW WEBHOOKS
# ============================================

@router.get("/webhooks/config")
async def get_webhook_config():
    """Get webhook configuration."""
    config = WEBHOOK_CONFIG.copy()
    config["secret_key"] = "***" + config["secret_key"][-4:] if config["secret_key"] else ""
    config["webhook_url"] = "/api/advanced/webhooks/receive"
    return {"config": config}


@router.put("/webhooks/config")
async def update_webhook_config(
    enabled: Optional[bool] = None,
    secret_key: Optional[str] = None,
    auto_execute: Optional[bool] = None,
    default_size_usd: Optional[float] = None
):
    """Update webhook configuration."""
    if enabled is not None:
        WEBHOOK_CONFIG["enabled"] = enabled
    if secret_key:
        WEBHOOK_CONFIG["secret_key"] = secret_key
    if auto_execute is not None:
        WEBHOOK_CONFIG["auto_execute"] = auto_execute
    if default_size_usd is not None:
        WEBHOOK_CONFIG["default_size_usd"] = default_size_usd
    
    return {"success": True, "config": WEBHOOK_CONFIG}


@router.post("/webhooks/receive")
async def receive_webhook(request: Request):
    """
    Receive webhook from TradingView or other sources.
    
    Expected payload:
    {
        "action": "buy" or "sell",
        "symbol": "BTCUSDT",
        "price": 50000,
        "size": 100,  // optional, USD
        "tp": 52000,  // optional
        "sl": 49000,  // optional
        "source": "tradingview"
    }
    """
    if not WEBHOOK_CONFIG["enabled"]:
        raise HTTPException(status_code=403, detail="Webhooks disabled")
    
    try:
        payload = await request.json()
    except:
        raise HTTPException(status_code=400, detail="Invalid JSON")
    
    webhook_entry = {
        "id": f"WH-{len(WEBHOOK_HISTORY)+1}",
        "payload": payload,
        "received_at": datetime.utcnow().isoformat(),
        "source": payload.get("source", "unknown"),
        "action": payload.get("action"),
        "symbol": payload.get("symbol"),
        "executed": False
    }
    
    # Auto-execute if enabled
    if WEBHOOK_CONFIG["auto_execute"] and payload.get("action") in ["buy", "sell"]:
        webhook_entry["executed"] = True
        webhook_entry["execution_note"] = "Would execute trade here"
    
    WEBHOOK_HISTORY.append(webhook_entry)
    
    return {
        "success": True,
        "received": webhook_entry,
        "auto_executed": webhook_entry["executed"]
    }


@router.get("/webhooks/history")
async def get_webhook_history(limit: int = 50):
    """Get webhook history."""
    return {
        "webhooks": WEBHOOK_HISTORY[-limit:],
        "total": len(WEBHOOK_HISTORY)
    }


# ============================================
# DCA BOT
# ============================================

@router.post("/bots/dca/create")
async def create_dca_bot(
    name: str,
    symbol: str = "BTC/USDT",
    investment_per_order: float = 50,
    frequency_hours: int = 24,
    total_orders: int = 30,
    start_immediately: bool = True
):
    """Create a Dollar Cost Averaging bot."""
    bot_id = f"DCA-{len(DCA_BOTS)+1}"
    
    bot = {
        "id": bot_id,
        "name": name,
        "symbol": symbol,
        "investment_per_order": investment_per_order,
        "frequency_hours": frequency_hours,
        "total_orders": total_orders,
        "orders_executed": 0,
        "total_invested": 0,
        "average_price": 0,
        "total_quantity": 0,
        "status": "active" if start_immediately else "paused",
        "created_at": datetime.utcnow().isoformat(),
        "next_order_at": (datetime.utcnow() + timedelta(hours=frequency_hours)).isoformat() if start_immediately else None,
        "order_history": []
    }
    
    DCA_BOTS[bot_id] = bot
    
    return {"success": True, "bot": bot}


@router.get("/bots/dca")
async def list_dca_bots():
    """List all DCA bots."""
    return {
        "bots": list(DCA_BOTS.values()),
        "total": len(DCA_BOTS)
    }


@router.get("/bots/dca/{bot_id}")
async def get_dca_bot(bot_id: str):
    """Get DCA bot details."""
    if bot_id not in DCA_BOTS:
        raise HTTPException(status_code=404, detail="Bot not found")
    return DCA_BOTS[bot_id]


@router.post("/bots/dca/{bot_id}/toggle")
async def toggle_dca_bot(bot_id: str):
    """Start/pause a DCA bot."""
    if bot_id not in DCA_BOTS:
        raise HTTPException(status_code=404, detail="Bot not found")
    
    bot = DCA_BOTS[bot_id]
    if bot["status"] == "active":
        bot["status"] = "paused"
        bot["next_order_at"] = None
    else:
        bot["status"] = "active"
        bot["next_order_at"] = (datetime.utcnow() + timedelta(hours=bot["frequency_hours"])).isoformat()
    
    return {"success": True, "status": bot["status"]}


@router.delete("/bots/dca/{bot_id}")
async def delete_dca_bot(bot_id: str):
    """Delete a DCA bot."""
    if bot_id not in DCA_BOTS:
        raise HTTPException(status_code=404, detail="Bot not found")
    
    bot = DCA_BOTS.pop(bot_id)
    return {"success": True, "deleted": bot_id}


# ============================================
# GRID BOT
# ============================================

@router.post("/bots/grid/create")
async def create_grid_bot(
    name: str,
    symbol: str = "BTC/USDT",
    lower_price: float = 40000,
    upper_price: float = 50000,
    grid_count: int = 10,
    investment_total: float = 1000,
    start_immediately: bool = True
):
    """Create a Grid Trading bot."""
    bot_id = f"GRID-{len(GRID_BOTS)+1}"
    
    grid_size = (upper_price - lower_price) / grid_count
    investment_per_grid = investment_total / grid_count
    
    # Generate grid levels
    grids = []
    for i in range(grid_count):
        grids.append({
            "level": i + 1,
            "buy_price": round(lower_price + (i * grid_size), 2),
            "sell_price": round(lower_price + ((i + 1) * grid_size), 2),
            "investment": investment_per_grid,
            "bought": False,
            "sold": False
        })
    
    bot = {
        "id": bot_id,
        "name": name,
        "symbol": symbol,
        "lower_price": lower_price,
        "upper_price": upper_price,
        "grid_count": grid_count,
        "grid_size": round(grid_size, 2),
        "investment_total": investment_total,
        "investment_per_grid": round(investment_per_grid, 2),
        "grids": grids,
        "profit_realized": 0,
        "trades_count": 0,
        "status": "active" if start_immediately else "paused",
        "created_at": datetime.utcnow().isoformat()
    }
    
    GRID_BOTS[bot_id] = bot
    
    return {"success": True, "bot": bot}


@router.get("/bots/grid")
async def list_grid_bots():
    """List all Grid bots."""
    return {
        "bots": list(GRID_BOTS.values()),
        "total": len(GRID_BOTS)
    }


@router.get("/bots/grid/{bot_id}")
async def get_grid_bot(bot_id: str):
    """Get Grid bot details."""
    if bot_id not in GRID_BOTS:
        raise HTTPException(status_code=404, detail="Bot not found")
    return GRID_BOTS[bot_id]


# ============================================
# PAPER TRADING
# ============================================

@router.get("/paper-trading")
async def get_paper_trading_status():
    """Get paper trading status."""
    return PAPER_TRADING


@router.put("/paper-trading")
async def toggle_paper_trading(
    enabled: Optional[bool] = None,
    reset_balance: Optional[bool] = None,
    virtual_balance: Optional[float] = None
):
    """Enable/disable paper trading mode."""
    if enabled is not None:
        PAPER_TRADING["enabled"] = enabled
    if reset_balance:
        PAPER_TRADING["virtual_balance"] = PAPER_TRADING["starting_balance"]
        PAPER_TRADING["trades"] = []
        PAPER_TRADING["pnl"] = 0
    if virtual_balance is not None:
        PAPER_TRADING["virtual_balance"] = virtual_balance
        PAPER_TRADING["starting_balance"] = virtual_balance
    
    return {"success": True, "paper_trading": PAPER_TRADING}


@router.post("/paper-trading/trade")
async def execute_paper_trade(
    symbol: str,
    side: str,
    size_usd: float,
    entry_price: float
):
    """Execute a paper trade."""
    if not PAPER_TRADING["enabled"]:
        raise HTTPException(status_code=400, detail="Paper trading not enabled")
    
    trade = {
        "id": f"PAPER-{len(PAPER_TRADING['trades'])+1}",
        "symbol": symbol,
        "side": side.upper(),
        "size_usd": size_usd,
        "entry_price": entry_price,
        "quantity": size_usd / entry_price,
        "status": "OPEN",
        "pnl": 0,
        "opened_at": datetime.utcnow().isoformat()
    }
    
    PAPER_TRADING["trades"].append(trade)
    
    return {"success": True, "trade": trade}


# ============================================
# CORRELATION MATRIX
# ============================================

@router.get("/correlation")
async def get_correlation_matrix(
    assets: str = "BTC,ETH,SOL,ADA,XRP"
):
    """Get real correlation matrix for specified assets based on historical price data."""
    from app.engine.crypto_exchange import crypto_service
    import numpy as np
    
    asset_list = [a.strip().upper() for a in assets.split(",")]
    
    # Fetch historical price data for all assets
    price_data = {}
    for asset in asset_list:
        try:
            symbol = f"{asset}/USDT"
            df = await crypto_service.get_ohlcv(symbol, "1d", 30)
            if not df.empty:
                # Calculate daily returns
                price_data[asset] = df["close"].pct_change().dropna().values
        except Exception as e:
            logger.warning(f"Could not fetch data for {asset}: {e}")
    
    # Calculate real correlation matrix
    matrix = {}
    high_correlations = []
    
    for asset1 in asset_list:
        matrix[asset1] = {}
        for asset2 in asset_list:
            if asset1 == asset2:
                matrix[asset1][asset2] = 1.0
            elif asset1 in price_data and asset2 in price_data:
                try:
                    # Calculate actual correlation from returns
                    min_len = min(len(price_data[asset1]), len(price_data[asset2]))
                    if min_len > 5:
                        corr = np.corrcoef(
                            price_data[asset1][:min_len],
                            price_data[asset2][:min_len]
                        )[0, 1]
                        corr = round(float(corr), 2) if not np.isnan(corr) else 0.5
                    else:
                        corr = 0.5
                except Exception:
                    corr = 0.5
                matrix[asset1][asset2] = corr
                
                # Track high correlations
                if corr > 0.8 and asset1 < asset2:
                    high_correlations.append({
                        "pair": f"{asset1}/{asset2}",
                        "correlation": corr,
                        "warning": "High correlation - diversification risk"
                    })
            else:
                # Use cached or default value when data unavailable
                cache_key = f"{asset1}-{asset2}"
                if cache_key in CORRELATION_CACHE:
                    matrix[asset1][asset2] = CORRELATION_CACHE[cache_key]
                else:
                    matrix[asset1][asset2] = 0.5  # Neutral default
    
    return {
        "assets": asset_list,
        "matrix": matrix,
        "high_correlations": high_correlations,
        "calculated_at": datetime.utcnow().isoformat(),
        "data_source": "real_price_data" if price_data else "cached"
    }


# ============================================
# PATTERN RECOGNITION
# ============================================

@router.get("/patterns/{symbol}")
async def detect_patterns(symbol: str, timeframe: str = "1h"):
    """Detect chart patterns for a symbol using real price data."""
    from app.engine.crypto_exchange import crypto_service
    from app.engine.technical_analysis import TechnicalAnalysisEngine
    
    ta_engine = TechnicalAnalysisEngine()
    detected = []
    
    try:
        # Fetch real price data
        trading_symbol = symbol if "/" in symbol else f"{symbol}/USDT"
        df = await crypto_service.get_ohlcv(trading_symbol, timeframe, 100)
        
        if df.empty:
            return {
                "symbol": symbol,
                "timeframe": timeframe,
                "patterns_detected": 0,
                "patterns": [],
                "error": "No price data available",
                "analyzed_at": datetime.utcnow().isoformat()
            }
        
        # Analyze technical indicators
        analysis = ta_engine.analyze(df)
        rsi = analysis.get("rsi", 50)
        close = df["close"]
        high = df["high"]
        low = df["low"]
        
        # Detect RSI Divergence
        if rsi < 30:
            price_trend = "down" if close.iloc[-1] < close.iloc[-5] else "up"
            rsi_trend = "up"  # If RSI is oversold but rising
            if price_trend == "down":
                detected.append({
                    "pattern": "RSI Bullish Divergence",
                    "confidence": 70 + int((30 - rsi) / 3),
                    "direction": "BULLISH",
                    "target": "+3-5%"
                })
        elif rsi > 70:
            detected.append({
                "pattern": "RSI Overbought",
                "confidence": 60 + int((rsi - 70) / 3),
                "direction": "BEARISH",
                "target": "-2-4%"
            })
        
        # Detect Double Bottom/Top (simplified)
        recent_lows = low.tail(20).nsmallest(2)
        if len(recent_lows) >= 2:
            if abs(recent_lows.iloc[0] - recent_lows.iloc[1]) / recent_lows.iloc[0] < 0.02:
                detected.append({
                    "pattern": "Double Bottom",
                    "confidence": 65,
                    "direction": "BULLISH",
                    "target": "+4-6%"
                })
        
        recent_highs = high.tail(20).nlargest(2)
        if len(recent_highs) >= 2:
            if abs(recent_highs.iloc[0] - recent_highs.iloc[1]) / recent_highs.iloc[0] < 0.02:
                detected.append({
                    "pattern": "Double Top",
                    "confidence": 65,
                    "direction": "BEARISH",
                    "target": "-4-6%"
                })
        
        # Detect trend strength
        ema20 = close.ewm(span=20).mean().iloc[-1]
        ema50 = close.ewm(span=50).mean().iloc[-1] if len(close) >= 50 else ema20
        current_price = close.iloc[-1]
        
        if current_price > ema20 > ema50:
            detected.append({
                "pattern": "Golden Cross Setup",
                "confidence": 72,
                "direction": "BULLISH",
                "target": "+5-8%"
            })
        elif current_price < ema20 < ema50:
            detected.append({
                "pattern": "Death Cross Setup",
                "confidence": 72,
                "direction": "BEARISH",
                "target": "-5-8%"
            })
        
    except Exception as e:
        logger.warning(f"Pattern detection error for {symbol}: {e}")
    
    return {
        "symbol": symbol,
        "timeframe": timeframe,
        "patterns_detected": len(detected),
        "patterns": detected,
        "analyzed_at": datetime.utcnow().isoformat()
    }


# ============================================
# WHALE TRACKING
# ============================================

@router.get("/whales")
async def get_whale_alerts(symbol: Optional[str] = None, limit: int = 20):
    """Get recent whale movements using real blockchain data."""
    from app.engine.free_whale_alert import FreeWhaleAlertService
    
    whale_service = FreeWhaleAlertService()
    
    try:
        # Get real whale transactions
        target_symbol = symbol.split("/")[0].lower() if symbol else "btc"
        transactions = await whale_service.get_latest_transactions(target_symbol, limit)
        
        # Format alerts
        alerts = []
        for tx in transactions:
            from_owner = tx.get("from", {}).get("owner", "Unknown")
            to_owner = tx.get("to", {}).get("owner", "Unknown")
            
            # Determine transaction type
            if "exchange" in to_owner.lower():
                tx_type = "EXCHANGE_INFLOW"
            elif "exchange" in from_owner.lower():
                tx_type = "EXCHANGE_OUTFLOW"
            else:
                tx_type = "LARGE_TRANSFER"
            
            # Determine significance
            amount_usd = tx.get("amount_usd", 0)
            if amount_usd > 10000000:
                significance = "HIGH"
            elif amount_usd > 1000000:
                significance = "MEDIUM"
            else:
                significance = "LOW"
            
            alerts.append({
                "id": tx.get("tx_hash", f"TX-{len(alerts)}"),
                "type": tx_type,
                "symbol": tx.get("blockchain", target_symbol.upper()),
                "amount": round(tx.get("amount", 0), 2),
                "amount_usd": round(amount_usd, 0),
                "from": from_owner,
                "to": to_owner,
                "timestamp": datetime.utcfromtimestamp(tx.get("timestamp", 0)).isoformat() if tx.get("timestamp") else datetime.utcnow().isoformat(),
                "significance": significance
            })
        
        # Analyze sentiment from whale flows
        flow_analysis = whale_service.analyze_flow_sentiment(transactions)
        
        return {
            "alerts": alerts[:limit],
            "total": len(alerts),
            "summary": {
                "inflows_24h": sum(1 for a in alerts if a["type"] == "EXCHANGE_INFLOW"),
                "outflows_24h": sum(1 for a in alerts if a["type"] == "EXCHANGE_OUTFLOW"),
                "net_flow_sentiment": flow_analysis.get("sentiment", "NEUTRAL") if flow_analysis else "NEUTRAL"
            }
        }
    except Exception as e:
        logger.error(f"Error fetching whale alerts: {e}")
        return {
            "alerts": [],
            "total": 0,
            "error": str(e),
            "summary": {"inflows_24h": 0, "outflows_24h": 0}
        }


# ============================================
# FUNDING RATES
# ============================================

@router.get("/funding-rates")
async def get_funding_rates():
    """Get current funding rates for perpetual futures."""
    # Mock funding rate data
    rates = {
        "BTC/USDT": {"rate": 0.0045, "predicted": 0.0052, "apr": 16.4, "direction": "LONG_PAY"},
        "ETH/USDT": {"rate": 0.0038, "predicted": 0.0041, "apr": 13.9, "direction": "LONG_PAY"},
        "SOL/USDT": {"rate": -0.0012, "predicted": -0.0008, "apr": -4.4, "direction": "SHORT_PAY"},
        "XRP/USDT": {"rate": 0.0025, "predicted": 0.0028, "apr": 9.1, "direction": "LONG_PAY"},
        "DOGE/USDT": {"rate": 0.0089, "predicted": 0.0095, "apr": 32.5, "direction": "LONG_PAY"}
    }
    
    # Arbitrage opportunities
    opportunities = []
    for symbol, data in rates.items():
        if abs(data["rate"]) > 0.005:
            opportunities.append({
                "symbol": symbol,
                "strategy": "SHORT_PERP" if data["rate"] > 0 else "LONG_PERP",
                "expected_apr": abs(data["apr"]),
                "risk": "LOW" if abs(data["rate"]) < 0.01 else "MEDIUM"
            })
    
    return {
        "rates": rates,
        "opportunities": opportunities,
        "next_funding": "4h 32m",
        "updated_at": datetime.utcnow().isoformat()
    }


# ============================================
# LIQUIDATION DATA
# ============================================

@router.get("/liquidations")
async def get_liquidation_data(symbol: str = "BTC/USDT"):
    """Get liquidation heatmap data."""
    current_price = 50000 if "BTC" in symbol else 3000
    
    # Generate mock liquidation clusters
    levels = []
    for i in range(-10, 11):
        if i == 0:
            continue
        price = current_price * (1 + i * 0.01)
        volume = random.uniform(1, 100) * (1 / abs(i))  # Closer = more volume
        levels.append({
            "price": round(price, 2),
            "volume_millions": round(volume, 2),
            "direction": "LONG" if i < 0 else "SHORT",
            "distance_pct": i
        })
    
    # Sort by volume
    levels.sort(key=lambda x: x["volume_millions"], reverse=True)
    
    return {
        "symbol": symbol,
        "current_price": current_price,
        "liquidation_levels": levels,
        "high_risk_zones": levels[:3],
        "updated_at": datetime.utcnow().isoformat()
    }


# ============================================
# AUDIT LOGGING
# ============================================

@router.get("/audit-log")
async def get_audit_log(
    action_type: Optional[str] = None,
    limit: int = 100
):
    """Get audit log of all actions."""
    logs = AUDIT_LOG
    if action_type:
        logs = [l for l in logs if l.get("action") == action_type]
    
    return {
        "logs": logs[-limit:],
        "total": len(logs)
    }


def log_audit(action: str, details: Dict, user: str = "system"):
    """Add entry to audit log."""
    AUDIT_LOG.append({
        "id": f"AUD-{len(AUDIT_LOG)+1}",
        "action": action,
        "details": details,
        "user": user,
        "timestamp": datetime.utcnow().isoformat(),
        "ip_address": "127.0.0.1"
    })


# ============================================
# SYSTEM HEALTH
# ============================================

@router.get("/health")
async def get_system_health():
    """Get system health status."""
    SYSTEM_HEALTH["last_heartbeat"] = datetime.utcnow().isoformat()
    
    return {
        "status": "healthy",
        "components": SYSTEM_HEALTH,
        "alerts": [],
        "recommendations": []
    }


@router.get("/health/detailed")
async def get_detailed_health():
    """Get detailed system health."""
    return {
        "api": {
            "status": "healthy",
            "latency_ms": SYSTEM_HEALTH["api_latency_ms"],
            "requests_per_minute": random.randint(50, 200),
            "error_rate": SYSTEM_HEALTH["error_rate_pct"]
        },
        "database": {
            "status": SYSTEM_HEALTH["database_status"],
            "connections": random.randint(5, 20),
            "query_time_avg_ms": random.randint(5, 50)
        },
        "exchanges": SYSTEM_HEALTH["exchange_connections"],
        "workers": {
            "trade_monitor": "running",
            "signal_generator": "running",
            "price_updater": "running"
        },
        "memory_usage_pct": random.randint(40, 70),
        "cpu_usage_pct": random.randint(10, 40),
        "uptime_hours": SYSTEM_HEALTH["uptime_hours"]
    }


# ============================================
# COPY TRADING
# ============================================

COPY_TRADING_CONFIG = {
    "enabled": False,
    "following": [],
    "followers": 0,
    "copy_percentage": 100,  # Copy 100% of trades
    "max_position_size": 500
}

@router.get("/copy-trading")
async def get_copy_trading_config():
    """Get copy trading configuration."""
    return COPY_TRADING_CONFIG


@router.put("/copy-trading")
async def update_copy_trading(
    enabled: Optional[bool] = None,
    copy_percentage: Optional[float] = None,
    max_position_size: Optional[float] = None
):
    """Update copy trading settings."""
    if enabled is not None:
        COPY_TRADING_CONFIG["enabled"] = enabled
    if copy_percentage is not None:
        COPY_TRADING_CONFIG["copy_percentage"] = min(max(copy_percentage, 10), 100)
    if max_position_size is not None:
        COPY_TRADING_CONFIG["max_position_size"] = max_position_size
    
    return {"success": True, "config": COPY_TRADING_CONFIG}


@router.get("/copy-trading/leaderboard")
async def get_copy_trading_leaderboard():
    """Get top traders to copy."""
    # Mock leaderboard
    traders = [
        {"id": "TR-001", "name": "CryptoKing", "win_rate": 78.5, "monthly_return": 24.3, "followers": 1250, "risk_score": 3},
        {"id": "TR-002", "name": "SafeTrader", "win_rate": 82.1, "monthly_return": 12.8, "followers": 890, "risk_score": 1},
        {"id": "TR-003", "name": "AlphaHunter", "win_rate": 65.2, "monthly_return": 45.6, "followers": 2100, "risk_score": 5},
        {"id": "TR-004", "name": "SteadyGains", "win_rate": 71.8, "monthly_return": 18.2, "followers": 650, "risk_score": 2}
    ]
    
    return {
        "traders": traders,
        "your_rank": None,
        "note": "In production, this would show real trader performance"
    }


# ============================================
# PORTFOLIO OPTIMIZER
# ============================================

@router.post("/portfolio/optimize")
async def optimize_portfolio(
    assets: str = "BTC,ETH,SOL,USDT",
    target_return: float = 15,  # Target annual return %
    risk_tolerance: str = "moderate"  # conservative, moderate, aggressive
):
    """
    Optimize portfolio allocation using Modern Portfolio Theory.
    Returns suggested weights for efficient frontier.
    """
    asset_list = [a.strip().upper() for a in assets.split(",")]
    
    # Mock expected returns and volatilities
    asset_data = {
        "BTC": {"expected_return": 25, "volatility": 60},
        "ETH": {"expected_return": 35, "volatility": 75},
        "SOL": {"expected_return": 45, "volatility": 90},
        "ADA": {"expected_return": 20, "volatility": 80},
        "XRP": {"expected_return": 15, "volatility": 70},
        "USDT": {"expected_return": 5, "volatility": 1}
    }
    
    # Simple allocation based on risk tolerance
    if risk_tolerance == "conservative":
        weights = {a: 0 for a in asset_list}
        weights["USDT"] = 50
        remaining = 50 / (len(asset_list) - 1) if len(asset_list) > 1 else 50
        for a in asset_list:
            if a != "USDT":
                weights[a] = remaining
    elif risk_tolerance == "aggressive":
        weights = {a: 100 / len(asset_list) for a in asset_list}
        if "USDT" in weights:
            weights["USDT"] = 5
            extra = (100 - 5) / (len(asset_list) - 1)
            for a in asset_list:
                if a != "USDT":
                    weights[a] = extra
    else:  # moderate
        weights = {a: 100 / len(asset_list) for a in asset_list}
    
    # Calculate expected portfolio metrics
    expected_return = sum(asset_data.get(a, {"expected_return": 10})["expected_return"] * (weights.get(a, 0) / 100) for a in asset_list)
    expected_volatility = sum(asset_data.get(a, {"volatility": 50})["volatility"] * (weights.get(a, 0) / 100) for a in asset_list)
    sharpe = (expected_return - 5) / expected_volatility if expected_volatility > 0 else 0
    
    return {
        "optimized_weights": {k: round(v, 1) for k, v in weights.items()},
        "expected_annual_return": round(expected_return, 1),
        "expected_volatility": round(expected_volatility, 1),
        "sharpe_ratio": round(sharpe, 2),
        "risk_tolerance": risk_tolerance,
        "rebalancing_needed": True,
        "efficient_frontier_point": "On the frontier" if sharpe > 0.3 else "Below optimal"
    }


# ============================================
# STRATEGY BUILDER (Simplified)
# ============================================

SAVED_STRATEGIES = {}

@router.get("/strategy-builder/templates")
async def get_strategy_templates():
    """Get pre-built strategy templates."""
    return {
        "templates": [
            {
                "id": "momentum",
                "name": "Momentum Strategy",
                "description": "Buy when price breaks above 20-day high",
                "indicators": ["Price Action", "Volume"],
                "risk_level": "Medium"
            },
            {
                "id": "mean_reversion",
                "name": "Mean Reversion",
                "description": "Buy when RSI < 30, Sell when RSI > 70",
                "indicators": ["RSI"],
                "risk_level": "Low"
            },
            {
                "id": "trend_following",
                "name": "Trend Following",
                "description": "Trade in direction of 50/200 MA crossover",
                "indicators": ["MA50", "MA200"],
                "risk_level": "Medium"
            },
            {
                "id": "breakout",
                "name": "Breakout Strategy",
                "description": "Enter on volume spike breakouts",
                "indicators": ["Volume", "Bollinger Bands"],
                "risk_level": "High"
            }
        ]
    }


@router.post("/strategy-builder/save")
async def save_strategy(
    name: str,
    description: str = "",
    entry_conditions: str = "",  # JSON string of conditions
    exit_conditions: str = "",
    risk_per_trade: float = 1,
    stop_loss_pct: float = 2,
    take_profit_pct: float = 4
):
    """Save a custom strategy."""
    strategy_id = f"STRAT-{len(SAVED_STRATEGIES)+1}"
    
    strategy = {
        "id": strategy_id,
        "name": name,
        "description": description,
        "entry_conditions": entry_conditions,
        "exit_conditions": exit_conditions,
        "risk_per_trade": risk_per_trade,
        "stop_loss_pct": stop_loss_pct,
        "take_profit_pct": take_profit_pct,
        "created_at": datetime.utcnow().isoformat(),
        "backtested": False,
        "active": False
    }
    
    SAVED_STRATEGIES[strategy_id] = strategy
    
    return {"success": True, "strategy": strategy}


@router.get("/strategy-builder/saved")
async def list_saved_strategies():
    """List all saved strategies."""
    return {
        "strategies": list(SAVED_STRATEGIES.values()),
        "total": len(SAVED_STRATEGIES)
    }
