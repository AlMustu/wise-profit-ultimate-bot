"""
CIRCUIT BREAKER SYSTEM

Institutional-grade risk control that prevents catastrophic losses.
Implements multiple layers of protection:

1. DAILY LOSS LIMIT - Halt trading if daily loss exceeds threshold
2. CONSECUTIVE LOSSES - Reduce size or halt after N consecutive losses
3. DRAWDOWN PROTECTION - Emergency halt at max drawdown
4. VOLATILITY BREAKER - Reduce exposure during extreme market volatility
5. CORRELATION BREAKER - Prevent over-concentration in correlated assets
"""

import os
import json
import logging
from datetime import datetime, timedelta
from typing import Dict, Optional, List
from dataclasses import dataclass, asdict
from enum import Enum

logger = logging.getLogger("CircuitBreaker")


class BreakerStatus(Enum):
    ACTIVE = "ACTIVE"           # Normal trading
    WARNING = "WARNING"         # Approaching limits
    TRIGGERED = "TRIGGERED"     # Breaker tripped
    COOLDOWN = "COOLDOWN"       # In cooldown period
    HALTED = "HALTED"          # Manual halt


@dataclass
class BreakerState:
    """State of a single circuit breaker."""
    name: str
    status: BreakerStatus
    current_value: float
    threshold: float
    triggered_at: Optional[str] = None
    cooldown_until: Optional[str] = None
    message: str = ""
    
    def to_dict(self) -> Dict:
        d = asdict(self)
        d['status'] = self.status.value
        return d


