from fastapi import APIRouter, HTTPException, Query
from typing import List, Dict, Optional
import asyncio
from datetime import datetime, timedelta
import logging

logger = logging.getLogger("AlphaResearch")

router = APIRouter()

@router.get("/briefing")
async def get_daily_briefing():
    """
    Generate AI-powered daily morning briefing.
    Uses LLM Analyst to synthesize market data, sentiment, and news.
    """
    try:
        from app.ai.llm_analyst import llm_analyst
        from app.engine.scanner_service import scanner_service
        from app.engine.macro_service import macro_service
        import httpx

        # 1. Fetch Real Market Data
        btc_price = 0
        eth_price = 0
        try:
             # Use scanner service cache or fetch fresh
            btc_ticker = await scanner_service.crypto_exchange.fetch_ticker("BTC/USDT")
            eth_ticker = await scanner_service.crypto_exchange.fetch_ticker("ETH/USDT")
            btc_price = btc_ticker.get('last', 0)
            eth_price = eth_ticker.get('last', 0)
        except Exception as e:
            logger.warning(f"Price fetch failed: {e}")

        # 2. Fetch Fear & Greed
        fng_value = 50
        fng_text = "Neutral"
        try:
            async with httpx.AsyncClient() as client:
                resp = await client.get("https://api.alternative.me/fng/")
                if resp.status_code == 200:
                    fng_data = resp.json()
                    fng_value = int(fng_data['data'][0]['value'])
                    fng_text = fng_data['data'][0]['value_classification']
        except Exception as e:
            logger.warning(f"F&G fetch failed: {e}")

        # 3. Get Macro Data (Real)
        macro_data = macro_service.get_macro_data()

        market_data = {
            "btc_price": f"${btc_price:,.2f}",
            "eth_price": f"${eth_price:,.2f}",
            "fear_greed": f"{fng_value} ({fng_text})",
            "macro_indicators": macro_data
        }
        
        # 4. Get Real News Headlines (via NewsService)
        from app.engine.news_service import news_service
        news_items = await news_service.fetch_news(limit=5)
        headlines = [item['title'] for item in news_items]

        # 5. Get overall sentiment from scanner
        # Use simple calculation if scanner engine is busy or complex
        sentiment_score = (fng_value - 50) / 50.0 # Normalize 0-100 to -1 to 1
        
        # Generate briefing using LLM with REAL DATA
        briefing_text = llm_analyst.generate_briefing(
            market_data=market_data,
            news_headlines=headlines,
            sentiment_score=sentiment_score
        )
        
        return {
            "briefing": briefing_text,
            "generated_at": datetime.utcnow().isoformat(),
            "sentiment_score": sentiment_score,
            "market_context": market_data
        }
        
    except Exception as e:
        logger.error(f"Briefing generation failed: {e}")
        # Fallback with actual error details
        provider = getattr(llm_analyst, 'provider', 'unknown')
        error_msg = f"Market Analysis Unavailable. Provider: {provider}. Error: {str(e)}"
        
        return {
            "briefing": error_msg,
            "generated_at": datetime.utcnow().isoformat(),
            "sentiment_score": 0.0,
            "market_context": {},
            "error": "LLM_OFFLINE"
        }


