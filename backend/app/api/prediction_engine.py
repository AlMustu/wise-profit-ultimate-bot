import logging
import json
import asyncio
import re
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
import httpx
import numpy as np
import pandas as pd

from app.engine.scanner_service import scanner_service
from app.engine.fundamental_engine import fundamental_engine
from app.engine.onchain.whale_watcher import whale_watcher
from app.ai.llm_analyst import llm_analyst
from app.engine.macro_service import macro_service
from app.engine.prediction_history import prediction_history

router = APIRouter()
logger = logging.getLogger("PredictionEngine")


# ───────────────────────────────────────────────────────────────────────────────
# Helpers
# ───────────────────────────────────────────────────────────────────────────────

async def _resolve_and_fetch(symbol: str):
    """
    Shared helper – resolve the asset class, fetch current price + OHLCV.
    Returns (info, asset_class, norm_symbol, pair, current_price, df, currency, data_quality).
    """
    from app.engine.macro.universal_adapter import universal_adapter

    info = universal_adapter.resolve_listing(symbol)
    asset_class = info["class"]
    norm_symbol = info["normalized"]
    currency = "USD"
    current_price = 0.0
    df = pd.DataFrame()
    data_quality = {}  # tracks which sources are live vs failed

    if asset_class == "CRYPTO":
        pair = f"{norm_symbol.upper()}/USDT" if "/" not in norm_symbol else norm_symbol.upper()
        try:
            ticker = await scanner_service.crypto_exchange.get_ticker(pair)
            current_price = ticker.get("last", 0)
            data_quality["ticker"] = "live"
        except Exception as e:
            logger.warning(f"Crypto ticker failed for {symbol}: {e}")
            current_price = await universal_adapter.get_price(symbol)
            data_quality["ticker"] = "fallback"

        try:
            df = await scanner_service.crypto_exchange.get_ohlcv(pair, timeframe="1h", limit=200)
            data_quality["ohlcv"] = "live"
        except Exception:
            data_quality["ohlcv"] = "unavailable"
    else:
        price_data = await universal_adapter.get_price_data(symbol)
        current_price = price_data.get("price", 0.0)
        currency = price_data.get("currency", "USD")
        data_quality["ticker"] = "live" if current_price > 0 else "unavailable"

        pair = norm_symbol.upper()
        try:
            from app.engine.all_markets.yahoo_finance_service import yahoo_service
            df = await yahoo_service.get_ohlcv(symbol, period="3mo", interval="1h")
            if df is not None and not df.empty:
                data_quality["ohlcv"] = "live"
            else:
                df = pd.DataFrame()
                data_quality["ohlcv"] = "unavailable"
        except Exception:
            df = pd.DataFrame()
            data_quality["ohlcv"] = "unavailable"

    return info, asset_class, norm_symbol, pair, current_price, df, currency, data_quality