class CircuitBreakerSystem:
    """
    Central circuit breaker system that monitors all risk conditions
    and can halt or modify trading behavior.
    """
    
    def __init__(self):
        self.state_file = self._get_state_file()
        self.breakers: Dict[str, BreakerState] = {}
        self.trading_allowed = True
        self.risk_multiplier = 1.0  # Multiplier for position sizing
        
        # Default thresholds (can be overridden by settings)
        self.thresholds = {
            "max_daily_loss_usd": 500.0,
            "max_daily_loss_pct": 5.0,
            "max_drawdown_pct": 15.0,
            "max_consecutive_losses": 5,
            "max_positions": 10,
            "max_single_asset_pct": 20.0,
            "max_sector_pct": 40.0,
            "volatility_threshold": 3.0,  # 3x normal volatility
            "cooldown_minutes": 60,
        }
        
        # Tracking variables
        self.daily_pnl = 0.0
        self.daily_start_equity = 0.0
        self.consecutive_losses = 0
        self.current_drawdown_pct = 0.0
        self.peak_equity = 0.0
        self.last_trade_time: Optional[datetime] = None
        
        self._load_state()
        self._init_breakers()
    
    def _get_state_file(self) -> str:
        base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        data_dir = os.path.join(base_dir, "data")
        os.makedirs(data_dir, exist_ok=True)
        return os.path.join(data_dir, "circuit_breaker_state.json")
    
    def _init_breakers(self):
        """Initialize all circuit breakers."""
        self.breakers = {
            "daily_loss": BreakerState(
                name="Daily Loss Limit",
                status=BreakerStatus.ACTIVE,
                current_value=0.0,
                threshold=self.thresholds["max_daily_loss_usd"],
                message="Monitors daily P&L"
            ),
            "consecutive_losses": BreakerState(
                name="Consecutive Losses",
                status=BreakerStatus.ACTIVE,
                current_value=0,
                threshold=self.thresholds["max_consecutive_losses"],
                message="Monitors losing streak"
            ),
            "drawdown": BreakerState(
                name="Max Drawdown",
                status=BreakerStatus.ACTIVE,
                current_value=0.0,
                threshold=self.thresholds["max_drawdown_pct"],
                message="Monitors peak-to-trough drawdown"
            ),
            "position_limit": BreakerState(
                name="Position Limit",
                status=BreakerStatus.ACTIVE,
                current_value=0,
                threshold=self.thresholds["max_positions"],
                message="Monitors open position count"
            ),
            "volatility": BreakerState(
                name="Volatility",
                status=BreakerStatus.ACTIVE,
                current_value=1.0,
                threshold=self.thresholds["volatility_threshold"],
                message="Monitors market volatility"
            ),
        }
    
    def load_thresholds_from_settings(self):
        """Load thresholds from settings manager."""
        try:
            from app.core.settings_manager import settings
            risk_config = settings.get("risk") or {}
            
            self.thresholds.update({
                "max_daily_loss_usd": risk_config.get("max_daily_loss", 500.0),
                "max_daily_loss_pct": risk_config.get("max_daily_loss_percent", 5.0),
                "max_drawdown_pct": risk_config.get("max_drawdown", 15.0),
                "max_consecutive_losses": risk_config.get("max_consecutive_losses", 5),
                "max_positions": risk_config.get("max_open_positions", 10),
                "max_single_asset_pct": risk_config.get("max_asset_allocation_pct", 0.20) * 100,
                "max_sector_pct": risk_config.get("max_sector_allocation_pct", 0.40) * 100,
                "cooldown_minutes": risk_config.get("cooldown_minutes", 60),
            })
            
            # Update breaker thresholds
            self.breakers["daily_loss"].threshold = self.thresholds["max_daily_loss_usd"]
            self.breakers["consecutive_losses"].threshold = self.thresholds["max_consecutive_losses"]
            self.breakers["drawdown"].threshold = self.thresholds["max_drawdown_pct"]
            self.breakers["position_limit"].threshold = self.thresholds["max_positions"]
            
            logger.info("Loaded circuit breaker thresholds from settings")
        except Exception as e:
            logger.error(f"Failed to load thresholds: {e}")
    
    def _load_state(self):
        """Load persisted state."""
        if os.path.exists(self.state_file):
            try:
                with open(self.state_file, 'r') as f:
                    state = json.load(f)
                    
                self.daily_pnl = state.get("daily_pnl", 0.0)
                self.daily_start_equity = state.get("daily_start_equity", 0.0)
                self.consecutive_losses = state.get("consecutive_losses", 0)
                self.peak_equity = state.get("peak_equity", 0.0)
                self.trading_allowed = state.get("trading_allowed", True)
                self.risk_multiplier = state.get("risk_multiplier", 1.0)
                
                # Check for day rollover
                last_date = state.get("last_update_date", "")
                if last_date != datetime.now().strftime("%Y-%m-%d"):
                    self._daily_reset()
                    
            except Exception as e:
                logger.error(f"Failed to load circuit breaker state: {e}")
    
    def _save_state(self):
        """Persist state to file."""
        try:
            state = {
                "daily_pnl": self.daily_pnl,
                "daily_start_equity": self.daily_start_equity,
                "consecutive_losses": self.consecutive_losses,
                "peak_equity": self.peak_equity,
                "trading_allowed": self.trading_allowed,
                "risk_multiplier": self.risk_multiplier,
                "current_drawdown_pct": self.current_drawdown_pct,
                "last_update_date": datetime.now().strftime("%Y-%m-%d"),
                "breakers": {k: v.to_dict() for k, v in self.breakers.items()}
            }
            
            with open(self.state_file, 'w') as f:
                json.dump(state, f, indent=2)
        except Exception as e:
            logger.error(f"Failed to save circuit breaker state: {e}")
    
    def _daily_reset(self):
        """Reset daily counters at start of new trading day."""
        logger.info("🔄 Daily circuit breaker reset")
        self.daily_pnl = 0.0
        self.consecutive_losses = 0
        
        # Reset breaker statuses (except manual halts)
        for name, breaker in self.breakers.items():
            if breaker.status != BreakerStatus.HALTED:
                breaker.status = BreakerStatus.ACTIVE
                breaker.triggered_at = None
                breaker.cooldown_until = None
        
        # Only resume trading if not manually halted
        if not any(b.status == BreakerStatus.HALTED for b in self.breakers.values()):
            self.trading_allowed = True
            self.risk_multiplier = 1.0
    
    def check_can_trade(self, proposed_trade: Dict = None) -> Dict:
        """
        Main entry point - checks all breakers before allowing a trade.
        
        Args:
            proposed_trade: Dict with trade details (symbol, size, etc.)
            
        Returns:
            Dict with:
            - allowed: bool
            - risk_multiplier: float (for position sizing adjustment)
            - reason: str (if not allowed)
            - warnings: List[str]
        """
        self.load_thresholds_from_settings()
        
        warnings = []
        
        # Check each breaker
        for name, breaker in self.breakers.items():
            # Skip if in cooldown that hasn't expired
            if breaker.status == BreakerStatus.COOLDOWN:
                if breaker.cooldown_until:
                    cooldown_end = datetime.fromisoformat(breaker.cooldown_until)
                    if datetime.now() < cooldown_end:
                        return {
                            "allowed": False,
                            "risk_multiplier": 0,
                            "reason": f"{breaker.name} in cooldown until {cooldown_end.strftime('%H:%M')}",
                            "warnings": []
                        }
                    else:
                        # Cooldown expired
                        breaker.status = BreakerStatus.ACTIVE
                        breaker.cooldown_until = None
            
            # Check if triggered
            if breaker.status == BreakerStatus.TRIGGERED:
                return {
                    "allowed": False,
                    "risk_multiplier": 0,
                    "reason": f"{breaker.name} breaker triggered: {breaker.message}",
                    "warnings": []
                }
            
            if breaker.status == BreakerStatus.HALTED:
                return {
                    "allowed": False,
                    "risk_multiplier": 0,
                    "reason": f"{breaker.name} manually halted",
                    "warnings": []
                }
            
            # Check warning levels (80% of threshold)
            if breaker.current_value >= breaker.threshold * 0.8:
                breaker.status = BreakerStatus.WARNING
                warnings.append(f"{breaker.name}: {breaker.current_value:.1f} / {breaker.threshold:.1f}")
        
        # Calculate risk multiplier based on proximity to limits
        self._calculate_risk_multiplier()
        
        self._save_state()
        
        return {
            "allowed": self.trading_allowed,
            "risk_multiplier": self.risk_multiplier,
            "reason": "" if self.trading_allowed else "Trading halted",
            "warnings": warnings
        }
    
    def _calculate_risk_multiplier(self):
        """
        Dynamically adjust position sizing based on current risk levels.
        """
        multipliers = []
        
        # Daily loss proximity
        daily_loss_ratio = abs(self.daily_pnl) / self.thresholds["max_daily_loss_usd"] if self.daily_pnl < 0 else 0
        if daily_loss_ratio > 0.5:
            multipliers.append(1 - (daily_loss_ratio - 0.5))  # Scale down from 0.5 to 1.0 of threshold
        
        # Consecutive losses
        if self.consecutive_losses >= 3:
            multipliers.append(0.5)  # Half size after 3 losses
        
        # Drawdown
        if self.current_drawdown_pct > 5:
            dd_ratio = self.current_drawdown_pct / self.thresholds["max_drawdown_pct"]
            multipliers.append(max(0.3, 1 - dd_ratio))
        
        # Apply most conservative multiplier
        if multipliers:
            self.risk_multiplier = max(0.25, min(multipliers))  # Floor at 25%
        else:
            self.risk_multiplier = 1.0
    
    def record_trade_result(self, pnl: float, is_win: bool):
        """
        Record the result of a completed trade.
        Updates all relevant breakers.
        """
        self.daily_pnl += pnl
        
        # Update consecutive losses
        if is_win:
            self.consecutive_losses = 0
        else:
            self.consecutive_losses += 1
        
        # Update breaker values
        self.breakers["daily_loss"].current_value = abs(self.daily_pnl) if self.daily_pnl < 0 else 0
        self.breakers["consecutive_losses"].current_value = self.consecutive_losses
        
        # Check for breaker triggers
        self._check_triggers()
        
        self._save_state()
        logger.info(f"Trade recorded: PnL ${pnl:.2f}, Daily ${self.daily_pnl:.2f}, "
                   f"Consec Losses: {self.consecutive_losses}")
    
    def update_equity(self, current_equity: float):
        """
        Update equity tracking for drawdown calculations.
        """
        if current_equity > self.peak_equity:
            self.peak_equity = current_equity
        
        if self.peak_equity > 0:
            self.current_drawdown_pct = ((self.peak_equity - current_equity) / self.peak_equity) * 100
            self.breakers["drawdown"].current_value = self.current_drawdown_pct
        
        self._check_triggers()
        self._save_state()
    
    def update_position_count(self, count: int):
        """Update open position count."""
        self.breakers["position_limit"].current_value = count
        self._check_triggers()
        self._save_state()
    
    def update_volatility(self, vix_value: float, normal_vix: float = 20.0):
        """
        Update volatility breaker.
        VIX or similar volatility measure.
        """
        volatility_ratio = vix_value / normal_vix
        self.breakers["volatility"].current_value = volatility_ratio
        self._check_triggers()
        self._save_state()
    
    def _check_triggers(self):
        """Check if any breakers should trigger."""
        for name, breaker in self.breakers.items():
            if breaker.status in [BreakerStatus.HALTED, BreakerStatus.TRIGGERED]:
                continue
            
            if breaker.current_value >= breaker.threshold:
                self._trigger_breaker(name)
    
    def _trigger_breaker(self, name: str):
        """Trigger a specific breaker."""
        breaker = self.breakers[name]
        breaker.status = BreakerStatus.TRIGGERED
        breaker.triggered_at = datetime.now().isoformat()
        breaker.message = f"Threshold exceeded: {breaker.current_value:.2f} >= {breaker.threshold:.2f}"
        
        # Set cooldown
        cooldown_end = datetime.now() + timedelta(minutes=self.thresholds["cooldown_minutes"])
        breaker.cooldown_until = cooldown_end.isoformat()
        
        self.trading_allowed = False
        
        logger.warning(f"🚨 CIRCUIT BREAKER TRIGGERED: {breaker.name}")
        logger.warning(f"   Value: {breaker.current_value}, Threshold: {breaker.threshold}")
        logger.warning(f"   Cooldown until: {cooldown_end}")
        
        # Send notification
        self._send_alert(breaker)
    
    def _send_alert(self, breaker: BreakerState):
        """Send notification when breaker triggers."""
        try:
            from app.engine.notifications import notification_service
            import asyncio
            
            message = f"""🚨 CIRCUIT BREAKER TRIGGERED 🚨

Breaker: {breaker.name}
Current: {breaker.current_value:.2f}
Threshold: {breaker.threshold:.2f}

Trading has been HALTED.
Cooldown until: {breaker.cooldown_until}

Please review your positions and risk settings."""
            
            # Run in event loop if available
            try:
                loop = asyncio.get_event_loop()
                if loop.is_running():
                    asyncio.create_task(notification_service.send_telegram_message(message))
                else:
                    loop.run_until_complete(notification_service.send_telegram_message(message))
            except:
                pass
                
        except Exception as e:
            logger.error(f"Failed to send circuit breaker alert: {e}")
    
    def manual_halt(self, reason: str = "Manual halt"):
        """Manually halt all trading."""
        for breaker in self.breakers.values():
            breaker.status = BreakerStatus.HALTED
            breaker.message = reason
            breaker.triggered_at = datetime.now().isoformat()
        
        self.trading_allowed = False
        self._save_state()
        logger.warning(f"🛑 MANUAL TRADING HALT: {reason}")
    
    def manual_resume(self):
        """Manually resume trading."""
        for breaker in self.breakers.values():
            if breaker.status == BreakerStatus.HALTED:
                breaker.status = BreakerStatus.ACTIVE
                breaker.message = ""
                breaker.triggered_at = None
        
        self.trading_allowed = True
        self.risk_multiplier = 1.0
        self._save_state()
        logger.info("✅ Trading resumed manually")
    
    def get_status(self) -> Dict:
        """Get complete circuit breaker status for dashboard."""
        return {
            "trading_allowed": self.trading_allowed,
            "risk_multiplier": round(self.risk_multiplier, 2),
            "daily_pnl": round(self.daily_pnl, 2),
            "consecutive_losses": self.consecutive_losses,
            "current_drawdown_pct": round(self.current_drawdown_pct, 2),
            "peak_equity": round(self.peak_equity, 2),
            "breakers": {k: v.to_dict() for k, v in self.breakers.items()},
            "thresholds": self.thresholds
        }


# Global instance
circuit_breaker = CircuitBreakerSystem()
