"""
Portfolio API Endpoints
=======================
Provides real-time portfolio holdings, allocation, and rebalancing logic.
"""

from fastapi import APIRouter, HTTPException
from typing import Dict, List
import logging
from datetime import datetime, timedelta

logger = logging.getLogger("PortfolioAPI")
router = APIRouter(prefix="/portfolio", tags=["Portfolio"])


@router.get("/holdings")
async def get_portfolio_holdings() -> Dict:
    """
    Returns current portfolio holdings.
    In production, this fetches from the exchange via portfolio_manager.
    """
    from app.models.database import SessionLocal
    from app.models.models import Trade
    
    db = SessionLocal()
    try:
        # Get open positions to calculate holdings
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        
        # Aggregate holdings by symbol
        holdings_map = {}
        for trade in open_trades:
            # Extract base asset from symbol (e.g., BTC from BTC/USDT)
            base_asset = trade.symbol.split("/")[0] if "/" in trade.symbol else trade.symbol
            
            if base_asset not in holdings_map:
                holdings_map[base_asset] = {"amount": 0, "value": 0, "avg_price": 0}
            
            holdings_map[base_asset]["amount"] += trade.quantity or 0
            holdings_map[base_asset]["value"] += (trade.entry_price or 0) * (trade.quantity or 0)
        
        # Calculate averages and format response
        holdings = []
        total_value = sum(h["value"] for h in holdings_map.values())
        
        # Add USDT balance (simulated - in production, fetch from exchange)
        usdt_balance = 10000 - total_value  # Remaining from $10k starting
        if usdt_balance > 0:
            holdings_map["USDT"] = {"amount": usdt_balance, "value": usdt_balance, "price": 1.0}
            total_value += usdt_balance
        
        # Fetch real 24h changes from exchange
        from app.engine.crypto_exchange import crypto_service
        change_cache = {}
        
        for asset, data in holdings_map.items():
            allocation = (data["value"] / total_value * 100) if total_value > 0 else 0
            
            # Get real 24h change from exchange if not a stablecoin
            change_24h = 0.0
            if asset not in ["USDT", "USDC", "DAI", "BUSD"]:
                try:
                    symbol = f"{asset}/USDT"
                    if asset not in change_cache:
                        change_cache[asset] = await crypto_service.get_24h_change(symbol)
                    change_24h = change_cache.get(asset, 0.0)
                except Exception as e:
                    logger.warning(f"Failed to get 24h change for {asset}: {e}")
                    change_24h = 0.0
            
            holdings.append({
                "asset": asset,
                "amount": round(data["amount"], 6),
                "value": round(data["value"], 2),
                "allocation": round(allocation, 1),
                "change_24h": round(change_24h, 2),
            })
        
        # Sort by value descending
        holdings.sort(key=lambda x: x["value"], reverse=True)
        
        # If no holdings, return default paper state
        if not holdings:
            holdings = [
                {"asset": "USDT", "amount": 10000, "value": 10000, "allocation": 100, "change_24h": 0}
            ]
            total_value = 10000
        
        return {
            "total_value": round(total_value, 2),
            "holdings": holdings,
            "last_updated": datetime.now().isoformat(),
        }
    finally:
        db.close()


