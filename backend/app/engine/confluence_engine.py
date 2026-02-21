from typing import Dict, Any, Optional, List, TYPE_CHECKING
from datetime import datetime
import pandas as pd

if TYPE_CHECKING:
    from app.engine.technical_analysis import TechnicalSignal, TechnicalAnalysisEngine
    from app.engine.sentiment_analysis import SentimentScore, SentimentAnalysisEngine
    from app.engine.crypto_exchange import CryptoExchangeService
    from app.engine.regime_detector import RegimeDetector
    from app.engine.risk_manager import RiskManager
from pydantic import BaseModel

class ConfluenceScore(BaseModel):
    symbol: str
    timeframe: str
    timestamp: str
    confidence: float  # 0.0 to 1.0
    action: str        # BUY, SELL, HOLD, NEUTRAL
    technical_score: float
    sentiment_score: float
    fundamental_score: float
    regime: str
    liquidity: str
    reasoning: List[str]
    stop_loss: float
    take_profit: float
    risk_reward_ratio: float
    ai_analysis: Optional[Dict[str, Any]] = None # New Field

class UnifiedConfluenceEngine:
    """
    Unified Confluence Engine - The Brain of the Trading System.
    Combines Technical, Fundamental, and Sentiment analysis with detailed reasoning.
    Now includes Market Regime detection and Risk Management.
    """
    
    def __init__(self):
        # LAZY LOAD ENGINES
        from app.engine.technical_analysis import TechnicalAnalysisEngine
        from app.engine.sentiment_analysis import SentimentAnalysisEngine
        from app.engine.regime_detector import RegimeDetector
        from app.engine.risk_manager import RiskManager
        from app.engine.ai_analyst import ai_analyst # New Import
        
        self.technical_engine = TechnicalAnalysisEngine()
        self.sentiment_engine = SentimentAnalysisEngine()
        self.regime_detector = RegimeDetector()
        self.risk_manager = RiskManager()
        self.ai_analyst = ai_analyst
        
        # Configuration
        self.min_confidence_to_trade = 0.65  # 65% confidence minimum
        self.technical_weight = 0.5
        self.sentiment_weight = 0.3
        self.fundamental_weight = 0.2
    
    def normalize_sentiment(self, sentiment_score: float) -> float:
        """Convert sentiment from -1,1 range to 0,1 range."""
        return (sentiment_score + 1) / 2
    
    async def analyze_technical(self, symbol: str, timeframe: str, exchange: 'CryptoExchangeService') -> 'TechnicalSignal':
        """Perform technical analysis."""
        # Get market data
        df = await exchange.get_ohlcv(symbol, timeframe, limit=200)
        
        if df.empty:
            # We need to construct a TechnicalSignal manually if we can't import the class
            # But wait, we need the class to instantiate it.
            # We must import the class inside the method.
            from app.engine.technical_analysis import TechnicalSignal
            return TechnicalSignal('NEUTRAL', 0.0, 'No data available', {})
        
        # Analyze
        signal = self.technical_engine.analyze(df)
        return signal

    async def analyze_fundamental(self, symbol: str) -> Dict[str, Any]:
        """
        Analyze fundamental factors using CoinGecko.
        """
        try:
            from app.engine.fundamental_engine import fundamental_engine
            market_data = await fundamental_engine.get_market_data(symbol)
            score = fundamental_engine.calculate_fundamental_score(market_data)
            return {
                "score": score,
                "data": market_data
            }
        except Exception as e:
            print(f"Fundamental Analysis Error: {e}")
            return {"score": 0.5, "data": {}}


    async def analyze_sentiment(self, symbol: str) -> 'SentimentScore':
        """Perform sentiment analysis."""
        sentiment = await self.sentiment_engine.analyze(symbol)
        return sentiment
    
    async def get_confluence_score(
        self, 
        symbol: str, 
        timeframe: str = "1h",
        exchange_name: str = "binance"
    ) -> ConfluenceScore:
        """
        Get comprehensive confluence score with MTF filtering.
        """
        # Initialize exchange
        exchange = CryptoExchangeService(exchange_name)
        
        # 1. Fetch Multi-Timeframe Data
        # Main timeframe for execution (e.g. 1h)
        df_main = await exchange.get_ohlcv(symbol, timeframe, limit=200)
        # Higher timeframe for trend filtering (e.g. 4h)
        df_4h = await exchange.get_ohlcv(symbol, "4h", limit=100)
        
        if df_main.empty:
            return self._get_empty_score(symbol, timeframe)
            
        # 2. Higher Timeframe Analysis (MTF Filtering)
        mtf_trend = "ranging"
        mtf_reason = "4H trend not detected"
        if not df_4h.empty:
            regime_4h = self.regime_detector.analyze(df_4h)
            mtf_trend = regime_4h.trend
            mtf_reason = f"4H Trend: {mtf_trend.upper()}"

        # 3. Main Analysis Layers
        tech_signal = self.technical_engine.analyze(df_main)
        sentiment_data = await self.sentiment_engine.analyze(symbol)
        fundamental_analysis = await self.analyze_fundamental(symbol)
        fundamental_score = fundamental_analysis["score"]
        market_regime = self.regime_detector.analyze(df_main)
        
        # 3.5. Oracle Social Check (NEW)
        social_data = await self.oracle.get_social_sentiment(symbol)
        social_bonus = 0.0
        if social_data.get("hype_score", 50) > 80:
             social_bonus = 0.15 # Massive confidence boost for Hype
        
        # 4. Multi-Timeframe Filtering Logic
        # Trend Alignment: Only follow main TF signal if it aligns with 4H trend
        mtf_alignment = False
        signal_type = tech_signal.signal_type
        
        if mtf_trend == "bullish" and signal_type == "BUY":
            mtf_alignment = True
        elif mtf_trend == "bearish" and signal_type == "SELL":
            mtf_alignment = True
        elif mtf_trend == "ranging":
            mtf_alignment = True # Allow both in ranging higher TF (lower probability)
            
        # 5. Core Score Calculation
        tech_score = tech_signal.strength
        sent_score_normalized = self.normalize_sentiment(sentiment_data.score)
        
        final_score = (
            tech_score * self.technical_weight +
            sent_score_normalized * self.sentiment_weight +
            fundamental_score * self.fundamental_weight
        ) + social_bonus
        
        # Cap at 1.0
        final_score = min(1.0, final_score)
        
        # 6. Final Decision & Strength
        # Penalize if not aligned with MTF
        if not mtf_alignment and signal_type != "NEUTRAL":
            final_score *= 0.5 # Substantial reduction for counter-trend trades
            
        if final_score >= 0.8:
            strength = "STRONG"
        elif final_score >= 0.6:
            strength = "MODERATE"
        else:
            strength = "WEAK"
        
        # is_valid requires threshold AND trend alignment for execution approval
        is_valid = (
            final_score >= self.min_confidence_to_trade and 
            signal_type != 'NEUTRAL' and 
            mtf_alignment
        )

        # 7. Risk Management
        risk_params = None
        if is_valid:
            curr_price = df_main['close'].iloc[-1]
            risk_params = self.risk_manager.get_risk_parameters(df_main, curr_price, signal_type)
        
        # 8. Build Reasoning
        fund_data = fundamental_analysis.get("data", {})
        fund_reasoning = "N/A"
        if fund_data:
            fund_reasoning = f"MCap: ${fund_data.get('market_cap', 0):,.0f} | Rank: {fund_data.get('market_cap_rank', 0)} | FDV Ratio: {(fund_data.get('fdv', 1)/max(fund_data.get('market_cap', 1), 1)):.2f}"

        confluence_parts = []
        if tech_score >= 0.6:
            confluence_parts.append(f"Technical {signal_type} strength: {tech_score:.1%}")
        
        if mtf_alignment:
            confluence_parts.append(f"MTF Alignment: YES ({mtf_reason})")
        else:
            confluence_parts.append(f"MTF Alignment: NO ({mtf_reason})")
            
        if social_bonus > 0:
            confluence_parts.append(f"ORACLE HYPE: {social_data.get('narrative')}")

        confluence_summary = " | ".join(confluence_parts)
        
        risk_parts = []
        if not mtf_alignment:
            risk_parts.append(f"[!] COUNTER-TREND: 1H {signal_type} vs 4H {mtf_trend.upper()}")
        
        if market_regime.volatility == 'high':
            risk_parts.append("[!] HIGH VOLATILITY - Wide stops recommended")
            
        if not is_valid:
            if not mtf_alignment:
                risk_parts.append("[-] MTF Trend Conflict - Trade Blocked")
            else:
                risk_parts.append("[-] Confidence below threshold - NO TRADE")
        else:
            risk_parts.append(f"[+] Trade approved - {strength} conviction")
        
        risk_assessment = " | ".join(risk_parts)

        # 7.5. (NEW) AI ANALYST VETO
        ai_data = {}
        if is_valid:
            # Prepare data for AI
            summary_data = {
                "symbol": symbol,
                "technical_score": tech_score,
                "sentiment_score": sentiment_data.score,
                "fundamental_data": str(fund_data),
                "social_data": social_data, # Pass Oracle data to AI
                "market_regime": asdict(market_regime),
                "reason": {
                    "confluence_summary": confluence_summary,
                    "risk_assessment": risk_assessment
                }
            }
            # Ask the AI
            try:
                ai_data = await self.ai_analyst.analyze_trade_setup(symbol, summary_data)
                
                if ai_data.get("decision") == "VETO":
                    is_valid = False
                    risk_assessment += f" | [!] AI VETOED: {ai_data.get('reasoning')}"
                    strength = "AI_BLOCKED"
                else:
                    risk_assessment += f" | [+] AI STARTED: {ai_data.get('reasoning')}"
            except Exception as e:
                print(f"AI Check Error: {e}")
        
        reason = TradeReason(
            technical_reasoning=tech_signal.reason,
            sentiment_reasoning=sentiment_data.details,
            fundamental_reasoning=fund_reasoning,
            market_regime=f"{market_regime.description}\nMTF Context: {mtf_reason}",
            confluence_summary=confluence_summary,
            risk_assessment=risk_assessment,
            risk_parameters=asdict(risk_params) if risk_params else None
        )
        
        return ConfluenceScore(
            technical_score=tech_score,
            sentiment_score=sentiment_data.score,
            fundamental_score=fundamental_score,
            final_score=final_score,
            signal=signal_type,
            strength=strength,
            is_valid=is_valid,
            reason=reason,
            technical_data={**tech_signal.indicators, 'mtf_trend': mtf_trend},
            sentiment_data={
                'sources': sentiment_data.sources, 
                'confidence': sentiment_data.confidence,
                'value': sentiment_data.value,
                'classification': sentiment_data.classification
            },
            market_regime=asdict(market_regime),
            risk_parameters=asdict(risk_params) if risk_params else None,
            symbol=symbol,
            timestamp=datetime.utcnow().isoformat(),
            timeframe=timeframe,
            fundamental_data=fund_data,
            ai_analysis=ai_data, # Include AI report
            social_data=social_data # Include Oracle Report
        )

    def _get_empty_score(self, symbol: str, timeframe: str) -> ConfluenceScore:
        """Helper to return empty score when data is missing."""
        reason = TradeReason(
            technical_reasoning="No data", sentiment_reasoning="N/A", fundamental_reasoning="N/A",
            market_regime="Unknown", confluence_summary="N/A", risk_assessment="N/A"
        )
        return ConfluenceScore(
            technical_score=0, sentiment_score=0, fundamental_score=0.5, final_score=0,
            signal='NEUTRAL', strength='WEAK', is_valid=False, reason=reason,
            technical_data={}, sentiment_data={}, symbol=symbol,
            timestamp=datetime.utcnow().isoformat(), timeframe=timeframe
        )
    
    def format_trade_reasoning(self, score: ConfluenceScore) -> str:
        """
        Format the trade reasoning into a human-readable report.
        """
        risk_lines = ""
        if score.risk_parameters:
            rp = score.risk_parameters
            risk_lines = f"""
TARGETS AND RISK:
- Entry: ~{score.technical_data.get('price', 0):.2f}
- Stop Loss: {rp['stop_loss']:.2f}
- Take Profit: {rp['take_profit']:.2f}
- RR Ratio: {rp['risk_reward_ratio']:.2f}
- Position Size: {rp['position_size']:.4f} units
"""

        report = f"""
================================================================================
TRADE SIGNAL ANALYSIS: {score.symbol}
================================================================================

SIGNAL: {score.signal}
STRENGTH: {score.strength}
CONFIDENCE: {score.final_score:.1%}
EXECUTE: {'YES' if score.is_valid else 'NO'}
{risk_lines}

MARKET REGIME:
{score.reason.market_regime}

TECHNICAL ANALYSIS (Weight: {self.technical_weight:.0%}, Score: {score.technical_score:.1%}):
{score.reason.technical_reasoning}

SENTIMENT ANALYSIS (Weight: {self.sentiment_weight:.0%}, Score: {score.sentiment_score:.2f}):
{score.reason.sentiment_reasoning}

CONFLUENCE SUMMARY:
{score.reason.confluence_summary}

RISK ASSESSMENT:
{score.reason.risk_assessment}

Timestamp: {score.timestamp}
Timeframe: {score.timeframe}
================================================================================
"""
        return report