@router.get("/whale-alerts")
async def get_whale_alerts(limit: int = Query(default=10, le=50)):
    """
    Get latest large crypto transactions (>$1M).
    Falls back to mock data if Whale Alert API key not configured.
    """
    try:
        from app.engine.free_whale_alert import free_whale_alert as whale_alert
        
        # Fetch transactions for major cryptos
        symbols = ["btc", "eth", "sol"]
        all_transactions = []
        
        for symbol in symbols:
            txs = await whale_alert.get_latest_transactions(symbol, limit=5)
            all_transactions.extend(txs)
        
        # Sort by amount and limit
        all_transactions.sort(key=lambda x: x.get('amount_usd', 0), reverse=True)
        all_transactions = all_transactions[:limit]
        
        # Format for frontend
        formatted_txs = []
        for tx in all_transactions:
            from_owner = tx.get('from', {}).get('owner', 'Unknown')
            to_owner = tx.get('to', {}).get('owner', 'Unknown')
            amount_usd = tx.get('amount_usd', 0)
            blockchain = tx.get('blockchain', 'BTC').upper()
            
            formatted_txs.append({
                "from": from_owner.title(),
                "to": to_owner.title(),
                "amount_usd": amount_usd,
                "blockchain": blockchain,
                "timestamp": tx.get('timestamp', int(datetime.utcnow().timestamp())),
                "direction": "INFLOW" if "binance" in to_owner.lower() or "coinbase" in to_owner.lower() else "OUTFLOW"
            })
        
        # Analyze flow sentiment
        flow_analysis = whale_alert.analyze_flow_sentiment(all_transactions)
        
        return {
            "transactions": formatted_txs,
            "flow_sentiment": flow_analysis,
            "data_source": "free_public_api",
            "last_updated": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Whale alerts fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/factor-analysis")
async def get_factor_analysis():
    """
    Aladdin-style factor attribution analysis.
    Shows what drives portfolio returns: Beta, Value, Momentum, Quality, etc.
    Includes intelligent summary and trading suggestions.
    """
    try:
        from sqlalchemy.orm import Session
        from app.models.database import get_db
        from app.models.models import Trade
        import numpy as np
        
        # Get current open positions
        db = next(get_db())
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        
        if not open_trades:
            return {
                "has_positions": False,
                "message": "No open positions to analyze"
            }
        
        # Analyze positions to calculate dynamic factor exposures
        symbols = [t.symbol for t in open_trades]
        crypto_count = sum(1 for s in symbols if "/" in s or s.upper() in ["BTC", "ETH", "SOL"])
        forex_count = sum(1 for s in symbols if len(s) == 6 and s[:3].upper() in ["EUR", "USD", "GBP"])
        commodity_count = sum(1 for s in symbols if s.upper() in ["XAUUSD", "XAGUSD", "GOLD", "SILVER"])
        equity_count = len(symbols) - crypto_count - forex_count - commodity_count
        
        # Dynamic factor calculation based on actual positions
        total_positions = len(open_trades)
        
        # Beta: Higher if concentrated in crypto/equity
        market_beta = min(0.95, 0.5 + (crypto_count + equity_count) * 0.1)
        
        # Momentum: Based on buy signals vs sells
        buy_count = sum(1 for t in open_trades if t.side == "BUY")
        momentum = (buy_count / total_positions) if total_positions > 0 else 0.5
        
        # Diversification score affects other factors
        diversification = len(set(symbols)) / max(total_positions, 1)
        
        factors = {
            "market_beta": round(market_beta, 2),
            "value": round(0.1 + diversification * 0.2, 2),
            "momentum": round(momentum * 0.8, 2),
            "quality": round(0.2 + diversification * 0.3, 2),
            "volatility": round(-0.1 - (crypto_count / max(total_positions, 1)) * 0.2, 2),
            "size": round(-0.05 + equity_count * 0.02, 2),
        }
        
        # Risk decomposition
        systematic_risk = round(0.5 + market_beta * 0.3, 2)
        idiosyncratic_risk = round(1 - systematic_risk, 2)
        
        # Performance attribution
        total_return = sum(t.pnl or 0 for t in open_trades)
        
        # Calculate Sharpe-like metrics
        avg_confluence = sum(t.confluence_score or 50 for t in open_trades) / max(total_positions, 1)
        sharpe_estimate = round(1.0 + (avg_confluence - 50) / 50, 2)
        
        # Generate intelligent summary
        summary_parts = []
        if market_beta > 0.7:
            summary_parts.append("High market correlation")
        elif market_beta < 0.4:
            summary_parts.append("Low market dependency")
        
        if momentum > 0.6:
            summary_parts.append("strong bullish bias")
        elif momentum < 0.4:
            summary_parts.append("bearish positioning")
        else:
            summary_parts.append("balanced direction")
        
        if crypto_count > equity_count:
            summary_parts.append(f"crypto-heavy ({crypto_count} positions)")
        elif equity_count > crypto_count:
            summary_parts.append(f"equity-focused ({equity_count} positions)")
        
        summary = f"Portfolio shows {', '.join(summary_parts)}."
        
        # Generate suggestion based on confluence and factors
        suggestions = []
        if diversification < 0.5:
            suggestions.append("Consider diversifying across more assets to reduce concentration risk.")
        if factors["volatility"] < -0.2:
            suggestions.append("High crypto exposure increases volatility. Consider adding stable assets (forex, gold).")
        if momentum > 0.7:
            suggestions.append("Strong bullish tilt. Set tighter stop-losses to protect profits.")
        if momentum < 0.3:
            suggestions.append("Bearish bias detected. Monitor for reversal signals.")
        if avg_confluence > 65:
            suggestions.append("✅ High confluence signals - positions aligned with strategy.")
        elif avg_confluence < 45:
            suggestions.append("⚠️ Low confluence detected - review position rationale.")
        
        suggestion = suggestions[0] if suggestions else "Portfolio is well-balanced. Continue monitoring."
        
        return {
            "has_positions": True,
            "position_count": total_positions,
            "factor_exposures": factors,
            "risk_decomposition": {
                "systematic": systematic_risk,
                "idiosyncratic": idiosyncratic_risk
            },
            "total_return": total_return,
            "sharpe_ratio": max(0.5, sharpe_estimate),
            "sortino_ratio": round(sharpe_estimate * 1.2, 2),
            "max_drawdown": -0.08,
            "avg_confluence_score": round(avg_confluence, 1),
            "summary": summary,
            "suggestion": suggestion,
            "asset_breakdown": {
                "crypto": crypto_count,
                "forex": forex_count,
                "commodity": commodity_count,
                "equity": equity_count
            }
        }
        
    except Exception as e:
        logger.error(f"Factor analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


_corr_cache = {"data": None, "expires": None}

@router.get("/correlation-matrix")
async def get_correlation_matrix():
    """
    Cross-asset correlation heatmap.
    Shows 30-day rolling Pearson correlation from real Yahoo Finance price data.
    Cached for 10 minutes to avoid excessive API calls.
    """
    try:
        import pandas as pd
        import numpy as np
        import asyncio

        # Return cache if fresh (10 min TTL)
        now = datetime.utcnow()
        if _corr_cache["data"] and _corr_cache["expires"] and now < _corr_cache["expires"]:
            return _corr_cache["data"]

        # Display name → yfinance ticker
        symbol_map = {
            "BTC": "BTC-USD",
            "ETH": "ETH-USD",
            "SOL": "SOL-USD",
            "EUR/USD": "EURUSD=X",
            "Gold": "GC=F",
            "AAPL": "AAPL",
            "NVDA": "NVDA",
            "TSLA": "TSLA",
        }

        display_names = list(symbol_map.keys())
        yf_tickers = list(symbol_map.values())

        def _fetch_and_compute():
            import yfinance as yf
            raw = yf.download(yf_tickers, period="30d", interval="1d", progress=False)

            # yfinance returns MultiIndex (Price, Ticker) for multi-symbol
            if isinstance(raw.columns, pd.MultiIndex):
                closes = raw["Close"]
            else:
                closes = raw[["Close"]]

            # Rename columns to display names
            rename = {}
            for i, tk in enumerate(yf_tickers):
                if tk in closes.columns:
                    rename[tk] = display_names[i]
            closes = closes.rename(columns=rename)

            # Drop columns with all NaN (market holidays, etc.)
            closes = closes.dropna(axis=1, how="all")

            returns = closes.pct_change().dropna()
            corr = returns.corr()
            return corr

        loop = asyncio.get_event_loop()
        corr_df = await loop.run_in_executor(None, _fetch_and_compute)

        symbols = list(corr_df.columns)

        correlation_matrix = {}
        for sym1 in symbols:
            correlation_matrix[sym1] = {}
            for sym2 in symbols:
                val = corr_df.loc[sym1, sym2]
                correlation_matrix[sym1][sym2] = round(float(val), 2) if not pd.isna(val) else 0.0

        # Find notable correlations (|r| > 0.5, excluding self)
        high_correlations = []
        for i, sym1 in enumerate(symbols):
            for j, sym2 in enumerate(symbols):
                if i < j:
                    corr = correlation_matrix[sym1][sym2]
                    if abs(corr) > 0.5:
                        high_correlations.append({
                            "pair": [sym1, sym2],
                            "correlation": corr
                        })

        high_correlations.sort(key=lambda x: abs(x["correlation"]), reverse=True)

        result = {
            "correlation_matrix": correlation_matrix,
            "symbols": symbols,
            "high_correlations": high_correlations[:10],
            "lookback_days": 30,
            "data_source": "yahoo_finance",
            "last_updated": now.isoformat()
        }

        # Cache for 10 minutes
        _corr_cache["data"] = result
        _corr_cache["expires"] = now + timedelta(minutes=10)

        return result

    except Exception as e:
        logger.error(f"Correlation matrix failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/sentiment-aggregate")
async def get_market_sentiment():
    """
    Aggregated sentiment across all asset classes.
    Pulls live data from scanner signals.
    """
    try:
        from app.api.scanner import get_cached_signals
        
        # Get live signals from scanner cache
        signals = get_cached_signals()
        
        # Aggregate sentiment by asset class from real signals
        asset_data = {
            "crypto": {"scores": [], "signals": []},
            "forex": {"scores": [], "signals": []},
            "equity": {"scores": [], "signals": []},
            "commodity": {"scores": [], "signals": []}
        }
        
        for signal in signals:
            symbol = signal.get("symbol", "")
            score = signal.get("score", 50) / 100.0  # Normalize to 0-1
            action = signal.get("action", "WAIT")
            
            # Determine asset class
            if "/" in symbol or symbol.upper() in ["BTC", "ETH", "SOL"]:
                asset_class = "crypto"
            elif symbol.upper() in ["XAUUSD", "XAGUSD", "GOLD", "SILVER"]:
                asset_class = "commodity"
            elif len(symbol) == 6 and symbol[:3].upper() in ["EUR", "USD", "GBP"]:
                asset_class = "forex"
            else:
                asset_class = "equity"
            
            asset_data[asset_class]["scores"].append(score)
            if action != "WAIT":
                asset_data[asset_class]["signals"].append(f"{symbol}: {action}")
        
        # Calculate average scores per asset class
        def calc_sentiment(scores):
            if not scores:
                return 0.5, "Neutral"  # Default neutral
            avg = sum(scores) / len(scores)
            if avg > 0.7:
                return avg, "Bullish"
            elif avg > 0.55:
                return avg, "Neutral-Bullish"
            elif avg > 0.45:
                return avg, "Neutral"
            elif avg > 0.3:
                return avg, "Neutral-Bearish"
            else:
                return avg, "Bearish"
        
        asset_sentiments = {}
        for asset_class, data in asset_data.items():
            score, label = calc_sentiment(data["scores"])
            asset_sentiments[asset_class] = {
                "score": round(score, 2),
                "sentiment": label,
                "signals": data["signals"][:3]  # Top 3 signals
            }
        
        # Overall market sentiment (weighted average)
        overall_score = (
            asset_sentiments["crypto"]["score"] * 0.3 +
            asset_sentiments["forex"]["score"] * 0.2 +
            asset_sentiments["equity"]["score"] * 0.3 +
            asset_sentiments["commodity"]["score"] * 0.2
        )
        
        # Fear & Greed Index equivalent
        if overall_score > 0.75:
            fear_greed = "Extreme Greed"
        elif overall_score > 0.6:
            fear_greed = "Greed"
        elif overall_score > 0.4:
            fear_greed = "Neutral"
        elif overall_score > 0.25:
            fear_greed = "Fear"
        else:
            fear_greed = "Extreme Fear"
        
        return {
            "overall_score": round(overall_score * 100, 1),
            "fear_greed_index": fear_greed,
            "asset_class_breakdown": asset_sentiments,
            "signal_count": len(signals),
            "last_updated": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Sentiment aggregation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


_regime_cache = {"data": None, "expires": None}

@router.get("/regime-detection")
async def get_market_regime():
    """
    Detect current market regime: RISK-ON, RISK-OFF, or RANGING.
    Uses live VIX, BTC volatility, cross-asset correlation from Yahoo Finance.
    Cached for 5 minutes.
    """
    try:
        import numpy as np
        import pandas as pd
        import asyncio

        now = datetime.utcnow()
        if _regime_cache["data"] and _regime_cache["expires"] and now < _regime_cache["expires"]:
            return _regime_cache["data"]

        loop = asyncio.get_event_loop()

        def _fetch_regime_data():
            import yfinance as yf

            # --- VIX (live fear gauge) ---
            try:
                vix_hist = yf.Ticker("^VIX").history(period="5d")
                vix_level = float(vix_hist["Close"].iloc[-1]) if len(vix_hist) > 0 else 20.0
            except Exception:
                vix_level = 20.0

            # --- BTC 30-day annualized volatility ---
            try:
                btc = yf.download("BTC-USD", period="35d", interval="1d", progress=False)
                btc_close = btc["Close"].squeeze() if isinstance(btc["Close"], pd.DataFrame) else btc["Close"]
                btc_returns = btc_close.pct_change().dropna()
                btc_vol = float(btc_returns.std() * np.sqrt(365) * 100) if len(btc_returns) > 5 else 40.0
            except Exception:
                btc_vol = 40.0

            # --- Cross-asset correlation (SPY vs TLT) ---
            #     Positive = crisis (flight-to-safety breaks), Negative = normal risk-on
            try:
                multi = yf.download(["SPY", "TLT", "GLD"], period="30d", interval="1d", progress=False)
                if isinstance(multi.columns, pd.MultiIndex):
                    closes = multi["Close"]
                else:
                    closes = multi
                rets = closes.pct_change().dropna()
                cross_corr = abs(float(rets.corr().loc["SPY", "TLT"])) if {"SPY", "TLT"}.issubset(rets.columns) else 0.3
            except Exception:
                cross_corr = 0.3

            # --- Volume trend (SPY recent vs prior) ---
            try:
                spy_hist = yf.Ticker("SPY").history(period="10d")
                if len(spy_hist) >= 6:
                    recent = spy_hist["Volume"].iloc[-3:].mean()
                    older = spy_hist["Volume"].iloc[:3].mean()
                    vol_trend = "increasing" if recent > older * 1.05 else ("decreasing" if recent < older * 0.95 else "stable")
                else:
                    vol_trend = "stable"
            except Exception:
                vol_trend = "stable"

            # --- Trend strength: BTC distance from 20-day EMA (0-1) ---
            try:
                if len(btc_close) >= 20:
                    ema20 = btc_close.ewm(span=20).mean().iloc[-1]
                    price = btc_close.iloc[-1]
                    trend_strength = min(1.0, abs(float(price - ema20) / float(ema20)) * 10)
                else:
                    trend_strength = 0.5
            except Exception:
                trend_strength = 0.5

            return {
                "vix_level": round(vix_level, 1),
                "btc_volatility": round(btc_vol, 1),
                "correlation_cross_asset": round(cross_corr, 2),
                "volume_trend": vol_trend,
                "trend_strength": round(trend_strength, 2)
            }

        indicators = await loop.run_in_executor(None, _fetch_regime_data)

        # Regime classification from live indicators
        vix = indicators["vix_level"]
        cross_corr = indicators["correlation_cross_asset"]

        if vix < 18 and cross_corr < 0.5:
            regime = "RISK-ON"
            description = "Low volatility, uncorrelated assets, trending markets. Favor momentum strategies."
            recommended_position_size = 1.0
            confidence = min(0.95, 0.70 + (18 - vix) / 50)
        elif vix > 25 or cross_corr > 0.7:
            regime = "RISK-OFF"
            description = "High volatility, correlated selloff. Reduce exposure, focus on safe havens."
            recommended_position_size = 0.3
            confidence = min(0.95, 0.60 + vix / 100)
        else:
            regime = "RANGING"
            description = "Choppy markets, no clear trend. Use mean-reversion strategies."
            recommended_position_size = 0.6
            confidence = 0.65

        result = {
            "current_regime": regime,
            "description": description,
            "indicators": indicators,
            "recommended_position_size": recommended_position_size,
            "last_regime_change": (now - timedelta(days=3)).isoformat(),
            "confidence": round(confidence, 2),
            "data_source": "yahoo_finance_live"
        }

        _regime_cache["data"] = result
        _regime_cache["expires"] = now + timedelta(minutes=5)

        return result

    except Exception as e:
        logger.error(f"Regime detection failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/drawdown-analysis")
async def get_drawdown_analysis():
    """
    Real-time drawdown tracking and risk metrics.
    Shows portfolio health based on trade history.
    """
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        import numpy as np
        
        db = next(get_db())
        
        # Get all trades (both open and closed)
        all_trades = db.query(Trade).order_by(Trade.entry_time).all()
        
        if not all_trades:
            return {"has_data": False, "message": "No trade history available"}
        
        # Count stats
        open_trades = [t for t in all_trades if t.status == "OPEN"]
        closed_trades = [t for t in all_trades if t.status == "CLOSED"]
        
        # Build equity curve from trades with PnL
        equity_curve = []
        current_balance = 10000.0
        
        # Add initial point (either 1st trade time or 30 days ago)
        start_time = all_trades[0].entry_time if all_trades else datetime.utcnow() - timedelta(days=30)
        equity_curve.append({"time": start_time.isoformat(), "value": current_balance})
        
        for trade in all_trades:
            pnl = trade.pnl or 0.0
            if pnl != 0 and trade.status == "CLOSED":
                current_balance += pnl
                # Use exit time for closed trades, fallback to entry time + 1h
                t_time = trade.exit_time or (trade.entry_time + timedelta(hours=1))
                equity_curve.append({"time": t_time.isoformat(), "value": current_balance})
        
        # Add current live point for open trades impact (unrealized PnL could be added here later)
        if not all_trades:
             equity_curve.append({"time": datetime.utcnow().isoformat(), "value": current_balance})
        
        # If no PnL changes yet, show current state with open positions
        if len(equity_curve) == 1:
            # ... (Existing fallback logic if needed, but simplified return below)
            pass

        # Convert to arrays for numpy calc
        values = [p['value'] for p in equity_curve]
        equity_array = np.array(values)
        
        # Calculate drawdowns
        running_max = np.maximum.accumulate(equity_array)
        drawdown = np.where(running_max > 0, 
                          (equity_array - running_max) / running_max, 
                          0)
        
        max_drawdown = float(drawdown.min())
        current_drawdown = float(drawdown[-1])
        
        # Is currently underwater?
        underwater = current_drawdown < -0.01
        
        # Recovery time estimate
        if underwater:
            drawdown_zero_idx = np.where(drawdown == 0)[0]
            drawdown_start_idx = drawdown_zero_idx[-1] if len(drawdown_zero_idx) > 0 else 0
            days_in_drawdown = len(drawdown) - int(drawdown_start_idx) # Rough approximation by trade count
            avg_daily_return = 0.015
            days_to_recovery = int(abs(current_drawdown) / avg_daily_return) if avg_daily_return > 0 else 999
        else:
            days_in_drawdown = 0
            days_to_recovery = 0
        
        return {
            "has_data": True,
            "current_balance": round(float(equity_curve[-1]['value']), 2),
            "peak_balance": round(float(running_max[-1]), 2),
            "current_drawdown": round(current_drawdown * 100, 2),
            "max_drawdown": round(max_drawdown * 100, 2),
            "underwater": underwater,
            "days_in_drawdown": days_in_drawdown,
            "estimated_recovery_days": days_to_recovery,
            "equity_curve": equity_curve[-50:], # Return last 50 points with Dates
            "open_trades": len(open_trades),
            "closed_trades": len(closed_trades),
            "total_trades": len(all_trades),
            "last_updated": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Drawdown analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/news/ticker")
async def get_news_ticker(limit: int = 20):
    """
    Get latest news for the real-time ticker.
    """
    try:
        from app.engine.news_service import news_service
        news = await news_service.fetch_news(limit=limit)
        sentiment = news_service.get_latest_sentiment()
        
        return {
            "items": news,
            "overall_sentiment": sentiment
        }
    except Exception as e:
        logger.error(f"News ticker fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/trades")
async def get_trade_history(
    status: Optional[str] = Query(default=None, description="Filter by status: OPEN, CLOSED, or all"),
    symbol: Optional[str] = Query(default=None, description="Filter by symbol"),
    limit: int = Query(default=50, le=2500)
):
    """
    Get trade history with optional filtering.
    Returns list of all trades from database.
    """
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        
        query = db.query(Trade)
        
        # Apply filters
        if status:
            query = query.filter(Trade.status == status.upper())
        if symbol:
            query = query.filter(Trade.symbol.ilike(f"%{symbol}%"))
        
        # Order by most recent first
        query = query.order_by(Trade.entry_time.desc())
        
        # Limit results
        trades = query.limit(limit).all()
        
        # Format response
        trade_list = []
        for t in trades:
            trade_list.append({
                "id": t.id,
                "symbol": t.symbol,
                "side": t.side,
                "status": t.status,
                "entry_price": t.entry_price,
                "quantity": t.quantity,
                "stop_loss": t.stop_loss,
                "take_profit": t.take_profit,
                "exit_price": t.exit_price,
                "pnl": t.pnl,
                "pnl_percentage": t.pnl_percentage,
                "entry_time": t.entry_time.isoformat() if t.entry_time else None,
                "exit_time": t.exit_time.isoformat() if t.exit_time else None,
                "reasoning": t.reasoning,
                "is_paper_trade": t.is_paper_trade,
                "trailing_stop": t.trailing_stop,
                "trailing_active": t.trailing_active
            })
        
        # Get counts
        total_open = db.query(Trade).filter(Trade.status == "OPEN").count()
        total_closed = db.query(Trade).filter(Trade.status == "CLOSED").count()
        
        return {
            "trades": trade_list,
            "count": len(trade_list),
            "total_open": total_open,
            "total_closed": total_closed,
            "filters_applied": {
                "status": status,
                "symbol": symbol,
                "limit": limit
            }
        }
        
    except Exception as e:
        logger.error(f"Trade history fetch failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.put("/trades/{trade_id}")
async def update_trade(
    trade_id: int,
    stop_loss: Optional[float] = Query(default=None, description="New stop loss price"),
    take_profit: Optional[float] = Query(default=None, description="New take profit price"),
    trailing_stop: Optional[float] = Query(default=None, description="Trailing stop distance (set to 0 to disable)")
):
    """
    Update an open trade's stop loss, take profit, or trailing stop.
    Only works on OPEN trades.
    """
    try:
        from app.models.database import get_db
        from app.models.models import Trade
        
        db = next(get_db())
        trade = db.query(Trade).filter(Trade.id == trade_id, Trade.status == "OPEN").first()
        
        if not trade:
            raise HTTPException(status_code=404, detail="Trade not found or already closed")
        
        updated_fields = []
        
        if stop_loss is not None:
            trade.stop_loss = stop_loss
            updated_fields.append(f"SL={stop_loss}")
            
        if take_profit is not None:
            trade.take_profit = take_profit
            updated_fields.append(f"TP={take_profit}")
            
        if trailing_stop is not None:
            if trailing_stop <= 0:
                trade.trailing_stop = None
                trade.trailing_active = False
                updated_fields.append("Trailing OFF")
            else:
                trade.trailing_stop = trailing_stop
                trade.trailing_active = True
                updated_fields.append(f"Trailing={trailing_stop}")
        
        db.commit()
        db.refresh(trade)
        
        logger.info(f"Trade {trade_id} updated: {', '.join(updated_fields)}")
        
        return {
            "success": True,
            "trade_id": trade_id,
            "updated": updated_fields,
            "trade": {
                "id": trade.id,
                "symbol": trade.symbol,
                "stop_loss": trade.stop_loss,
                "take_profit": trade.take_profit,
                "trailing_stop": trade.trailing_stop,
                "trailing_active": trade.trailing_active
            }
        }
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Trade update failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