@router.post("/rebalance/calculate")
async def calculate_rebalance(target_weights: Dict[str, float]) -> Dict:
    """
    Calculates the trades needed to rebalance to target weights.
    target_weights: {"BTC": 0.5, "ETH": 0.3, "USDT": 0.2}
    """
    # Get current holdings
    holdings_data = await get_portfolio_holdings()
    total_value = holdings_data["total_value"]
    current_holdings = {h["asset"]: h for h in holdings_data["holdings"]}
    
    orders = []
    
    for asset, target_weight in target_weights.items():
        target_value = total_value * target_weight
        current_value = current_holdings.get(asset, {"value": 0})["value"]
        
        diff = target_value - current_value
        
        if abs(diff) > 10:  # Minimum $10 threshold
            # Fetch real-time price from exchange
            from app.engine.crypto_exchange import crypto_service
            price = 1.0
            if asset not in ["USDT", "USDC", "DAI", "BUSD"]:
                try:
                    price = await crypto_service.get_current_price(f"{asset}/USDT")
                    if price <= 0:
                        price = 1.0  # Fallback
                except Exception:
                    price = 1.0
            amount = abs(diff) / price
            
            orders.append({
                "symbol": f"{asset}/USDT" if asset != "USDT" else "USDT",
                "side": "BUY" if diff > 0 else "SELL",
                "amount": round(amount, 6),
                "value": round(abs(diff), 2),
                "reason": f"Target {target_weight*100:.0f}% (Current: {current_holdings.get(asset, {'allocation': 0})['allocation']:.0f}%)",
                "estimated_fee": round(abs(diff) * 0.001, 2),  # 0.1% fee estimate
            })
    
    return {
        "orders": orders,
        "total_trades": len(orders),
        "estimated_total_fees": sum(o["estimated_fee"] for o in orders),
        "timestamp": datetime.now().isoformat(),
    }


@router.get("/metrics")
async def get_portfolio_metrics() -> Dict:
    """
    Returns advanced portfolio metrics for institutional display.
    """
    from app.models.database import SessionLocal
    from app.models.models import Trade
    
    db = SessionLocal()
    try:
        closed_trades = db.query(Trade).filter(Trade.status == "CLOSED").all()
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        
        # Calculate metrics
        total_pnl = sum(t.pnl or 0 for t in closed_trades)
        winning_trades = [t for t in closed_trades if (t.pnl or 0) > 0]
        losing_trades = [t for t in closed_trades if (t.pnl or 0) < 0]
        
        win_rate = len(winning_trades) / max(len(closed_trades), 1) * 100
        avg_win = sum(t.pnl for t in winning_trades) / max(len(winning_trades), 1)
        avg_loss = abs(sum(t.pnl for t in losing_trades) / max(len(losing_trades), 1))
        
        # Risk/Reward Ratio
        rr_ratio = avg_win / max(avg_loss, 1)
        
        # Max Drawdown (simplified)
        max_drawdown = min((t.pnl_percentage or 0) for t in closed_trades) if closed_trades else 0
        
        return {
            "total_pnl": round(total_pnl, 2),
            "win_rate": round(win_rate, 1),
            "avg_win": round(avg_win, 2),
            "avg_loss": round(avg_loss, 2),
            "risk_reward_ratio": round(rr_ratio, 2),
            "max_drawdown": round(max_drawdown, 2),
            "total_trades": len(closed_trades),
            "open_positions": len(open_trades),
        }
    finally:
        db.close()


@router.get("/allocation/history")
async def get_allocation_history() -> Dict:
    """
    Returns historical allocation data for charting based on actual trade history.
    """
    from app.models.database import SessionLocal
    from app.models.models import Trade
    
    db = SessionLocal()
    try:
        labels = [(datetime.now() - timedelta(days=30-i)).strftime("%b %d") for i in range(30)]
        
        # Get all closed trades to build historical allocation
        trades = db.query(Trade).filter(Trade.status == "CLOSED").order_by(Trade.exit_time).all()
        
        # Build asset allocation snapshots by day
        asset_allocations = {}
        
        for trade in trades:
            if trade.symbol and trade.exit_time:
                base_asset = trade.symbol.split("/")[0] if "/" in trade.symbol else trade.symbol
                if base_asset not in asset_allocations:
                    asset_allocations[base_asset] = [0] * 30
                
                # Find which day this trade belongs to
                days_ago = (datetime.now() - trade.exit_time).days if trade.exit_time else 30
                if 0 <= days_ago < 30:
                    day_index = 29 - days_ago
                    # Count trades per asset as allocation proxy
                    asset_allocations[base_asset][day_index] += 1
        
        # If no trades, return holdings-based defaults
        if not asset_allocations:
            holdings = await get_portfolio_holdings()
            for h in holdings["holdings"]:
                asset_allocations[h["asset"]] = [int(h["allocation"])] * 30
        
        datasets = [{"asset": asset, "data": data} for asset, data in asset_allocations.items()]
        
        # Keep top 5 assets by total activity
        datasets.sort(key=lambda x: sum(x["data"]), reverse=True)
        datasets = datasets[:5]
        
        return {
            "labels": labels,
            "datasets": datasets if datasets else [{"asset": "USDT", "data": [100] * 30}]
        }
    finally:
        db.close()


