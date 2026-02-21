from fastapi import APIRouter, HTTPException, Body, BackgroundTasks
from typing import Dict, Any
from app.core.settings_manager import settings
from app.core.config import settings as env_settings

router = APIRouter()

@router.get("/")
async def get_settings():
    """
    Retrieve current system configuration.
    """
    # Sync environment setting with persisted config if needed
    current_mode = settings.get("system", "trading_mode") or "demo"
    env_settings.DEMO_MODE = (current_mode == "demo")
    
    return settings.config


@router.post("/")
async def update_settings(background_tasks: BackgroundTasks, new_settings: Dict[str, Any] = Body(...)):
    """
    Update system configuration (Full Overwrite or Merge).
    """
    try:
        settings.save_config(new_settings)
        
        # Trigger Hot-Reload if exchanges updated
        if "exchanges" in new_settings:
            def trigger_reload():
                from app.engine.crypto_exchange import crypto_service
                crypto_service.reload_config()
            background_tasks.add_task(trigger_reload)
            
        return {"status": "success", "message": "Settings updated", "config": settings.config}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.patch("/{section}/{key}")
async def patch_setting(section: str, key: str, value: Any = Body(..., embed=True)):
    """
    Update a single setting.
    """
    settings.update(section, key, value)
    return {"status": "success", "updated": {key: value}}

@router.post("/predator/target")
async def set_profit_target(target: float = Body(..., embed=True)):
    """
    Sets the Daily Profit Target for Predator Mode.
    """
    from app.engine.institutional.wealth_manager import wealth_manager
    # Override daily target directly
    wealth_manager.goals["daily"]["target"] = target
    wealth_manager._save_state()
    return {"status": "success", "mode": "PREDATOR_ACTIVATED", "target": target}


# ============================================
# API KEY MANAGEMENT
# ============================================

import uuid
import datetime as _dt
from typing import List

# In-memory storage (in production, use encrypted database)
_api_keys: List[Dict] = []


@router.get("/api-keys")
async def get_api_keys():
    """Returns all configured API keys (secrets masked)."""
    masked_keys = []
    for key in _api_keys:
        masked = key.copy()
        masked["api_secret"] = "••••••••"
        if masked.get("passphrase"):
            masked["passphrase"] = "••••"
        masked_keys.append(masked)
    return {"keys": masked_keys}




@router.post("/api-keys")
async def add_api_key(background_tasks: BackgroundTasks, payload: Dict[str, Any] = Body(...)):
    """Adds a new API key configuration."""
    key_id = str(uuid.uuid4())[:8]
    # ... (rest of payload construction) ...
    new_key = {
        "id": key_id,
        "exchange": payload.get("exchange"),
        "exchange_name": payload.get("exchange_name"),
        "api_key": payload.get("api_key"),
        "api_secret": payload.get("api_secret"),
        "passphrase": payload.get("passphrase"),
        "label": payload.get("label", "Default"),
        "is_custom": payload.get("is_custom", False),
        "base_url": payload.get("base_url"),
        "status": "pending",
        "balance": None,
        "created_at": __import__("datetime").datetime.now().isoformat(),
    }
    _api_keys.append(new_key)
    
    print(f"[DEBUG] add_api_key Payload: {payload.keys()}")
    
    # --- CRITICAL FIX: Sync with SettingsManager & Reload Service ---
    # Handle case-insensitivity (Frontend might send "Binance")
    exch_name = (new_key['exchange_name'] or "").lower()
    
    print(f"[DEBUG] Target Exchange: {exch_name}")
    print(f"[DEBUG] Secret Length Received: {len(new_key['api_secret'])}")
    
    if exch_name == 'binance':
        settings.update("exchanges", "binance", {
            "api_key": new_key["api_key"],
            "secret": new_key["api_secret"],
            "enabled": True
        })
        print("[DEBUG] settings.update called for binance.")
        
        # OFF-LOAD TO BACKGROUND TASK to prevent UI hanging
        def trigger_reload():
            from app.engine.crypto_exchange import crypto_service
            crypto_service.reload_config()
            
        background_tasks.add_task(trigger_reload)
    # -------------------------------------------------------------
    
    # Return masked version
    masked = new_key.copy()
    masked["api_secret"] = "••••••••"
    return {"key": masked}


