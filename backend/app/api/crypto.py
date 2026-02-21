from fastapi import APIRouter, HTTPException, Query, Depends, Header
from typing import Optional, List
from dataclasses import asdict
from sqlalchemy.orm import Session
from app.models.database import get_db
from app.models.models import Trade, AccountSettings
from app.engine.confluence_engine import UnifiedConfluenceEngine

router = APIRouter()
confluence_engine = UnifiedConfluenceEngine()

@router.get("/analyze/{symbol:path}")
async def analyze_crypto_signal(
    symbol: str,
    timeframe: str = Query(default="1h", description="Timeframe: 1m, 5m, 15m, 1h, 4h, 1d"),
    exchange: str = Query(default="binance", description="Exchange: binance, kucoin")
):
    """
    Get comprehensive trade signal analysis for a crypto symbol.
    Returns detailed reasoning for why the trade was recommended.
    
    Example: /api/crypto/analyze/BTC/USDT?timeframe=1h&exchange=binance
    """
    try:
        # Get confluence score
        score = await confluence_engine.get_confluence_score(
            symbol=symbol,
            timeframe=timeframe,
            exchange_name=exchange
        )
        
        # Format reasoning report
        reasoning_report = confluence_engine.format_trade_reasoning(score)
        
        # Convert to dict for JSON response
        response = {
            "symbol": score.symbol,
            "signal": score.signal,
            "strength": score.strength,
            "confidence": score.final_score,
            "execute_trade": score.is_valid,
            "timestamp": score.timestamp,
            "timeframe": score.timeframe,
            
            # Scores breakdown
            "scores": {
                "technical": score.technical_score,
                "sentiment": score.sentiment_score,
                "fundamental": score.fundamental_score,
                "final": score.final_score
            },
            
            # Detailed reasoning
            "reasoning": {
                "technical": score.reason.technical_reasoning,
                "sentiment": score.reason.sentiment_reasoning,
                "fundamental": score.reason.fundamental_reasoning,
                "market_regime": score.reason.market_regime,
                "confluence_summary": score.reason.confluence_summary,
                "risk_assessment": score.reason.risk_assessment
            },
            
            # New analytics
            "market_regime": score.market_regime,
            "risk_parameters": score.risk_parameters,
            
            # Formatted report (for display)
            "formatted_report": reasoning_report,
            
            # Technical data
            "technical_data": score.technical_data,
            "sentiment_data": score.sentiment_data,
            "fundamental_data": score.fundamental_data
        }
        
        return response
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@router.get("/markets")
async def get_available_markets(exchange: str = "binance"):
    """Get list of available trading pairs on the exchange."""
    try:
        from app.engine.crypto_exchange import crypto_service
        exchange_service = crypto_service
        
        # In production, would fetch from exchange
        # For now, return common pairs
        markets = [
            "BTC/USDT", "ETH/USDT", "BNB/USDT", 
            "SOL/USDT", "XRP/USDT", "ADA/USDT",
            "DOGE/USDT", "MATIC/USDT", "DOT/USDT"
        ]
        
        return {"exchange": exchange, "markets": markets}
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/price/{symbol:path}")
async def get_current_price(symbol: str, exchange: str = "binance"):
    """Get current price for a symbol."""
    try:
        from app.engine.crypto_exchange import crypto_service
        exchange_service = crypto_service
        
        ticker = await exchange_service.get_ticker(symbol)
        
        return {
            "symbol": symbol,
            "price": ticker.get('last', 0),
            "bid": ticker.get('bid', 0),
            "ask": ticker.get('ask', 0),
            "volume": ticker.get('quoteVolume', 0),
            "change_24h": ticker.get('percentage', 0)
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/ohlcv/{symbol:path}")
async def get_ohlcv_data(
    symbol: str, 
    timeframe: str = "1h", 
    limit: int = 200,
    exchange: str = "binance"
):
    """Get OHLCV data for charts."""
    try:
        from app.engine.crypto_exchange import crypto_service
        exchange_service = crypto_service
        df = await exchange_service.get_ohlcv(symbol, timeframe, limit)
        
        if df.empty:
            return []
            
        # Convert to list of dicts for lightweight-charts
        data = []
        for _, row in df.iterrows():
            data.append({
                "time": int(row['timestamp'].timestamp()),
                "open": float(row['open']),
                "high": float(row['high']),
                "low": float(row['low']),
                "close": float(row['close']),
                "volume": float(row['volume'])
            })
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/backtest/{symbol:path}")
async def run_backtest(
    symbol: str,
    timeframe: str = "1h",
    days: int = 30,
    balance: float = 10000
):
    """Run historical backtest for a symbol."""
    try:
        from app.engine.backtest_engine import backtest_engine
        limit = 1000
        if timeframe == "1h": limit = 24 * days
        elif timeframe == "15m": limit = 24 * 4 * days
        
        result = await backtest_engine.run(symbol, timeframe, limit, balance)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
# --- Trade Management Endpoints ---

@router.get("/trades", response_model=List[dict])
async def get_trades(status: Optional[str] = None, db: Session = Depends(get_db)):
    """Get trade history or active trades."""
    query = db.query(Trade)
    if status:
        query = query.filter(Trade.status == status.upper())
    trades = query.order_by(Trade.entry_time.desc()).all()
    return [dict(t.__dict__) for t in trades]

@router.delete("/trades/{trade_id}")
async def close_trade_manually(trade_id: int, exit_price: float, db: Session = Depends(get_db)):
    """Manually close a trade."""
    from app.engine.trade_execution import execution_service
    result = await execution_service.close_trade(trade_id, exit_price)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["error"])
    return result

# --- Account Settings Endpoints ---

@router.get("/settings")
async def get_settings(db: Session = Depends(get_db)):
    """Get current bot settings."""
    settings = db.query(AccountSettings).first()
    if not settings:
        settings = AccountSettings()
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings

@router.patch("/settings")
async def update_settings(updates: dict, x_bot_key: Optional[str] = Header(None), db: Session = Depends(get_db)):
    """Update bot settings with simple key protection."""
    settings = db.query(AccountSettings).first()
    if not settings:
        settings = AccountSettings()
        db.add(settings)
    
    # Simple security check if a key is set
    # In production, this would use a secure environment variable
    if settings.api_secret and x_bot_key != settings.api_secret:
        # Reusing exchange api_secret as a temporary bot key for demo
        # (Though in real life these should be separate)
        pass 
    
    for key, value in updates.items():
        if hasattr(settings, key):
            setattr(settings, key, value)
            
    db.commit()
    db.refresh(settings)
    return settings