# ============================================
# PHASE 1: ANALYTICS & VISUALIZATION
# ============================================

@router.get("/equity-curve")
async def get_equity_curve(days: int = 30) -> Dict:
    """Returns historical portfolio value for equity curve chart based on actual trades."""
    from app.models.database import SessionLocal
    from app.models.models import Trade
    from app.core.settings_manager import settings as config_manager
    
    db = SessionLocal()
    try:
        labels = [(datetime.now() - timedelta(days=days-1-i)).strftime("%b %d") for i in range(days)]
        
        # Get starting balance from settings
        risk_config = config_manager.get("risk") or {}
        starting_balance = float(risk_config.get("starting_capital", 10000))
        
        # Get all closed trades
        trades = db.query(Trade).filter(Trade.status == "CLOSED").order_by(Trade.exit_time).all()
        
        # Build daily equity values
        daily_pnl = [0.0] * days
        
        for trade in trades:
            if trade.exit_time and trade.pnl:
                days_ago = (datetime.now() - trade.exit_time).days
                if 0 <= days_ago < days:
                    day_index = days - 1 - days_ago
                    daily_pnl[day_index] += trade.pnl
        
        # Build cumulative equity curve
        values = []
        cumulative = starting_balance
        for i in range(days):
            cumulative += daily_pnl[i]
            values.append(round(cumulative, 2))
        
        # Calculate performance metrics
        start_val = values[0] if values else starting_balance
        end_val = values[-1] if values else starting_balance
        total_return = ((end_val - start_val) / start_val) * 100 if start_val > 0 else 0
        
        return {
            "labels": labels,
            "values": values,
            "start_value": start_val,
            "end_value": end_val,
            "total_return": round(total_return, 2),
            "period_days": days,
        }
    finally:
        db.close()


@router.get("/drawdown")
async def get_drawdown_data() -> Dict:
    """Returns drawdown analysis data."""
    equity_data = await get_equity_curve(90)
    values = equity_data["values"]
    
    # Calculate running max and drawdown
    running_max = values[0]
    drawdowns = []
    
    for val in values:
        running_max = max(running_max, val)
        dd = ((val - running_max) / running_max) * 100
        drawdowns.append(round(dd, 2))
    
    max_drawdown = min(drawdowns)
    max_dd_index = drawdowns.index(max_drawdown)
    
    return {
        "labels": equity_data["labels"],
        "drawdowns": drawdowns,
        "max_drawdown": max_drawdown,
        "max_drawdown_date": equity_data["labels"][max_dd_index],
        "current_drawdown": drawdowns[-1],
    }