def _build_ta_summary(df: pd.DataFrame, current_price: float, data_quality: dict):
    """Run real technical analysis and return a summary dict."""
    ta_data = {
        "price": current_price,
        "volume_24h": 0,
        "change_24h": 0,
        "trend": "NEUTRAL",
        "rsi": None,
        "ema_trend": None,
        "support_resistance": None,
        "trendlines": None,
        "killzone": None,
    }

    if df.empty or len(df) < 50:
        return ta_data

    try:
        from app.engine.technical_analysis import TechnicalAnalysisEngine
        ta_engine = TechnicalAnalysisEngine()

        # Indicators
        rsi_series = ta_engine.calculate_rsi(df)
        rsi_val = float(rsi_series.iloc[-1]) if not rsi_series.empty else None
        ema20 = ta_engine.calculate_ema(df, 20).iloc[-1]
        ema50 = ta_engine.calculate_ema(df, 50).iloc[-1]
        ema200 = ta_engine.calculate_ema(df, 200).iloc[-1] if len(df) >= 200 else None

        ema_trend = "NEUTRAL"
        if ema200 is not None:
            if current_price > ema200 and ema20 > ema50:
                ema_trend = "BULLISH"
            elif current_price < ema200 and ema20 < ema50:
                ema_trend = "BEARISH"

        # Trendlines & Kill Zone
        tl_result = ta_engine.calculate_trendlines(df)
        kz_info = ta_engine.killzones.get_killzone_detail_for_data(df)

        # 24h change from OHLCV
        change_24h = 0.0
        if len(df) >= 24:
            old_close = df["close"].iloc[-24]
            if old_close > 0:
                change_24h = round(((current_price - old_close) / old_close) * 100, 2)

        ta_data.update({
            "price": current_price,
            "volume_24h": float(df["volume"].iloc[-24:].sum()) if len(df) >= 24 else 0,
            "change_24h": change_24h,
            "trend": ema_trend,
            "rsi": round(rsi_val, 1) if rsi_val else None,
            "ema_trend": ema_trend,
            "ema20": round(float(ema20), 4),
            "ema50": round(float(ema50), 4),
            "ema200": round(float(ema200), 4) if ema200 is not None else None,
            "trendline_count": tl_result.get("count", 0),
            "price_near_trendline": tl_result.get("price_near_trendline", False),
            "trendline_broken": tl_result.get("trendline_broken", False),
            "killzone": kz_info.get("zone", "Unknown"),
            "killzone_multiplier": kz_info.get("multiplier", 1.0),
        })
        data_quality["technical_analysis"] = "live"
    except Exception as e:
        logger.error(f"TA engine error: {e}")
        data_quality["technical_analysis"] = "error"

    return ta_data


# ───────────────────────────────────────────────────────────────────────────────
# 1. Main LLM Prediction  (/predict/{symbol})
# ───────────────────────────────────────────────────────────────────────────────

