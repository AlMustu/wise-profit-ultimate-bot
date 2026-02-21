import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from app.api import auth, crypto
from app.engine.worker import trading_worker
from app.core.rate_limiter import RateLimitMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifespan event handler for startup and shutdown."""
    # === STARTUP ===
    # Start the trading worker in the background
    asyncio.create_task(trading_worker.run())
    
    # Start Scheduler (Daily Reports, Health Checks)
    from app.core.scheduler_service import scheduler_service
    scheduler_service.start()
    
    yield  # App is running
    
    # === SHUTDOWN ===
    trading_worker.stop()
    from app.engine.crypto_exchange import crypto_service
    await crypto_service.close()


app = FastAPI(
    title="Wise Profit Ultimate Bot API",
    description="Institutional-grade AI Trading System Backend",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Configuration
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "*"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Rate Limiting
app.add_middleware(RateLimitMiddleware, requests_per_minute=100)

@app.get("/")
async def root():
    return {"message": "Wise Profit Ultimate Bot System Online"}

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "services": ["database", "market_data", "execution_engine"]}

# Routers
app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(crypto.router, prefix="/api/crypto", tags=["crypto"])
from app.api import cfd
app.include_router(cfd.router, prefix="/api/cfd", tags=["cfd"])
# Settings (auth disabled for local development)
from app.api import settings
app.include_router(
    settings.router, 
    prefix="/api/settings", 
    tags=["settings"]
)
from app.api import websocket
app.include_router(websocket.router, prefix="/api/ws", tags=["websocket"])
from app.api import dashboard
app.include_router(dashboard.router, prefix="/api", tags=["dashboard"])
from app.api import portfolio
app.include_router(portfolio.router, prefix="/api", tags=["portfolio"])
from app.api import scanner
app.include_router(scanner.router, prefix="/api", tags=["scanner"])
from app.api import alpha_research
app.include_router(alpha_research.router, prefix="/api/alpha", tags=["alpha-research"])
from app.api import news
app.include_router(news.router, prefix="/api/news", tags=["news"])

# Risk Management
from app.api import risk_management
app.include_router(risk_management.router, tags=["risk-management"])

# Order Execution
from app.api import order_execution
app.include_router(order_execution.router, tags=["order-execution"])

# Backtest Engine
from app.api import backtest
app.include_router(backtest.router, tags=["backtest"])

# Reporting & Journal
from app.api import reporting
app.include_router(reporting.router, tags=["reporting"])

# Advanced Features
from app.api import advanced_features
app.include_router(advanced_features.router, tags=["advanced"])

# Intelligence (Prediction Engine)
from app.api import prediction_engine
app.include_router(prediction_engine.router, prefix="/api/intelligence", tags=["intelligence"])

# Project CITADEL (Command Center)
from app.api import citadel
app.include_router(citadel.router, prefix="/api", tags=["citadel"])

# Wealth Manager (Institutional)
from app.api import wealth
app.include_router(wealth.router, prefix="/api", tags=["wealth"])

from app.api import equity
app.include_router(equity.router, prefix="/api", tags=["equity"])

# Opportunity Hunter (Cross-market opportunity scanning)
from app.api import opportunity
app.include_router(opportunity.router, tags=["opportunities"])


# ============================================
# RUN SERVER
# ============================================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8000,
        log_level="info"
    )