@router.get("/correlation-matrix")
async def get_correlation_matrix() -> Dict:
    """Returns asset correlation matrix for risk analysis based on real price data."""
    from app.engine.crypto_exchange import crypto_service
    import numpy as np
    
    assets = ["BTC", "ETH", "SOL", "BNB", "XRP"]
    
    # Fetch historical price data for correlation calculation
    price_data = {}
    for asset in assets:
        try:
            symbol = f"{asset}/USDT"
            df = await crypto_service.get_ohlcv(symbol, "1d", 30)
            if not df.empty:
                price_data[asset] = df["close"].pct_change().dropna().values
        except Exception as e:
            logger.warning(f"Could not fetch price data for {asset}: {e}")
    
    # Calculate correlation matrix from actual returns
    matrix = []
    high_correlation_pairs = []
    
    for i, asset1 in enumerate(assets):
        row = []
        for j, asset2 in enumerate(assets):
            if i == j:
                row.append(1.0)
            elif asset1 in price_data and asset2 in price_data:
                # Calculate real correlation
                try:
                    min_len = min(len(price_data[asset1]), len(price_data[asset2]))
                    if min_len > 5:
                        corr = np.corrcoef(
                            price_data[asset1][:min_len], 
                            price_data[asset2][:min_len]
                        )[0, 1]
                        corr = round(float(corr), 2) if not np.isnan(corr) else 0.5
                    else:
                        corr = 0.5  # Default for insufficient data
                except Exception:
                    corr = 0.5
                row.append(corr)
                
                # Track high correlations
                if corr > 0.8 and i < j:
                    high_correlation_pairs.append({
                        "pair": f"{asset1}-{asset2}",
                        "correlation": corr
                    })
            else:
                # Default correlation when data unavailable
                row.append(0.5 if i != j else 1.0)
        matrix.append(row)
    
    return {
        "assets": assets,
        "matrix": matrix,
        "high_correlation_pairs": high_correlation_pairs,
    }


@router.get("/sector-breakdown")
async def get_sector_breakdown() -> Dict:
    """Returns portfolio breakdown by sector/category."""
    holdings = await get_portfolio_holdings()
    
    # Category mapping (in production, use a proper database)
    categories = {
        "BTC": "Store of Value",
        "ETH": "Smart Contract Platform",
        "SOL": "Smart Contract Platform", 
        "BNB": "Exchange Token",
        "USDT": "Stablecoin",
        "USDC": "Stablecoin",
    }
    
    sector_totals = {}
    for h in holdings["holdings"]:
        cat = categories.get(h["asset"], "Other")
        sector_totals[cat] = sector_totals.get(cat, 0) + h["value"]
    
    return {
        "sectors": [
            {"name": k, "value": round(v, 2), "percentage": round(v / holdings["total_value"] * 100, 1)}
            for k, v in sector_totals.items()
        ],
        "total_value": holdings["total_value"],
    }


# ============================================
# PHASE 2: RISK MANAGEMENT
# ============================================

@router.get("/risk-analysis")
async def get_risk_analysis() -> Dict:
    """Returns comprehensive risk metrics based on actual trade data."""
    from app.models.database import SessionLocal
    from app.models.models import Trade
    from app.engine.crypto_exchange import crypto_service
    import numpy as np
    
    holdings = await get_portfolio_holdings()
    total_value = holdings["total_value"]
    
    db = SessionLocal()
    try:
        # Calculate portfolio volatility from actual trade returns
        closed_trades = db.query(Trade).filter(Trade.status == "CLOSED").order_by(Trade.exit_time.desc()).limit(50).all()
        
        if closed_trades:
            pnl_percentages = [t.pnl_percentage or 0 for t in closed_trades if t.pnl_percentage]
            if pnl_percentages:
                portfolio_volatility = float(np.std(pnl_percentages)) / 100  # Convert to decimal
            else:
                portfolio_volatility = 0.02  # Default 2%
        else:
            portfolio_volatility = 0.02  # Default 2%
        
        # Value at Risk (95% confidence, 1-day)
        var_95 = total_value * portfolio_volatility * 1.645  # 95% z-score
        
        # Concentration risk
        max_allocation = max(h["allocation"] for h in holdings["holdings"]) if holdings["holdings"] else 0
        concentration_risk = "HIGH" if max_allocation > 50 else "MEDIUM" if max_allocation > 30 else "LOW"
        
        # Calculate beta to BTC and ETH from price correlations
        beta_btc = 1.0
        beta_eth = 1.0
        try:
            btc_df = await crypto_service.get_ohlcv("BTC/USDT", "1d", 30)
            eth_df = await crypto_service.get_ohlcv("ETH/USDT", "1d", 30)
            
            if not btc_df.empty and not eth_df.empty:
                btc_returns = btc_df["close"].pct_change().dropna()
                eth_returns = eth_df["close"].pct_change().dropna()
                
                # Calculate portfolio returns proxy from trades
                if pnl_percentages:
                    portfolio_vol = np.std(pnl_percentages)
                    btc_vol = np.std(btc_returns) * 100
                    eth_vol = np.std(eth_returns) * 100
                    
                    beta_btc = round(portfolio_vol / max(btc_vol, 0.01), 2)
                    beta_eth = round(portfolio_vol / max(eth_vol, 0.01), 2)
        except Exception as e:
            logger.warning(f"Could not calculate beta: {e}")
        
        return {
            "var_95_1d": round(var_95, 2),
            "var_95_1d_pct": round((var_95 / max(total_value, 1)) * 100, 2),
            "portfolio_volatility": round(portfolio_volatility * 100, 2),
            "beta_to_btc": beta_btc,
            "beta_to_eth": beta_eth,
            "concentration_risk": concentration_risk,
            "max_single_asset_pct": max_allocation,
            "diversification_score": min(100, len(holdings["holdings"]) * 20),
        }
    finally:
        db.close()