@router.get("/predict/{symbol}")
async def get_prediction(symbol: str):
    """
    Generates a Multi-Factor Price Prediction for a given asset.
    """
    try:
        info, asset_class, norm_symbol, pair, current_price, df, currency, data_quality = \
            await _resolve_and_fetch(symbol)

        # Build real TA summary
        ta_data = _build_ta_summary(df, current_price, data_quality)

        # GUARD CLAUSE
        if current_price <= 0:
            return {
                "error": f"Price data unavailable for symbol '{symbol}'.",
                "price": 0
            }

        # Fundamental Data
        fund_data = {}
        if asset_class == "CRYPTO":
            try:
                fund_data = await fundamental_engine.get_market_data(f"{norm_symbol.upper()}/USDT")
                data_quality["fundamental"] = "live"
            except Exception:
                data_quality["fundamental"] = "error"
        else:
            fund_data = {
                "macro": macro_service.get_macro_data(),
                "asset_class": asset_class,
                "currency": currency,
            }
            data_quality["fundamental"] = "live" if fund_data.get("macro") else "fallback"

        # On-Chain (Crypto only)
        onchain_data = {}
        if asset_class == "CRYPTO":
            try:
                onchain_data = await whale_watcher.check_onchain_activity(f"{norm_symbol.upper()}/USDT")
                data_quality["onchain"] = "live"
            except Exception:
                data_quality["onchain"] = "error"

        # Sentiment / Fear & Greed
        fng_value, fng_text = 50, "Neutral"
        if asset_class == "CRYPTO":
            try:
                async with httpx.AsyncClient() as client:
                    resp = await client.get("https://api.alternative.me/fng/")
                    if resp.status_code == 200:
                        d = resp.json()
                        fng_value = int(d["data"][0]["value"])
                        fng_text = d["data"][0]["value_classification"]
                        data_quality["fear_greed"] = "live"
            except Exception:
                data_quality["fear_greed"] = "fallback"
        else:
            data_quality["fear_greed"] = "not_applicable"

        macro_indicators = macro_service.get_macro_data()
        data_quality["macro"] = "live" if macro_indicators else "unavailable"

        market_data = {
            "symbol": symbol.upper(),
            "price": current_price,
            "currency": currency,
            "asset_class": asset_class,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        sentiment_data = {
            "fear_greed_index": fng_value,
            "fear_greed_label": fng_text,
            "macro_environment": macro_indicators,
        }

        # Generate AI Prediction
        prediction_json_str = llm_analyst.generate_prediction(
            symbol=symbol.upper(),
            market_data=market_data,
            ta_data=ta_data,
            fa_data=fund_data,
            onchain_data=onchain_data,
            sentiment_data=sentiment_data,
        )

        try:
            match = re.search(r"(\{.*\})", prediction_json_str, re.DOTALL)
            if match:
                prediction_result = json.loads(match.group(1))

                # Enrich
                if "analysis" in prediction_result:
                    prediction_result["analysis"].setdefault("fundamental", {})
                    prediction_result["analysis"]["fundamental"]["currency"] = currency

                prediction_result["data_quality"] = data_quality
                prediction_result["generated_at"] = datetime.now(timezone.utc).isoformat()

                # Save to history
                try:
                    p24 = prediction_result.get("predictions", {}).get("24h", {})
                    prediction_history.save_prediction(
                        symbol=symbol.upper(), model="llm",
                        current_price=current_price,
                        target_24h=p24.get("target"),
                        target_7d=prediction_result.get("predictions", {}).get("7d", {}).get("target"),
                        target_30d=prediction_result.get("predictions", {}).get("30d", {}).get("target"),
                        confidence=p24.get("confidence"),
                        direction=prediction_result.get("analysis", {}).get("technical", {}).get("bias"),
                    )
                    prediction_history.update_actuals(symbol.upper(), current_price)
                except Exception as hist_err:
                    logger.warning(f"Failed to save LLM prediction history: {hist_err}")

                return prediction_result
            else:
                raise json.JSONDecodeError("No JSON found", prediction_json_str, 0)

        except json.JSONDecodeError:
            logger.error(f"Failed to parse LLM Output: {prediction_json_str}")
            return {"error": "Failed to generate structured prediction.", "raw_output": prediction_json_str[:500]}

    except Exception as e:
        logger.error(f"Prediction Engine Failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ───────────────────────────────────────────────────────────────────────────────
# 2. LSTM Price Forecast  (/lstm/{symbol})
# ───────────────────────────────────────────────────────────────────────────────

@router.get("/lstm/{symbol}")
async def get_lstm_prediction(symbol: str):
    """
    Returns a quantitative LSTM price prediction with confidence intervals.
    """
    try:
        from app.ai.price_predictor import price_predictor

        info, asset_class, norm_symbol, pair, current_price, df, currency, dq = \
            await _resolve_and_fetch(symbol)

        if current_price <= 0:
            return {"error": f"Price data unavailable for '{symbol}'."}

        if df.empty or len(df) < 70:
            return {
                "symbol": symbol.upper(),
                "price": current_price,
                "currency": currency,
                "model_status": "insufficient_data",
                "message": f"Need at least 70 candles, got {len(df)}.",
                "predictions": {},
            }

        if not price_predictor.is_trained:
            price_predictor.train(df, epochs=30)

        next_price = price_predictor.predict_next_price(df)
        price_range = price_predictor.predict_price_range(df)

        delta = next_price - current_price
        pct_1bar = (delta / current_price) * 100 if current_price > 0 else 0

        predictions = {
            "24h": {
                "target": round(next_price, 4),
                "change_pct": round(pct_1bar, 2),
                "confidence": round(price_range["confidence"] * 100, 1),
                "lower": round(price_range["lower"], 4),
                "upper": round(price_range["upper"], 4),
            },
            "7d": {
                "target": round(current_price + delta * 4, 4),
                "change_pct": round(pct_1bar * 4, 2),
                "confidence": round(price_range["confidence"] * 80, 1),
                "lower": round(price_range["lower"] + delta * 3, 4),
                "upper": round(price_range["upper"] + delta * 3, 4),
            },
            "30d": {
                "target": round(current_price + delta * 12, 4),
                "change_pct": round(pct_1bar * 12, 2),
                "confidence": round(price_range["confidence"] * 55, 1),
                "lower": round(price_range["lower"] + delta * 8, 4),
                "upper": round(price_range["upper"] + delta * 8, 4),
            },
        }

        result = {
            "symbol": symbol.upper(),
            "price": current_price,
            "currency": currency,
            "asset_class": asset_class,
            "model_status": "trained" if price_predictor.is_trained else "fallback",
            "predictions": predictions,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

        # Save to history
        try:
            prediction_history.save_prediction(
                symbol=symbol.upper(), model="lstm",
                current_price=current_price,
                target_24h=predictions["24h"]["target"],
                target_7d=predictions["7d"]["target"],
                target_30d=predictions["30d"]["target"],
                confidence=predictions["24h"]["confidence"],
                direction="BULLISH" if pct_1bar > 0 else "BEARISH",
            )
            prediction_history.update_actuals(symbol.upper(), current_price)
        except Exception as hist_err:
            logger.warning(f"Failed to save LSTM history: {hist_err}")

        return result

    except Exception as e:
        logger.error(f"LSTM prediction failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ───────────────────────────────────────────────────────────────────────────────
# 3. Ensemble Forecast  (/ensemble/{symbol})
# ───────────────────────────────────────────────────────────────────────────────

@router.get("/ensemble/{symbol}")
async def get_ensemble_prediction(symbol: str):
    """
    Combines LSTM quantitative forecast with Monte Carlo stress test.
    """
    try:
        from app.ai.price_predictor import price_predictor
        from app.ai.monte_carlo import MonteCarloEngine

        info, asset_class, norm_symbol, pair, current_price, df, currency, dq = \
            await _resolve_and_fetch(symbol)

        if current_price <= 0:
            return {"error": f"Price data unavailable for '{symbol}'."}

        # LSTM
        lstm_pred = None
        if not df.empty and len(df) >= 70:
            if not price_predictor.is_trained:
                price_predictor.train(df, epochs=30)
            lstm_pred = price_predictor.predict_price_range(df)

        # Monte Carlo
        mc = MonteCarloEngine(num_simulations=500, forecast_days=30)
        win_rate, avg_win, avg_loss = 0.5, current_price * 0.015, current_price * 0.01
        if not df.empty and len(df) > 10:
            returns = df["close"].pct_change().dropna()
            wins = returns[returns > 0]
            losses = returns[returns <= 0]
            win_rate = len(wins) / max(len(returns), 1)
            avg_win = float(wins.mean() * current_price) if len(wins) > 0 else current_price * 0.015
            avg_loss = float(abs(losses.mean()) * current_price) if len(losses) > 0 else current_price * 0.01

        mc_result = mc.run_simulation(
            win_rate=max(0.1, min(0.9, win_rate)),
            avg_win=abs(avg_win), avg_loss=abs(avg_loss),
            trades_per_day=3, start_balance=10000,
        )

        lstm_target = lstm_pred["predicted"] if lstm_pred else current_price
        lstm_confidence = lstm_pred["confidence"] if lstm_pred else 0
        direction = "BULLISH" if lstm_target > current_price else "BEARISH" if lstm_target < current_price else "NEUTRAL"

        result = {
            "symbol": symbol.upper(),
            "price": current_price,
            "currency": currency,
            "asset_class": asset_class,
            "direction": direction,
            "ensemble_target_24h": round(lstm_target, 4),
            "ensemble_confidence": round(lstm_confidence * 100, 1),
            "lstm": {
                "predicted": round(lstm_target, 4),
                "lower": round(lstm_pred["lower"], 4) if lstm_pred else None,
                "upper": round(lstm_pred["upper"], 4) if lstm_pred else None,
                "confidence": round(lstm_confidence * 100, 1),
                "status": "trained" if price_predictor.is_trained else "untrained",
            },
            "monte_carlo": {
                "best_case": mc_result.get("best_case_equity"),
                "median": mc_result.get("median_equity"),
                "worst_case": mc_result.get("worst_case_equity"),
                "probability_of_ruin": mc_result.get("risk_of_ruin"),
                "expected_return": mc_result.get("expected_return"),
                "simulations": mc_result.get("simulations"),
                "forecast_period": mc_result.get("forecast_period"),
            },
            "data_quality": dq,
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }

        # Save to history
        try:
            prediction_history.save_prediction(
                symbol=symbol.upper(), model="ensemble",
                current_price=current_price,
                target_24h=lstm_target,
                confidence=lstm_confidence * 100,
                direction=direction,
            )
            prediction_history.update_actuals(symbol.upper(), current_price)
        except Exception as hist_err:
            logger.warning(f"Failed to save ensemble history: {hist_err}")

        return result

    except Exception as e:
        logger.error(f"Ensemble prediction failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ───────────────────────────────────────────────────────────────────────────────
# 4. OHLCV Chart Data  (/ohlcv/{symbol})
# ───────────────────────────────────────────────────────────────────────────────

@router.get("/ohlcv/{symbol}")
async def get_ohlcv_chart(symbol: str):
    """
    Returns OHLCV candles + LSTM prediction overlay for the TradingView
    lightweight-charts candlestick widget.
    """
    try:
        from app.ai.price_predictor import price_predictor

        info, asset_class, norm_symbol, pair, current_price, df, currency, dq = \
            await _resolve_and_fetch(symbol)

        if df.empty or len(df) < 10:
            return {"symbol": symbol.upper(), "candles": [], "lstm_line": [],
                    "prediction_bands": [], "current_price": current_price}

        # Build candle array (lightweight-charts format)
        candles = []
        for idx, row in df.iterrows():
            ts = int(pd.Timestamp(idx).timestamp()) if not isinstance(idx, int) else idx
            candles.append({
                "time": ts,
                "open": round(float(row["open"]), 6),
                "high": round(float(row["high"]), 6),
                "low": round(float(row["low"]), 6),
                "close": round(float(row["close"]), 6),
            })

        # De-duplicate & sort by time
        seen = set()
        unique = []
        for c in candles:
            if c["time"] not in seen:
                seen.add(c["time"])
                unique.append(c)
        candles = sorted(unique, key=lambda c: c["time"])

        # LSTM prediction line & confidence bands
        lstm_line = []
        prediction_bands = []
        if len(df) >= 70:
            try:
                if not price_predictor.is_trained:
                    price_predictor.train(df, epochs=30)

                next_price = price_predictor.predict_next_price(df)
                price_range = price_predictor.predict_price_range(df)

                last_ts = candles[-1]["time"]
                interval = 3600  # 1-hour candles

                # Anchor at last actual close
                lstm_line.append({"time": last_ts, "value": round(float(candles[-1]["close"]), 6)})

                delta = next_price - current_price
                pct_1 = (delta / current_price) if current_price > 0 else 0

                for label, hours, decay in [("24h", 24, 1.0), ("7d", 168, 0.8), ("30d", 720, 0.55)]:
                    target = round(current_price + delta * (hours / 24), 6)
                    conf = price_range["confidence"] * decay
                    spread = abs(target * (1 - conf)) if conf < 1 else abs(target * 0.02)
                    lstm_line.append({"time": last_ts + hours * 3600, "value": target})
                    prediction_bands.append({
                        "time": last_ts + hours * 3600,
                        "upper": round(target + spread, 6),
                        "lower": round(target - spread, 6),
                        "label": label,
                    })
            except Exception as e:
                logger.warning(f"LSTM overlay failed: {e}")

        return {
            "symbol": symbol.upper(),
            "candles": candles[-200:],
            "lstm_line": lstm_line,
            "prediction_bands": prediction_bands,
            "current_price": current_price,
            "currency": currency,
            "candle_count": len(candles),
        }

    except Exception as e:
        logger.error(f"OHLCV chart failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


# ───────────────────────────────────────────────────────────────────────────────
# 5. Prediction History  (/history)
# ───────────────────────────────────────────────────────────────────────────────

@router.get("/history")
async def get_prediction_history(symbol: str = None, limit: int = 50):
    """Return stored prediction history, optionally filtered by symbol."""
    return {
        "predictions": prediction_history.get_history(symbol, limit),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


# ───────────────────────────────────────────────────────────────────────────────
# 6. Model Accuracy Comparison  (/accuracy)
# ───────────────────────────────────────────────────────────────────────────────

@router.get("/accuracy")
async def get_model_accuracy(symbol: str = None):
    """Side-by-side LLM vs LSTM vs Ensemble accuracy metrics."""
    return prediction_history.get_model_accuracy(symbol)


# ───────────────────────────────────────────────────────────────────────────────
# 7. WebSocket Streaming  (/ws/{symbol})
# ───────────────────────────────────────────────────────────────────────────────

@router.websocket("/ws/{symbol}")
async def ws_predict_stream(websocket: WebSocket, symbol: str):
    """
    Streams prediction results progressively as each model finishes:
      → { type: "status", model: "data", status: "loading" }
      → { type: "ohlcv",    data: {...} }
      → { type: "llm",      data: {...} }
      → { type: "lstm",     data: {...} }
      → { type: "ensemble", data: {...} }
      → { type: "complete" }
    """
    await websocket.accept()
    try:
        await websocket.send_json({"type": "status", "model": "system", "status": "connected", "symbol": symbol})

        # ── Resolve shared data once ──────────────────────────────
        await websocket.send_json({"type": "status", "model": "data", "status": "loading"})
        info, asset_class, norm_symbol, pair, current_price, df, currency, dq = \
            await _resolve_and_fetch(symbol)

        if current_price <= 0:
            await websocket.send_json({"type": "error", "message": f"No price data for {symbol}"})
            await websocket.close()
            return

        await websocket.send_json({
            "type": "status", "model": "data", "status": "ready",
            "price": current_price, "asset_class": asset_class,
        })

        # ── Task: OHLCV chart data ───────────────────────────────
        async def stream_ohlcv():
            try:
                await websocket.send_json({"type": "status", "model": "ohlcv", "status": "loading"})
                candles = []
                for idx, row in df.iterrows():
                    ts = int(pd.Timestamp(idx).timestamp()) if not isinstance(idx, int) else idx
                    candles.append({
                        "time": ts,
                        "open": round(float(row["open"]), 6),
                        "high": round(float(row["high"]), 6),
                        "low": round(float(row["low"]), 6),
                        "close": round(float(row["close"]), 6),
                    })
                seen = set()
                unique = []
                for c in candles:
                    if c["time"] not in seen:
                        seen.add(c["time"])
                        unique.append(c)
                candles = sorted(unique, key=lambda c: c["time"])
                await websocket.send_json({
                    "type": "ohlcv",
                    "data": {"candles": candles[-200:], "symbol": symbol.upper(),
                             "current_price": current_price},
                })
            except Exception as e:
                await websocket.send_json({"type": "error", "model": "ohlcv", "message": str(e)})

        # ── Task: LLM prediction ─────────────────────────────────
        async def stream_llm():
            try:
                await websocket.send_json({"type": "status", "model": "llm", "status": "loading"})
                ta_data = _build_ta_summary(df, current_price, dict(dq))

                fund_data = {}
                if asset_class == "CRYPTO":
                    try:
                        fund_data = await fundamental_engine.get_market_data(f"{norm_symbol.upper()}/USDT")
                    except Exception:
                        pass
                else:
                    fund_data = {"macro": macro_service.get_macro_data(), "asset_class": asset_class, "currency": currency}

                onchain_data = {}
                if asset_class == "CRYPTO":
                    try:
                        onchain_data = await whale_watcher.check_onchain_activity(f"{norm_symbol.upper()}/USDT")
                    except Exception:
                        pass

                fng_value, fng_text = 50, "Neutral"
                if asset_class == "CRYPTO":
                    try:
                        async with httpx.AsyncClient() as client:
                            resp = await client.get("https://api.alternative.me/fng/")
                            if resp.status_code == 200:
                                d = resp.json()
                                fng_value = int(d["data"][0]["value"])
                                fng_text = d["data"][0]["value_classification"]
                    except Exception:
                        pass

                market_data = {
                    "symbol": symbol.upper(), "price": current_price,
                    "currency": currency, "asset_class": asset_class,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
                sentiment_data = {
                    "fear_greed_index": fng_value, "fear_greed_label": fng_text,
                    "macro_environment": macro_service.get_macro_data(),
                }

                raw = llm_analyst.generate_prediction(
                    symbol=symbol.upper(), market_data=market_data,
                    ta_data=ta_data, fa_data=fund_data,
                    onchain_data=onchain_data, sentiment_data=sentiment_data,
                )
                match = re.search(r"(\{.*\})", raw, re.DOTALL)
                if match:
                    parsed = json.loads(match.group(1))
                    if "analysis" in parsed:
                        parsed["analysis"].setdefault("fundamental", {})
                        parsed["analysis"]["fundamental"]["currency"] = currency
                    parsed["generated_at"] = datetime.now(timezone.utc).isoformat()
                    await websocket.send_json({"type": "llm", "data": parsed})

                    # save history
                    try:
                        p24 = parsed.get("predictions", {}).get("24h", {})
                        prediction_history.save_prediction(
                            symbol=symbol.upper(), model="llm",
                            current_price=current_price,
                            target_24h=p24.get("target"),
                            target_7d=parsed.get("predictions", {}).get("7d", {}).get("target"),
                            target_30d=parsed.get("predictions", {}).get("30d", {}).get("target"),
                            confidence=p24.get("confidence"),
                        )
                    except Exception:
                        pass
                else:
                    await websocket.send_json({"type": "error", "model": "llm", "message": "No JSON in LLM output"})
            except Exception as e:
                await websocket.send_json({"type": "error", "model": "llm", "message": str(e)})

        # ── Task: LSTM prediction ────────────────────────────────
        async def stream_lstm():
            try:
                await websocket.send_json({"type": "status", "model": "lstm", "status": "loading"})
                from app.ai.price_predictor import price_predictor

                if df.empty or len(df) < 70:
                    await websocket.send_json({
                        "type": "lstm",
                        "data": {"symbol": symbol.upper(), "price": current_price,
                                 "model_status": "insufficient_data", "predictions": {}},
                    })
                    return

                if not price_predictor.is_trained:
                    price_predictor.train(df, epochs=30)

                nxt = price_predictor.predict_next_price(df)
                rng = price_predictor.predict_price_range(df)

                delta = nxt - current_price
                pct1 = (delta / current_price) * 100 if current_price > 0 else 0

                predictions = {}
                for tf, mult, decay in [("24h", 1, 1.0), ("7d", 4, 0.8), ("30d", 12, 0.55)]:
                    predictions[tf] = {
                        "target": round(current_price + delta * mult, 4),
                        "change_pct": round(pct1 * mult, 2),
                        "confidence": round(rng["confidence"] * decay * 100, 1),
                        "lower": round(rng["lower"] + delta * (mult - 1), 4),
                        "upper": round(rng["upper"] + delta * (mult - 1), 4),
                    }

                result = {
                    "symbol": symbol.upper(), "price": current_price,
                    "currency": currency, "asset_class": asset_class,
                    "model_status": "trained" if price_predictor.is_trained else "fallback",
                    "predictions": predictions,
                    "generated_at": datetime.now(timezone.utc).isoformat(),
                }
                await websocket.send_json({"type": "lstm", "data": result})

                try:
                    prediction_history.save_prediction(
                        symbol=symbol.upper(), model="lstm",
                        current_price=current_price,
                        target_24h=predictions["24h"]["target"],
                        target_7d=predictions["7d"]["target"],
                        target_30d=predictions["30d"]["target"],
                        confidence=predictions["24h"]["confidence"],
                        direction="BULLISH" if pct1 > 0 else "BEARISH",
                    )
                except Exception:
                    pass

            except Exception as e:
                await websocket.send_json({"type": "error", "model": "lstm", "message": str(e)})

        # ── Task: Ensemble ───────────────────────────────────────
        async def stream_ensemble():
            try:
                await websocket.send_json({"type": "status", "model": "ensemble", "status": "loading"})
                from app.ai.price_predictor import price_predictor
                from app.ai.monte_carlo import MonteCarloEngine

                lstm_pred = None
                if not df.empty and len(df) >= 70:
                    if not price_predictor.is_trained:
                        price_predictor.train(df, epochs=30)
                    lstm_pred = price_predictor.predict_price_range(df)

                mc = MonteCarloEngine(num_simulations=500, forecast_days=30)
                win_rate, avg_win, avg_loss = 0.5, current_price * 0.015, current_price * 0.01
                if not df.empty and len(df) > 10:
                    returns = df["close"].pct_change().dropna()
                    wins = returns[returns > 0]
                    losses = returns[returns <= 0]
                    win_rate = len(wins) / max(len(returns), 1)
                    avg_win = float(wins.mean() * current_price) if len(wins) else current_price * 0.015
                    avg_loss = float(abs(losses.mean()) * current_price) if len(losses) else current_price * 0.01

                mc_result = mc.run_simulation(
                    win_rate=max(0.1, min(0.9, win_rate)),
                    avg_win=abs(avg_win), avg_loss=abs(avg_loss),
                    trades_per_day=3, start_balance=10000,
                )

                lt = lstm_pred["predicted"] if lstm_pred else current_price
                lc = lstm_pred["confidence"] if lstm_pred else 0
                direction = "BULLISH" if lt > current_price else "BEARISH" if lt < current_price else "NEUTRAL"

                result = {
                    "symbol": symbol.upper(), "price": current_price,
                    "currency": currency, "asset_class": asset_class,
                    "direction": direction,
                    "ensemble_target_24h": round(lt, 4),
                    "ensemble_confidence": round(lc * 100, 1),
                    "lstm": {
                        "predicted": round(lt, 4),
                        "lower": round(lstm_pred["lower"], 4) if lstm_pred else None,
                        "upper": round(lstm_pred["upper"], 4) if lstm_pred else None,
                        "confidence": round(lc * 100, 1),
                        "status": "trained" if price_predictor.is_trained else "untrained",
                    },
                    "monte_carlo": {
                        "best_case": mc_result.get("best_case_equity"),
                        "median": mc_result.get("median_equity"),
                        "worst_case": mc_result.get("worst_case_equity"),
                        "probability_of_ruin": mc_result.get("risk_of_ruin"),
                        "expected_return": mc_result.get("expected_return"),
                        "simulations": mc_result.get("simulations"),
                    },
                    "data_quality": dq,
                    "generated_at": datetime.now(timezone.utc).isoformat(),
                }
                await websocket.send_json({"type": "ensemble", "data": result})

                try:
                    prediction_history.save_prediction(
                        symbol=symbol.upper(), model="ensemble",
                        current_price=current_price,
                        target_24h=lt, confidence=lc * 100, direction=direction,
                    )
                except Exception:
                    pass

            except Exception as e:
                await websocket.send_json({"type": "error", "model": "ensemble", "message": str(e)})

        # ── Fire all four tasks concurrently ─────────────────────
        await asyncio.gather(
            stream_ohlcv(),
            stream_llm(),
            stream_lstm(),
            stream_ensemble(),
            return_exceptions=True,
        )

        await websocket.send_json({"type": "complete"})

    except WebSocketDisconnect:
        logger.info("Prediction WS disconnected")
    except Exception as e:
        try:
            await websocket.send_json({"type": "error", "message": str(e)})
        except Exception:
            pass
    finally:
        try:
            await websocket.close()
        except Exception:
            pass
