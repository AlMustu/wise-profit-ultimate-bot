from fastapi import APIRouter, HTTPException, Body
from pydantic import BaseModel
from typing import Optional
from app.engine.cfd_broker import cfd_service

router = APIRouter()

class CFDConfigModel(BaseModel):
    broker: str
    login: int
    password: str
    server: str
    path: Optional[str] = None
    leverage: Optional[int] = 100
    enabled: bool = False

@router.post("/connect")
async def connect_to_broker(config: CFDConfigModel):
    """
    Attempt to connect to the CFD Broker (MT5).
    """
    try:
        success = cfd_service.connect(
            login=config.login,
            password=config.password,
            server=config.server,
            path=config.path
        )
        
        if success:
            return {"status": "success", "message": "Connected to MT5 successfully"}
        else:
            return {"status": "error", "message": "Connection failed. Check credentials or MT5 path."}
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/status")
async def get_connection_status():
    """Check if currently connected."""
    return {
        "connected": cfd_service.connected,
        "account_info": cfd_service.get_account_summary()
    }

@router.get("/instruments")
async def get_instruments():
    """Get list of available CFD instruments from MT5."""
    if not cfd_service.connected:
        return {"status": "error", "message": "Not connected to MT5"}
        
    # In a real app we would list available symbols
    # For now returning common ones
    return {
        "forex": ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD"],
        "commodities": ["XAUUSD", "WTI", "BRENT"],
        "indices": ["US500", "US100", "DE30"],
        "stocks": ["AAPL", "TSLA", "NVDA"]
    }
