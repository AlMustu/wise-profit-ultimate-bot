from sqlalchemy import Column, Integer, String, Float, DateTime, Boolean, ForeignKey
from sqlalchemy.sql import func
from app.models.database import Base

class Trade(Base):
    __tablename__ = "trades"

    id = Column(Integer, primary_key=True, index=True)
    symbol = Column(String, index=True)
    side = Column(String)  # 'BUY' or 'SELL'
    status = Column(String, default="OPEN")  # 'OPEN', 'CLOSED', 'CANCELLED'
    
    # Entry Details
    entry_price = Column(Float)
    quantity = Column(Float)
    entry_time = Column(DateTime(timezone=True), server_default=func.now())
    
    # Exit Details
    exit_price = Column(Float, nullable=True)
    exit_time = Column(DateTime(timezone=True), nullable=True)
    
    # Risk Management
    stop_loss = Column(Float)
    take_profit = Column(Float)
    trailing_stop = Column(Float, nullable=True) # Distance for trailing
    breakeven_level = Column(Float, nullable=True) # Trigger for breakeven
    trailing_active = Column(Boolean, default=False)
    
    # Performance
    pnl = Column(Float, default=0.0)
    pnl_percentage = Column(Float, default=0.0)
    
    # Metadata
    reasoning = Column(String, nullable=True)
    confluence_score = Column(Float)
    exchange = Column(String, default="binance")
    is_paper_trade = Column(Boolean, default=True)

class AccountSettings(Base):
    __tablename__ = "account_settings"

    id = Column(Integer, primary_key=True, index=True)
    risk_per_trade = Column(Float, default=0.01)  # 1%
    max_concurrent_trades = Column(Integer, default=3)
    trading_mode = Column(String, default="PAPER")  # 'PAPER' or 'LIVE'
    api_key = Column(String, nullable=True)
    api_secret = Column(String, nullable=True)
    is_active = Column(Boolean, default=False)  # Bot master switch
    
    # Symbols to watch (comma separated)
    watched_symbols = Column(String, default="BTC/USDT,ETH/USDT,SOL/USDT,BNB/USDT")
    scan_interval_minutes = Column(Integer, default=15)

    # Telegram Notifications
    telegram_bot_token = Column(String, nullable=True)
    telegram_chat_id = Column(String, nullable=True)
    notifications_enabled = Column(Boolean, default=True)