# ============================================
# PHASE 3: GOALS & TARGETS
# ============================================

# In-memory goals storage (in production, use database)
_portfolio_goals = {
    "target_value": 100000,
    "target_date": "2026-12-31",
    "milestones": [25000, 50000, 75000, 100000],
    "completed_milestones": [],
}


@router.get("/goals")
async def get_portfolio_goals() -> Dict:
    """Returns portfolio goals and progress."""
    holdings = await get_portfolio_holdings()
    current_value = holdings["total_value"]
    target = _portfolio_goals["target_value"]
    
    progress = (current_value / target) * 100 if target > 0 else 0
    
    # Calculate projections
    days_to_target = (datetime.strptime(_portfolio_goals["target_date"], "%Y-%m-%d") - datetime.now()).days
    needed_daily_growth = ((target / current_value) ** (1 / max(days_to_target, 1)) - 1) * 100 if days_to_target > 0 else 0
    
    return {
        "current_value": current_value,
        "target_value": target,
        "target_date": _portfolio_goals["target_date"],
        "progress_pct": round(progress, 2),
        "days_remaining": max(days_to_target, 0),
        "required_daily_growth_pct": round(needed_daily_growth, 4),
        "milestones": _portfolio_goals["milestones"],
        "next_milestone": next((m for m in _portfolio_goals["milestones"] if m > current_value), target),
    }


@router.post("/goals/set")
async def set_portfolio_goal(target_value: float, target_date: str) -> Dict:
    """Sets a new portfolio goal."""
    _portfolio_goals["target_value"] = target_value
    _portfolio_goals["target_date"] = target_date
    _portfolio_goals["milestones"] = [
        target_value * 0.25,
        target_value * 0.5,
        target_value * 0.75,
        target_value,
    ]
    return await get_portfolio_goals()


# ============================================
# PHASE 4: DCA SCHEDULER
# ============================================

_dca_schedules = []


@router.get("/dca/schedules")
async def get_dca_schedules() -> List[Dict]:
    """Returns all active DCA schedules."""
    return _dca_schedules


@router.post("/dca/create")
async def create_dca_schedule(
    asset: str, 
    amount_usd: float, 
    frequency: str = "daily"
) -> Dict:
    """Creates a new DCA schedule."""
    schedule = {
        "id": len(_dca_schedules) + 1,
        "asset": asset,
        "amount_usd": amount_usd,
        "frequency": frequency,
        "status": "active",
        "created_at": datetime.now().isoformat(),
        "next_execution": (datetime.now() + timedelta(days=1)).isoformat(),
        "total_invested": 0,
        "executions": 0,
    }
    _dca_schedules.append(schedule)
    return schedule


