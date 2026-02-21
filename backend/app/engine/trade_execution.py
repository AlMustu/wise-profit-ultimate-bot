import asyncio
import random
from typing import Dict, Optional, List, Any
from datetime import datetime
from sqlalchemy.orm import Session
from app.models.models import Trade, AccountSettings
from app.models.database import SessionLocal
from app.engine.crypto_exchange import CryptoExchangeService
try:
    from app.engine.cfd_broker import cfd_service
except Exception:
    cfd_service = None
try:
    from app.engine.whale_alert import whale_alert
except Exception:
    whale_alert = None
try:
    from app.ai.price_predictor import price_predictor
except Exception:
    price_predictor = None

# Dashboard API Integration
try:
    from app.api.dashboard import add_audit_event, add_stealth_log, update_daily_pnl
except ImportError:
    # Fallback if dashboard module not yet initialized
    def add_audit_event(event_type, title): pass
    def add_stealth_log(msg, log_type="info"): pass
    def update_daily_pnl(pnl_change): pass

class TradeExecutionService:
    """
    Handles order execution, trade tracking, and exit management.
    Supports:
    - Crypto (Binance/KuCoin via CCXT)
    - CFDs (Forex/Stocks via MT5)
    - Paper Trading
    - Elite AI Strategies (Whale Alert, LSTM)
    """
    
    def __init__(self):
        self.exchanges = {}

    def get_db(self):
        db = SessionLocal()
        return db

    async def get_crypto_exchange(self, name: str = "binance") -> CryptoExchangeService:
        """Initialize or return cached exchange service for Crypto."""
        if name not in self.exchanges:
            db = self.get_db()
            settings = db.query(AccountSettings).first()
            
            if settings and settings.trading_mode == "LIVE":
                self.exchanges[name] = CryptoExchangeService(
                    name, 
                    api_key=settings.api_key, 
                    api_secret=settings.api_secret
                )
            else:
                # Default to binance in paper mode
                self.exchanges[name] = CryptoExchangeService(name)
            db.close()
            
        return self.exchanges[name]


    async def execute_trade(self, 
                            symbol: str, 
                            side: str, 
                            quantity: float, 
                            entry_price: float,
                            stop_loss: float,
                            take_profit: float,
                            confluence_score: float,
                            reasoning: str,
                            trailing_stop: Optional[float] = None,
                            breakeven_level: Optional[float] = None,
                            exchange_name: str = "binance",
                            asset_class: str = "crypto") -> Dict:
        """
        Executes a trade (supports Iceberg / Fractured execution).
        Includes circuit breaker checks and risk validation.
        """
        # ========== CIRCUIT BREAKER CHECK ==========
        try:
            from app.engine.institutional.circuit_breaker import circuit_breaker
            
            check_result = circuit_breaker.check_can_trade({
                "symbol": symbol,
                "side": side,
                "quantity": quantity,
                "entry_price": entry_price
            })
            
            if not check_result["allowed"]:
                add_stealth_log(f"🚨 TRADE BLOCKED: {check_result['reason']}", "error")
                return {
                    "success": False,
                    "error": f"Circuit breaker: {check_result['reason']}",
                    "blocked_by": "circuit_breaker"
                }
            
            # Apply risk multiplier to position size
            risk_multiplier = check_result.get("risk_multiplier", 1.0)
            if risk_multiplier < 1.0:
                original_quantity = quantity
                quantity = quantity * risk_multiplier
                add_stealth_log(f"⚠️ Position size reduced: {original_quantity:.4f} → {quantity:.4f} (Risk mult: {risk_multiplier})", "warning")
            
            # Log warnings
            for warning in check_result.get("warnings", []):
                add_stealth_log(f"⚠️ Warning: {warning}", "warning")
                
        except Exception as e:
            print(f"[WARNING] Circuit breaker check failed: {e}")
            # Continue with trade if circuit breaker fails (fail-open for now)
        
        # GHOST PROTOCOL: Fracture Order
        from app.engine.execution.stealth_executor import stealth_executor
        chunks = stealth_executor.fracture_order(quantity)
        
        executed_trades = []
        accumulated_error = None
        
        total_chunks = len(chunks)
        if total_chunks > 1:
            print(f"[GHOST] Fracturing order for {quantity} {symbol} into {total_chunks} iceberg orders: {chunks}")
            
        for i, chunk_size in enumerate(chunks):
            # Micro-delay between iceberg slices (2s to 10s to hide pattern)
            if i > 0:
                delay = random.uniform(2.0, 10.0)
                add_stealth_log(f"❄️ Iceberg[{i+1}/{total_chunks}]: Waiting {delay:.1f}s...", "info")
                await asyncio.sleep(delay)

            # --- SINGLE CHUNK EXECUTION LOGIC (Original) ---
            db = self.get_db()
            settings = db.query(AccountSettings).first()
            
            if not settings:
                settings = AccountSettings()
                db.add(settings)
                db.commit()
                db.refresh(settings)
    
            is_paper = settings.trading_mode == "PAPER"
            
            print(f"[EXECUTION] Processing Chunk {i+1}/{total_chunks}: {chunk_size} {symbol} ({side})")
            
            order_details = {}
            error_msg = None
    
            if not is_paper:
                # === LIVE EXECUTION ===
                if asset_class == "crypto":
                    service = await self.get_crypto_exchange(exchange_name)
                    order_details = await service.place_order(symbol, side.lower(), 'market', chunk_size)
                    if "error" in order_details:
                        error_msg = order_details['error']
                else:
                    from app.engine.macro.universal_adapter import universal_adapter
                    res = await universal_adapter.execute_order(
                        symbol=symbol, 
                        side=side.upper(), 
                        amount_usd=chunk_size, 
                        sl_price=stop_loss, 
                        tp_price=take_profit
                    )
                    
                    if res.get("status") in ["filled", "success"]:
                         order_details = {
                            "id": str(res.get("ticket") or res.get("id") or "unknown"),
                            "price": res.get("price", entry_price),
                            "status": "filled"
                         }
                    else:
                        error_msg = res.get("error") or res.get("message") or "Execution failed"
            else:
                # === PAPER EXECUTION ===
                order_details = {
                    "id": f"paper_{datetime.now().timestamp()}_{i}",
                    "status": "closed",
                    "price": entry_price,
                    "amount": chunk_size
                }
    
            if error_msg:
                print(f"[ERROR] Chunk execution failed: {error_msg}")
                accumulated_error = error_msg
                db.close()
                continue # Try next chunk? Or abort? Abort for safety.
                # If first chunk failed, likely all will fail.
                # return {"success": False, "error": error_msg} 
    
            # Save to Database
            new_trade = Trade(
                symbol=symbol,
                side=side.upper(),
                status="OPEN",
                entry_price=order_details.get("price", entry_price),
                quantity=chunk_size,
                stop_loss=stop_loss,
                take_profit=take_profit,
                trailing_stop=trailing_stop,
                breakeven_level=breakeven_level,
                confluence_score=confluence_score,
                reasoning=f"{reasoning} (Iceberg {i+1}/{total_chunks})",
                exchange=exchange_name if asset_class == "crypto" else "MT5",
                is_paper_trade=is_paper
            )
            
            db.add(new_trade)
            db.commit()
            db.refresh(new_trade)
            
            # Send Notification (Only for first chunk to avoid spam, or summary?)
            # Sending for every chunk might be spammy. Let's send only for first or aggregate.
            # Sending allow user to see progress.
            if i == 0 or i == total_chunks - 1:
                try:
                    from app.engine.notifications import notification_service
                    trade_info = {
                        "symbol": new_trade.symbol,
                        "side": new_trade.side,
                        "entry_price": new_trade.entry_price,
                        "stop_loss": new_trade.stop_loss,
                        "take_profit": new_trade.take_profit,
                        "confluence_score": new_trade.confluence_score
                    }
                    alert_msg = notification_service.format_trade_alert(trade_info, "ENTRY (Iceberg Part)")
                    await notification_service.send_telegram_message(alert_msg)
                except Exception: pass
    
            db.close()
            
            # Log to Dashboard Audit
            add_audit_event("execution", f"Exec Iceberg {i+1}: {side} {symbol} ({chunk_size})")
            executed_trades.append(new_trade.id)
            
        return {
            "success": True,
            "trade_ids": executed_trades,
            "is_paper": is_paper
        }

    async def close_trade(self, trade_id: int, exit_price: float = None) -> Dict:
        """Close an open trade and calculate PnL."""
        db = self.get_db()
        trade = db.query(Trade).filter(Trade.id == trade_id, Trade.status == "OPEN").first()
        
        if not trade:
            db.close()
            return {"success": False, "error": "Trade not found"}
        
        # Get current market price if exit_price not provided
        if exit_price is None or exit_price <= 0:
            try:
                from app.engine.macro.universal_adapter import universal_adapter
                exit_price = await universal_adapter.get_price(trade.symbol)
                if exit_price <= 0:
                    db.close()
                    return {"success": False, "error": "Cannot fetch current price"}
            except Exception as e:
                db.close()
                return {"success": False, "error": f"Price fetch failed: {str(e)}"}
            
        # Execute Close order if Live
        close_result = {"status": "success"}
        if not trade.is_paper_trade:
            if trade.exchange == "MT5":
                # Close MT5 position by placing opposite order
                try:
                    from app.engine.cfd_broker import cfd_service
                    # MT5 requires closing by ticket/position ID or placing opposite trade
                    opposite_side = "SELL" if trade.side == "BUY" else "BUY"
                    close_result = await cfd_service.close_position(
                        symbol=trade.symbol,
                        volume=trade.quantity,
                        side=opposite_side,
                        ticket=getattr(trade, 'order_id', None)
                    )
                    if close_result.get("status") != "success":
                        print(f"[WARNING] MT5 close may have failed: {close_result}")
                except Exception as e:
                    print(f"[ERROR] MT5 close failed: {e}")
                    close_result = {"status": "error", "message": str(e)}
            else:
                # Crypto: Place market order to close position
                try:
                    service = await self.get_crypto_exchange(trade.exchange or "binance")
                    opposite_side = "sell" if trade.side == "BUY" else "buy"
                    close_result = await service.place_order(
                        trade.symbol, 
                        opposite_side, 
                        'market', 
                        trade.quantity
                    )
                    if "error" in close_result:
                        print(f"[WARNING] Crypto close error: {close_result['error']}")
                except Exception as e:
                    print(f"[ERROR] Crypto close failed: {e}")
                    close_result = {"status": "error", "message": str(e)}

        # Calculate PnL
        if trade.side == "BUY":
            pnl = (exit_price - trade.entry_price) * trade.quantity
        else:
            pnl = (trade.entry_price - exit_price) * trade.quantity
            
        if trade.entry_price * trade.quantity != 0:
            pnl_pct = (pnl / (trade.entry_price * trade.quantity)) * 100
        else:
            pnl_pct = 0.0
        
        trade.status = "CLOSED"
        trade.exit_price = exit_price
        trade.exit_time = datetime.now()
        trade.pnl = pnl
        trade.pnl_percentage = pnl_pct
        
        db.commit()
        db.refresh(trade)

        # Send Notification (EXIT)
        try:
            from app.engine.notifications import notification_service
            trade_info = {
                "symbol": trade.symbol,
                "side": trade.side,
                "exit_price": trade.exit_price,
                "pnl": trade.pnl,
                "pnl_percentage": trade.pnl_percentage
            }
            alert_msg = notification_service.format_trade_alert(trade_info, "EXIT")
            await notification_service.send_telegram_message(alert_msg)
        except Exception as e:
            print(f"[ERROR] Notification failed: {e}")

        db.close()
        
        print(f"[EXECUTION] Closed trade {trade_id} @ {exit_price} | PnL: {pnl:.2f} ({pnl_pct:.2f}%)")
        
        # Log to Dashboard
        add_audit_event("execution", f"Closed {trade.symbol} @ ${exit_price:.2f} | PnL: ${pnl:.2f}")
        update_daily_pnl(pnl)

        return {"success": True, "trade_id": trade_id, "pnl": pnl}

    async def panic_close_all(self) -> Dict:
        """
        EMERGENCY: Close ALL open positions immediately.
        Implements real exchange closures with retry logic.
        """
        print("[🚨 PANIC PROTOCOL] Initiating Emergency Liquidation...")
        add_stealth_log("🚨 EMERGENCY KILL SWITCH ACTIVATED 🚨", "error")
        
        db = self.get_db()
        open_trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        
        closed_count = 0
        failed_count = 0
        total_pnl = 0.0
        
        for trade in open_trades:
            try:
                # Fetch current market price for accurate close
                from app.engine.macro.universal_adapter import universal_adapter
                current_price = await universal_adapter.get_price(trade.symbol)
                
                if current_price <= 0:
                    # Fallback: Use entry price as emergency estimate
                    current_price = trade.entry_price
                    print(f"[PANIC] Warning: Using entry price for {trade.symbol}")
                
                # Close via exchange with retry
                max_retries = 3
                close_success = False
                
                if not trade.is_paper_trade:
                    for attempt in range(max_retries):
                        try:
                            if trade.exchange == "MT5":
                                from app.engine.cfd_broker import cfd_service
                                opposite_side = "SELL" if trade.side == "BUY" else "BUY"
                                result = await cfd_service.close_position(
                                    symbol=trade.symbol,
                                    volume=trade.quantity,
                                    side=opposite_side,
                                    ticket=getattr(trade, 'order_id', None)
                                )
                                close_success = result.get("status") in ["success", "filled"]
                            else:
                                # Crypto close
                                service = await self.get_crypto_exchange(trade.exchange or "binance")
                                opposite_side = "sell" if trade.side == "BUY" else "buy"
                                result = await service.place_order(
                                    trade.symbol, 
                                    opposite_side, 
                                    'market', 
                                    trade.quantity
                                )
                                close_success = "error" not in result
                            
                            if close_success:
                                break
                        except Exception as e:
                            print(f"[PANIC] Retry {attempt+1} failed for {trade.symbol}: {e}")
                            await asyncio.sleep(0.5)
                else:
                    close_success = True  # Paper trades always close
                
                # Calculate PnL
                if trade.side == "BUY":
                    pnl = (current_price - trade.entry_price) * trade.quantity
                else:
                    pnl = (trade.entry_price - current_price) * trade.quantity
                
                # Update trade record
                trade.status = "CLOSED (PANIC)"
                trade.exit_price = current_price
                trade.exit_time = datetime.now()
                trade.pnl = pnl
                trade.reasoning = f"KILL SWITCH ACTIVATED | Close {'SUCCESS' if close_success else 'PENDING'}"
                
                total_pnl += pnl
                closed_count += 1
                
                add_stealth_log(f"🚨 Closed {trade.symbol}: PnL ${pnl:.2f}", "warning")
                
            except Exception as e:
                print(f"[PANIC ERROR] Failed to close trade {trade.id}: {e}")
                trade.status = "CLOSE_FAILED"
                trade.reasoning = f"PANIC CLOSE FAILED: {str(e)}"
                failed_count += 1
        
        # Disable Trading - Circuit Breaker
        settings = db.query(AccountSettings).first()
        if settings:
            settings.is_active = False
            
        db.commit()
        db.close()
        
        # Update daily PnL
        update_daily_pnl(total_pnl)
        
        msg = f"🚨 Panic Protocol Complete: Closed {closed_count}, Failed {failed_count}, Total PnL: ${total_pnl:.2f}"
        add_stealth_log(msg, "error")
        add_audit_event("panic", msg)
        
        return {
            "success": True, 
            "closed": closed_count, 
            "failed": failed_count,
            "total_pnl": total_pnl
        }

    async def get_active_trades(self) -> List[Trade]:
        db = self.get_db()
        trades = db.query(Trade).filter(Trade.status == "OPEN").all()
        db.close()
        return trades

execution_service = TradeExecutionService()
