"""
OPPORTUNITY HUNTER - Cross-Market Opportunity Finder

This module is responsible for scanning ALL available markets (Crypto, Forex, Metals, 
Stocks, Indices) to find the best opportunities to achieve daily profit targets.

Philosophy:
- Capital preservation is paramount
- We seek asymmetric risk/reward (minimum 2:1)
- Diversification across asset classes reduces correlation risk
- We only take high-confluence setups (score >= threshold)
"""

import asyncio
import logging
from typing import Dict, List, Optional
from datetime import datetime
from dataclasses import dataclass
from enum import Enum

logger = logging.getLogger("OpportunityHunter")


class AssetClass(Enum):
    CRYPTO = "CRYPTO"
    FOREX = "FOREX"
    METALS = "METALS"
    EQUITY = "EQUITY"
    INDEX = "INDEX"


@dataclass
class Opportunity:
    """Represents a trading opportunity."""
    symbol: str
    asset_class: AssetClass
    signal: str  # BUY or SELL
    confidence: float  # 0-100
    entry_price: float
    stop_loss: float
    take_profit: float
    risk_reward: float
    expected_profit_usd: float
    position_size_usd: float
    reasoning: str
    regime: str
    timestamp: datetime
    
    def to_dict(self) -> Dict:
        return {
            "symbol": self.symbol,
            "asset_class": self.asset_class.value,
            "signal": self.signal,
            "confidence": self.confidence,
            "entry_price": self.entry_price,
            "stop_loss": self.stop_loss,
            "take_profit": self.take_profit,
            "risk_reward": round(self.risk_reward, 2),
            "expected_profit_usd": round(self.expected_profit_usd, 2),
            "position_size_usd": round(self.position_size_usd, 2),
            "reasoning": self.reasoning,
            "regime": self.regime,
            "timestamp": self.timestamp.isoformat()
        }