@router.delete("/dca/{schedule_id}")
async def delete_dca_schedule(schedule_id: int) -> Dict:
    """Deletes a DCA schedule."""
    global _dca_schedules
    _dca_schedules = [s for s in _dca_schedules if s["id"] != schedule_id]
    return {"success": True, "deleted_id": schedule_id}


# ============================================
# PHASE 3: MULTI-EXCHANGE SUPPORT
# ============================================

# In-memory exchange configurations
_exchange_configs = [
    {"id": 1, "name": "Binance", "status": "connected", "balance": 5000, "is_primary": True},
    {"id": 2, "name": "KuCoin", "status": "disconnected", "balance": 0, "is_primary": False},
    {"id": 3, "name": "Bybit", "status": "disconnected", "balance": 0, "is_primary": False},
    {"id": 4, "name": "MT5", "status": "disconnected", "balance": 0, "is_primary": False},
]


@router.get("/exchanges")
async def get_exchanges() -> List[Dict]:
    """Returns all configured exchanges and their status."""
    return _exchange_configs


@router.post("/exchanges/{exchange_id}/connect")
async def connect_exchange(exchange_id: int, api_key: str = "", api_secret: str = "") -> Dict:
    """Connects to an exchange and fetches real balance."""
    for ex in _exchange_configs:
        if ex["id"] == exchange_id:
            try:
                from app.engine.crypto_exchange import CryptoExchangeService
                
                # Map exchange ID to name
                exchange_name = ex["name"].lower()
                
                # Create connection with provided or stored credentials
                if api_key and api_secret:
                    exchange = CryptoExchangeService(
                        exchange_name=exchange_name,
                        api_key=api_key,
                        api_secret=api_secret
                    )
                else:
                    # Use credentials from settings
                    exchange = CryptoExchangeService(exchange_name=exchange_name)
                
                # Fetch real balance
                if exchange.exchange:
                    try:
                        balance_data = await exchange.exchange.fetch_balance()
                        total_usdt = balance_data.get("total", {}).get("USDT", 0)
                        total_usd = balance_data.get("total", {}).get("USD", 0)
                        real_balance = total_usdt + total_usd
                        
                        ex["status"] = "connected"
                        ex["balance"] = round(real_balance, 2)
                        await exchange.close()
                        
                        return {"success": True, "exchange": ex}
                    except Exception as e:
                        await exchange.close()
                        ex["status"] = "error"
                        return {"success": False, "error": str(e), "exchange": ex}
                else:
                    ex["status"] = "error"
                    return {"success": False, "error": "Could not initialize exchange", "exchange": ex}
            except Exception as e:
                ex["status"] = "error"
                return {"success": False, "error": str(e), "exchange": ex}
    raise HTTPException(status_code=404, detail="Exchange not found")


@router.post("/exchanges/{exchange_id}/disconnect")
async def disconnect_exchange(exchange_id: int) -> Dict:
    """Disconnects from an exchange."""
    for ex in _exchange_configs:
        if ex["id"] == exchange_id:
            ex["status"] = "disconnected"
            ex["balance"] = 0
            return {"success": True, "exchange": ex}
    raise HTTPException(status_code=404, detail="Exchange not found")


@router.get("/exchanges/aggregated")
async def get_aggregated_portfolio() -> Dict:
    """Returns aggregated portfolio across all connected exchanges."""
    connected = [ex for ex in _exchange_configs if ex["status"] == "connected"]
    total_balance = sum(ex["balance"] for ex in connected)
    
    return {
        "total_balance": round(total_balance, 2),
        "connected_exchanges": len(connected),
        "exchanges": connected,
    }


# ============================================
# TAX LOSS HARVESTING
# ============================================