@router.delete("/api-keys/{key_id}")
async def delete_api_key(key_id: str):
    """Deletes an API key configuration."""
    global _api_keys
    _api_keys = [k for k in _api_keys if k["id"] != key_id]
    return {"success": True, "deleted_id": key_id}


@router.get("/api-keys/{key_id}/test")
async def test_api_key(key_id: str):
    """Tests connection to exchange using the stored API key."""
    key = next((k for k in _api_keys if k["id"] == key_id), None)
    if not key:
        raise HTTPException(status_code=404, detail="API key not found")
    
    # Test real connection using the exchange service
    try:
        from app.engine.crypto_exchange import CryptoExchangeService
        
        # Create temporary exchange connection with the API key
        exchange = CryptoExchangeService(
            exchange_name=key["exchange"].lower(),
            api_key=key["api_key"],
            api_secret=key["api_secret"]
        )
        
        # Try to fetch balance (real test)
        try:
            if exchange.exchange:
                balance_data = await exchange.exchange.fetch_balance()
                total_balance = balance_data.get("total", {}).get("USDT", 0)
                
                # Update key status
                key["status"] = "connected"
                key["balance"] = round(total_balance, 2)
                
                await exchange.close()
                
                return {
                    "success": True,
                    "exchange": key["exchange"],
                    "balance": round(total_balance, 2),
                    "message": "Connection successful",
                }
            else:
                raise Exception("Exchange not initialized")
        except Exception as e:
            await exchange.close()
            key["status"] = "error"
            return {
                "success": False,
                "exchange": key["exchange"],
                "balance": None,
                "message": f"Connection failed: {str(e)}",
            }
    except Exception as e:
        key["status"] = "error"
        return {"success": False, "message": str(e)}


# ============================================
# TRADING MODE (DEMO/REAL)
# ============================================



@router.get("/trading-mode")
async def get_trading_mode():
    """Returns current trading mode (demo/real)."""
    mode = "demo" if env_settings.DEMO_MODE else "real"
    return {"mode": mode}


@router.post("/trading-mode")
async def set_trading_mode(mode: str = Body(..., embed=True)):
    """Sets trading mode to demo or real."""
    if mode not in ["demo", "real"]:
        raise HTTPException(status_code=400, detail="Mode must be 'demo' or 'real'")
    
    # 1. Update Global Runtime Config (Pydantic)
    if mode == "real":
        env_settings.DEMO_MODE = False
    else:
        env_settings.DEMO_MODE = True
        
    # 2. Persist to Config File (SettingsManager)
    settings.update("system", "trading_mode", mode)
        
    return {"status": "success", "mode": mode}


@router.post("/panic")
async def trigger_kill_switch():
    """
    EMERGENCY KILL SWITCH.
    1. Stops all bot activity.
    2. Liquidates all open positions.
    """
    from app.engine.trade_execution import execution_service
    
    # Trigger Panic Logic
    result = await execution_service.panic_close_all()
    
    # Force Global Disable
    # TODO: Also update SettingsManager config to stop new loops
    settings.update("system", "kill_switch_active", True)
    
    return {
        "status": "EMERGENCY_STOP",
        "details": result,
        "message": "KILL SWITCH ACTIVATED. TRADING HALTED."
    }

@router.post("/resume")
async def resume_trading():
    """
    RESUME SYSTEM.
    Disables the Kill Switch and allows trading to resume.
    """
    # 1. Update Persistent Config
    settings.update("system", "kill_switch_active", False)
    
    # 2. Re-enable Trading Account Flag (if stored in DB)
    from app.models.database import SessionLocal
    from app.models.models import AccountSettings
    db = SessionLocal()
    account = db.query(AccountSettings).first()
    if account:
        account.is_active = True
        db.commit()
    db.close()
    
    from app.api.dashboard import add_stealth_log
    add_stealth_log("✅ SYSTEM RESUMED: Trading Activity Re-enabled.", "success")
    
    return {
        "status": "ACTIVE",
        "message": "SYSTEM RESUMED. TRADING ENABLED."
    }