class OpportunityHunter:
    """
    Scans all markets to find opportunities that can help achieve daily profit targets.
    Implements portfolio-level risk management and diversification.
    """
    
    # Asset universe for each class
    CRYPTO_UNIVERSE = [
        "BTC/USDT", "ETH/USDT", "SOL/USDT", "XRP/USDT", "BNB/USDT",
        "ADA/USDT", "AVAX/USDT", "DOT/USDT", "LINK/USDT", "MATIC/USDT",
        "ATOM/USDT", "UNI/USDT", "LTC/USDT", "FIL/USDT", "NEAR/USDT"
    ]
    
    FOREX_UNIVERSE = [
        "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD",
        "NZDUSD", "USDCHF", "EURGBP", "EURJPY", "GBPJPY"
    ]
    
    METALS_UNIVERSE = ["XAUUSD", "XAGUSD"]  # Gold, Silver
    
    EQUITY_UNIVERSE = [
        "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA",
        "META", "TSLA", "AMD", "NFLX", "DIS"
    ]
    
    INDEX_UNIVERSE = ["SPY", "QQQ", "DIA", "IWM"]  # US Indices ETFs
    
    def __init__(self):
        self.opportunities: List[Opportunity] = []
        self.last_scan_time: Optional[datetime] = None
        self.daily_target: float = 0.0
        self.current_daily_pnl: float = 0.0
        self.max_allocation_per_asset: float = 0.20  # Max 20% per single asset
        self.max_allocation_per_class: float = 0.40  # Max 40% per asset class
        
    async def hunt(self, 
                   daily_target: float,
                   current_pnl: float,
                   available_capital: float,
                   risk_multiplier: float = 1.0,
                   min_confidence: float = 75.0) -> List[Opportunity]:
        """
        Main hunting function - scans all markets for opportunities.
        
        Args:
            daily_target: The profit target for today
            current_pnl: Current P&L for today
            available_capital: Capital available for new positions
            risk_multiplier: Aggression modifier from wealth manager
            min_confidence: Minimum confluence score required
            
        Returns:
            List of Opportunity objects sorted by expected value
        """
        self.daily_target = daily_target
        self.current_daily_pnl = current_pnl
        remaining_target = max(0, daily_target - current_pnl)
        
        logger.info(f"🎯 Hunting for opportunities. Target: ${daily_target:.2f}, "
                   f"Current: ${current_pnl:.2f}, Remaining: ${remaining_target:.2f}")
        
        self.opportunities = []
        
        # Scan all asset classes in parallel
        scan_tasks = [
            self._scan_crypto(available_capital, min_confidence),
            self._scan_forex(available_capital, min_confidence),
            self._scan_metals(available_capital, min_confidence),
            self._scan_equities(available_capital, min_confidence),
        ]
        
        results = await asyncio.gather(*scan_tasks, return_exceptions=True)
        
        for result in results:
            if isinstance(result, Exception):
                logger.error(f"Scan error: {result}")
            elif result:
                self.opportunities.extend(result)
        
        # Filter and rank opportunities
        valid_opps = [
            opp for opp in self.opportunities 
            if opp.confidence >= min_confidence and opp.risk_reward >= 1.5
        ]
        
        # Sort by expected value (confidence * expected profit)
        valid_opps.sort(
            key=lambda x: x.confidence * x.expected_profit_usd, 
            reverse=True
        )
        
        # Apply diversification rules
        diversified = self._apply_diversification(valid_opps, available_capital)
        
        self.last_scan_time = datetime.now()
        logger.info(f"🎯 Found {len(diversified)} opportunities after diversification")
        
        return diversified
    
    async def _scan_crypto(self, capital: float, min_conf: float) -> List[Opportunity]:
        """Scan cryptocurrency markets."""
        opportunities = []
        
        try:
            from app.engine.crypto_exchange import crypto_service
            from app.engine.technical_analysis import TechnicalAnalysisEngine
            from app.ai.regime_classifier import regime_classifier
            from app.ai.confidence_scorer import confidence_scorer
            
            ta_engine = TechnicalAnalysisEngine()
            
            for symbol in self.CRYPTO_UNIVERSE:
                try:
                    # Get OHLCV data
                    df = await crypto_service.get_ohlcv(symbol, "15m", 100)
                    if df.empty:
                        continue
                    
                    # Technical Analysis
                    ta_result = ta_engine.analyze(df)
                    if not ta_result:
                        continue
                    
                    # Regime Detection
                    regime = regime_classifier.classify(df)
                    
                    # Confidence Scoring
                    confidence = confidence_scorer.score({
                        "technical": ta_result,
                        "regime": regime,
                        "sentiment": {"score": 50}  # Neutral default
                    })
                    
                    if confidence < min_conf:
                        continue
                    
                    # Get current price
                    current_price = await crypto_service.get_current_price(symbol)
                    if current_price <= 0:
                        continue
                    
                    # Calculate entry/SL/TP
                    signal = ta_result.get("signal", "WAIT")
                    if signal == "WAIT":
                        continue
                    
                    atr = ta_result.get("atr", current_price * 0.02)
                    
                    if signal == "BUY":
                        entry = current_price
                        sl = entry - (atr * 1.5)
                        tp = entry + (atr * 3.0)
                    else:  # SELL
                        entry = current_price
                        sl = entry + (atr * 1.5)
                        tp = entry - (atr * 3.0)
                    
                    risk = abs(entry - sl)
                    reward = abs(tp - entry)
                    rr = reward / risk if risk > 0 else 0
                    
                    # Position sizing based on 2% risk
                    risk_amount = capital * 0.02
                    position_size = risk_amount / (risk / entry) if risk > 0 else 0
                    expected_profit = position_size * (reward / entry)
                    
                    opportunities.append(Opportunity(
                        symbol=symbol,
                        asset_class=AssetClass.CRYPTO,
                        signal=signal,
                        confidence=confidence,
                        entry_price=entry,
                        stop_loss=sl,
                        take_profit=tp,
                        risk_reward=rr,
                        expected_profit_usd=expected_profit,
                        position_size_usd=position_size,
                        reasoning=ta_result.get("reason", "Technical confluence"),
                        regime=regime,
                        timestamp=datetime.now()
                    ))
                    
                except Exception as e:
                    logger.debug(f"Error scanning {symbol}: {e}")
                    continue
                    
        except Exception as e:
            logger.error(f"Crypto scan error: {e}")
        
        return opportunities
    
    async def _scan_forex(self, capital: float, min_conf: float) -> List[Opportunity]:
        """Scan forex markets."""
        opportunities = []
        
        try:
            from app.engine.macro.universal_adapter import universal_adapter
            from app.engine.technical_analysis import TechnicalAnalysisEngine
            from app.ai.regime_classifier import regime_classifier
            
            ta_engine = TechnicalAnalysisEngine()
            
            # Check if forex market is open
            if not universal_adapter.is_market_open("EURUSD"):
                logger.info("Forex market closed")
                return opportunities
            
            for symbol in self.FOREX_UNIVERSE:
                try:
                    # Get price (simplified - would need proper OHLCV source)
                    price = await universal_adapter.get_price(symbol)
                    if price <= 0:
                        continue
                    
                    # For forex, use Yahoo/MT5 data if available
                    # This is a simplified placeholder
                    # In production, integrate with MT5 historical data
                    
                    # Create opportunity if basic conditions met
                    # (Full implementation would need OHLCV data)
                    
                except Exception as e:
                    logger.debug(f"Error scanning forex {symbol}: {e}")
                    continue
                    
        except Exception as e:
            logger.error(f"Forex scan error: {e}")
        
        return opportunities
    
    async def _scan_metals(self, capital: float, min_conf: float) -> List[Opportunity]:
        """Scan precious metals markets."""
        opportunities = []
        
        try:
            from app.engine.macro.universal_adapter import universal_adapter
            
            if not universal_adapter.is_market_open("XAUUSD"):
                return opportunities
            
            for symbol in self.METALS_UNIVERSE:
                try:
                    price = await universal_adapter.get_price(symbol)
                    if price <= 0:
                        continue
                    
                    # Simplified - would integrate with full TA pipeline
                    
                except Exception as e:
                    logger.debug(f"Error scanning metal {symbol}: {e}")
                    continue
                    
        except Exception as e:
            logger.error(f"Metals scan error: {e}")
        
        return opportunities
    
    async def _scan_equities(self, capital: float, min_conf: float) -> List[Opportunity]:
        """Scan equity markets."""
        opportunities = []
        
        try:
            from app.engine.macro.universal_adapter import universal_adapter
            
            # Check market hours (simplified)
            now = datetime.now()
            if now.weekday() >= 5:  # Weekend
                return opportunities
            
            for symbol in self.EQUITY_UNIVERSE:
                try:
                    price = await universal_adapter.get_price(symbol)
                    if price <= 0:
                        continue
                    
                    # Simplified - would integrate with full TA pipeline
                    
                except Exception as e:
                    logger.debug(f"Error scanning equity {symbol}: {e}")
                    continue
                    
        except Exception as e:
            logger.error(f"Equity scan error: {e}")
        
        return opportunities
    
    def _apply_diversification(self, opportunities: List[Opportunity], capital: float) -> List[Opportunity]:
        """
        Apply portfolio-level diversification rules.
        - Max X% per single asset
        - Max Y% per asset class
        - Limit correlated positions
        """
        diversified = []
        class_allocation = {cls: 0.0 for cls in AssetClass}
        total_allocation = 0.0
        
        for opp in opportunities:
            # Check single asset limit
            asset_allocation = opp.position_size_usd / capital
            if asset_allocation > self.max_allocation_per_asset:
                opp.position_size_usd = capital * self.max_allocation_per_asset
                opp.expected_profit_usd = opp.position_size_usd * (
                    abs(opp.take_profit - opp.entry_price) / opp.entry_price
                )
                asset_allocation = self.max_allocation_per_asset
            
            # Check class limit
            if class_allocation[opp.asset_class] + asset_allocation > self.max_allocation_per_class:
                continue
            
            # Check total portfolio limit (max 80% deployed)
            if total_allocation + asset_allocation > 0.80:
                continue
            
            # Add to diversified list
            diversified.append(opp)
            class_allocation[opp.asset_class] += asset_allocation
            total_allocation += asset_allocation
        
        return diversified
    
    def get_portfolio_allocation(self, opportunities: List[Opportunity], capital: float) -> Dict:
        """
        Calculate the portfolio allocation for a set of opportunities.
        """
        allocation = {cls.value: 0.0 for cls in AssetClass}
        
        for opp in opportunities:
            pct = (opp.position_size_usd / capital) * 100
            allocation[opp.asset_class.value] += pct
        
        allocation["CASH"] = 100 - sum(allocation.values())
        
        return allocation
    
    def calculate_combined_expected_value(self, opportunities: List[Opportunity]) -> Dict:
        """
        Calculate combined portfolio metrics.
        """
        if not opportunities:
            return {
                "total_positions": 0,
                "total_capital_deployed": 0,
                "expected_profit": 0,
                "average_confidence": 0,
                "average_risk_reward": 0
            }
        
        total_capital = sum(opp.position_size_usd for opp in opportunities)
        expected_profit = sum(opp.expected_profit_usd for opp in opportunities)
        avg_confidence = sum(opp.confidence for opp in opportunities) / len(opportunities)
        avg_rr = sum(opp.risk_reward for opp in opportunities) / len(opportunities)
        
        return {
            "total_positions": len(opportunities),
            "total_capital_deployed": round(total_capital, 2),
            "expected_profit": round(expected_profit, 2),
            "average_confidence": round(avg_confidence, 2),
            "average_risk_reward": round(avg_rr, 2),
            "win_probability_estimate": round(avg_confidence / 100, 2)
        }


# Global instance
opportunity_hunter = OpportunityHunter()