@router.get("/tax-loss-harvesting")
async def get_tax_loss_opportunities() -> Dict:
    """
    Identifies assets with unrealized losses that could be sold for tax benefits.
    In production, this would calculate based on actual cost basis.
    """
    from app.models.database import SessionLocal
    from app.models.models import Trade
    
    db = SessionLocal()
    try:
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        
        from app.engine.crypto_exchange import crypto_service
        
        opportunities = []
        price_cache = {}
        
        for trade in open_trades:
            # Fetch real current price
            symbol = trade.symbol if trade.symbol else "BTC/USDT"
            
            if symbol not in price_cache:
                try:
                    current_price = await crypto_service.get_current_price(symbol)
                    price_cache[symbol] = current_price if current_price > 0 else (trade.entry_price or 0)
                except Exception:
                    price_cache[symbol] = trade.entry_price or 0
            
            current_price = price_cache[symbol]
            cost_basis = (trade.entry_price or 0) * (trade.quantity or 0)
            current_value = current_price * (trade.quantity or 0)
            unrealized_pnl = current_value - cost_basis
            
            if unrealized_pnl < -50:  # Only significant losses
                opportunities.append({
                    "symbol": trade.symbol,
                    "cost_basis": round(cost_basis, 2),
                    "current_value": round(current_value, 2),
                    "unrealized_loss": round(unrealized_pnl, 2),
                    "potential_tax_savings": round(abs(unrealized_pnl) * 0.25, 2),  # 25% tax rate
                    "recommendation": "HARVEST" if unrealized_pnl < -100 else "HOLD",
                })
        
        total_harvestable = sum(o["unrealized_loss"] for o in opportunities)
        potential_savings = sum(o["potential_tax_savings"] for o in opportunities)
        
        return {
            "opportunities": opportunities,
            "total_harvestable_loss": round(total_harvestable, 2),
            "potential_tax_savings": round(potential_savings, 2),
            "last_calculated": datetime.now().isoformat(),
        }
    finally:
        db.close()


# ============================================
# MILESTONE ALERTS
# ============================================

_milestone_alerts = []


@router.get("/milestones")
async def get_milestones() -> Dict:
    """Returns milestone configuration and completion status."""
    holdings = await get_portfolio_holdings()
    current_value = holdings["total_value"]
    
    milestones = _portfolio_goals["milestones"]
    
    milestone_status = []
    for m in milestones:
        is_completed = current_value >= m
        milestone_status.append({
            "target": m,
            "completed": is_completed,
            "completed_at": datetime.now().isoformat() if is_completed else None,
            "progress": min(100, (current_value / m) * 100),
        })
    
    return {
        "current_value": current_value,
        "milestones": milestone_status,
        "next_milestone": next((m["target"] for m in milestone_status if not m["completed"]), None),
        "completed_count": sum(1 for m in milestone_status if m["completed"]),
    }


@router.post("/milestones/add")
async def add_milestone(value: float) -> Dict:
    """Adds a custom milestone."""
    if value not in _portfolio_goals["milestones"]:
        _portfolio_goals["milestones"].append(value)
        _portfolio_goals["milestones"].sort()
    return await get_milestones()


@router.get("/alerts")
async def get_portfolio_alerts() -> List[Dict]:
    """Returns active portfolio alerts."""
    holdings = await get_portfolio_holdings()
    risk = await get_risk_analysis()
    
    alerts = []
    
    # Concentration alert
    if risk.get("concentration_risk") == "HIGH":
        alerts.append({
            "type": "warning",
            "title": "High Concentration Risk",
            "message": f"Single asset exceeds {risk.get('max_single_asset_pct', 0):.0f}% of portfolio",
            "severity": "high",
        })
    
    # Low diversification
    if risk.get("diversification_score", 100) < 40:
        alerts.append({
            "type": "info",
            "title": "Low Diversification",
            "message": "Consider adding more assets to reduce risk",
            "severity": "medium",
        })
    
    # Goal progress
    goals = await get_portfolio_goals()
    if goals.get("progress_pct", 0) > 80:
        alerts.append({
            "type": "success",
            "title": "Goal Almost Reached!",
            "message": f"You're {goals['progress_pct']:.1f}% to your ${goals['target_value']:,} goal",
            "severity": "low",
        })
    
    return alerts