@router.get("/status")
async def get_system_status():
    """Checks if Kill Switch is active."""
    is_killed = settings.get("system", "kill_switch_active") or False
    return {
        "kill_switch_active": is_killed,
        "status": "HALTED" if is_killed else "ACTIVE"
    }


# ============================================
# CONFIG BACKUP / RESTORE / RESET
# ============================================

@router.post("/export")
async def export_config():
    """Export full system configuration for backup."""
    return {
        "config": settings.config,
        "api_keys_count": len(_api_keys),
        "exported_at": _dt.datetime.now().isoformat(),
    }


@router.post("/import")
async def import_config(payload: Dict[str, Any] = Body(...)):
    """Import system configuration from a backup payload."""
    try:
        config_data = payload.get("config", payload)
        settings.save_config(config_data)

        # Sync trading mode if present
        mode = (config_data.get("system") or {}).get("trading_mode")
        if mode:
            env_settings.DEMO_MODE = (mode == "demo")

        return {"status": "success", "message": "Configuration imported", "config": settings.config}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/reset")
async def reset_config():
    """Reset configuration to system defaults."""
    from app.core.settings_manager import DEFAULT_CONFIG
    defaults = {
        "strategy": DEFAULT_CONFIG.get("strategy", {
            "styles": {},
            "weights": {},
            "assets": [],
            "confluence_threshold": 75,
            "timeframe": "15m",
        }),
        "risk": DEFAULT_CONFIG.get("risk", {
            "risk_per_trade": 10.0,
            "max_daily_loss": 200,
            "stop_loss_pct": 0.015,
            "take_profit_pct": 0.03,
            "trailing_stop": True,
            "max_drawdown": 15.0,
            "max_open_positions": 10,
            "max_consecutive_losses": 5,
            "cooldown_minutes": 60,
        }),
        "scanner": DEFAULT_CONFIG.get("scanner", {
            "enabled": True,
            "top_coins_limit": 100,
            "min_market_cap": 10000000,
            "min_volume_24h": 1000000,
            "scan_interval_minutes": 5,
            "use_multi_source": True,
            "fallback_on_error": True,
            "include_crypto": True,
            "include_forex": True,
            "include_stocks": True,
        }),
        "data_sources": DEFAULT_CONFIG.get("data_sources", {
            "market_data_apis": ["coingecko", "coincap", "coinpaprika"],
            "exchange_priority": ["binance", "kucoin", "bybit", "okx", "gate",
                                  "mexc", "kraken", "bitget", "huobi", "coinbase"],
            "news_apis": ["cryptopanic", "newsapi", "finnhub"],
            "cache_ttl_minutes": 15,
            "retry_attempts": 3,
            "retry_delay_seconds": 2,
        }),
        "exchanges": {
            "binance": {"enabled": False, "api_key": "", "secret": ""},
            "mt5": {"enabled": False},
        },
        "stealth": {
            "enabled": False,
            "max_delay_ms": 2500,
            "fracture_orders": False,
            "min_fracture_size": 1000,
            "use_fake_comments": False,
        },
        "confluence": {
            "min_confidence_to_trade": 0.65,
            "technical_weight": 0.5,
            "sentiment_weight": 0.3,
            "fundamental_weight": 0.2,
        },
        "notifications": {
            "telegram_enabled": False,
            "telegram_token": "",
            "telegram_chat_id": "",
        },
        "system": {
            "trading_mode": "demo",
            "kill_switch_active": False,
        },
    }
    settings.save_config(defaults)
    env_settings.DEMO_MODE = True
    return {"status": "success", "message": "Reset to defaults", "config": defaults}
