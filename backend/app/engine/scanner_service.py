import json
import asyncio
from typing import Dict
from app.api.websocket import manager # WebSocket Bridge
import app.api.settings as settings
import logging

# Dashboard API Integration
try:
    from app.api.dashboard import add_audit_event, add_stealth_log
except ImportError:
    def add_audit_event(event_type, title): pass
    def add_stealth_log(msg, log_type="info"): pass

logger = logging.getLogger("ScannerService")

class ScannerService:
    def __init__(self):
        # Use Multi-Source Provider for resilient data fetching
        from app.engine.multi_source_provider import multi_source_provider
        from app.engine.crypto_exchange import crypto_service
        from app.engine.coingecko_service import coingecko_service
        self.data_provider = multi_source_provider  # Primary: Multi-source with fallbacks
        self.crypto_exchange = crypto_service  # Legacy: Keep for order execution
        self.coingecko_service = coingecko_service  # CoinGecko for fundamental data
        
        # Lazy Import Engines (guarded against numpy/sklearn binary issues)
        try:
            from app.engine.trade_execution import TradeExecutionService
            self.trade_executor = TradeExecutionService()
        except Exception as e:
            logger.warning(f"TradeExecutionService unavailable: {e}")
            self.trade_executor = None

        from app.engine.technical_analysis import TechnicalAnalysisEngine
        from app.engine.fundamental_engine import FundamentalEngine
        from app.engine.sentiment_analysis import SentimentAnalysisEngine

        try:
            from app.ai.regime_classifier import regime_classifier
            self.regime_classifier = regime_classifier
        except Exception as e:
            logger.warning(f"RegimeClassifier unavailable (sklearn issue): {e}")
            self.regime_classifier = None

        try:
            from app.ai.confidence_scorer import confidence_scorer
            self.confidence_scorer = confidence_scorer
        except Exception as e:
            logger.warning(f"ConfidenceScorer unavailable: {e}")
            self.confidence_scorer = None

        self.ta_engine = TechnicalAnalysisEngine()
        self.fund_engine = FundamentalEngine()
        self.sent_engine = SentimentAnalysisEngine()
        
        # Default scan limit (top coins by market cap)
        self.default_scan_limit = 100  # Scan top 100 coins by default
        
        from app.core.settings_manager import settings as config_manager
        self.config_manager = config_manager  # Store reference for use in methods
        
        # Load Risk Settings
        risk_config = config_manager.get("risk", "default") or {}
        self.min_position_size = risk_config.get("min_position_size", 20.0)
        self.take_profit_pct = risk_config.get("take_profit_pct", 0.10)
        self.stop_loss_pct = risk_config.get("stop_loss_pct", 0.05)
        self.confluence_threshold = 75
        
        # State
        self.cached_signals = []
        self._pending_signals = []  # Double-buffer: build here, swap to cached_signals when done
    
    def _get_scanner_config(self):
        """Get scanner configuration from settings."""
        scanner_config = self.config_manager.get("scanner", "default") or {}
        return {
            "enabled": scanner_config.get("enabled", True),
            "top_coins_limit": scanner_config.get("top_coins_limit", 100),
            "min_market_cap": scanner_config.get("min_market_cap", 10000000),
            "min_volume_24h": scanner_config.get("min_volume_24h", 1000000),
            "scan_interval_minutes": scanner_config.get("scan_interval_minutes", 5),
            "use_multi_source": scanner_config.get("use_multi_source", True),
            "include_crypto": scanner_config.get("include_crypto", True),
            "include_forex": scanner_config.get("include_forex", True),
            "include_stocks": scanner_config.get("include_stocks", True)
        } 

    # ... rest of methods ...

    # Continuation of class methods...

    async def scan_market(self):
        """
        Main Loop: Iterates through all configured assets and runs AI Analysis.
        """
        logger.info("Starting Global Market Scan...")
        
        # Get Scanner Configuration from UI settings
        scanner_config = self._get_scanner_config()
        
        if not scanner_config["enabled"]:
            logger.info("Scanner is disabled in settings. Skipping scan.")
            return []
        
        # Get Assets from Settings
        print("[DEBUG] Loading Settings...")
        from app.core.settings_manager import settings as config_manager
        assets = config_manager.get("strategy", "assets")
        
        # Load Scanner Filters
        scanner_tf = config_manager.get("strategy", "timeframe") or "15m"
        min_price = float(config_manager.get("strategy", "min_price") or 0.0)
        max_price = float(config_manager.get("strategy", "max_price") or 100000.0)
        if max_price == 0: max_price = 1000000000.0  # Very high default
        
        # Get scan limit from UI settings (default: top 100 coins)
        scan_limit = scanner_config["top_coins_limit"]
        
        # Double-buffer: build signals in _pending, swap to cached when scan completes
        # This keeps previous results visible via API during the scan
        self._pending_signals = []
        
        print(f"[DEBUG] Scanning {len(assets) if assets else scan_limit} assets on {scanner_tf} timeframe. Price Range: ${min_price} - ${max_price}")
        
        # =========================================================================
        # DYNAMIC ASSET UNIVERSE: Always use top coins by market cap
        # Uses Multi-Source Provider with automatic fallback
        # =========================================================================
        if not assets or len(assets) < 20:
            logger.info(f"🌐 Fetching Top {scan_limit} Coins by Market Cap (Multi-Source)...")
            
            try:
                # Use Multi-Source Provider for resilient data fetching
                from app.engine.multi_source_provider import multi_source_provider
                top_coins_data = await multi_source_provider.get_top_coins_by_market_cap(scan_limit)
                
                if top_coins_data:
                    assets = [coin['symbol'] for coin in top_coins_data]
                    logger.info(f"✅ Loaded {len(assets)} top coins from multi-source provider")
                    
                    # Store enriched coin data for later use
                    self._coin_metadata = {coin['symbol']: coin for coin in top_coins_data}
                else:
                    logger.warning("Multi-source provider returned empty, using fallback")
                    assets = self._get_fallback_assets()
                    
            except Exception as e:
                logger.error(f"Failed to fetch top coins: {e}. Using fallback assets.")
                assets = self._get_fallback_assets()

            # =========================================================================
            # APPEND NON-CRYPTO ASSETS (Forex, Commodities, Equities)
            # Check scanner config to see which asset classes are enabled
            # =========================================================================
            _non_crypto = []
            if scanner_config.get("include_forex", True):
                _non_crypto += [
                    "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD",
                    "NZDUSD", "USDCHF", "EURGBP", "EURJPY", "GBPJPY",
                ]
            if scanner_config.get("include_stocks", True):
                _non_crypto += [
                    "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL",
                    "TSLA", "META", "AMD", "JPM", "V",
                ]
            # Always include commodities (gold/silver)
            _non_crypto += ["XAUUSD", "XAGUSD"]

            # Deduplicate: Only add if not already in asset list
            existing_set = set(a.upper() for a in assets)
            for sym in _non_crypto:
                if sym.upper() not in existing_set:
                    assets.append(sym)

            logger.info(f"📊 Total scan universe: {len(assets)} assets (crypto + forex + equity + commodity)")
            
            # Check Wealth Velocity for risk adjustment
            try:
                from app.engine.institutional.wealth_manager import wealth_manager
                metrics = wealth_manager.get_aggression_metrics()
                
                # Reload Risk Settings Dynamically
                risk_config = config_manager.get("risk") or {}
                self.min_position_size = float(risk_config.get("min_position_size", 20.0))
                logger.info(f"Wealth Manager Mode: {metrics['mode']} | Base Size: ${self.min_position_size}")
                
                # In RECOVERY mode, limit CRYPTO to top 20 but KEEP all non-crypto
                if "RECOVERY" in metrics["mode"]:
                    crypto_only = [s for s in assets if "/" in s]
                    non_crypto_only = [s for s in assets if "/" not in s]
                    crypto_only = crypto_only[:20]
                    assets = crypto_only + non_crypto_only
                    logger.info(f"🛡️ RECOVERY MODE: {len(crypto_only)} crypto + {len(non_crypto_only)} non-crypto = {len(assets)} total")
            except Exception as e:
                logger.debug(f"Wealth manager check failed: {e}")
            
        # === FUNDAMENTAL FILTER (Optional Enhancement) ===
        try:
            # Only filter Crypto assets
            crypto_assets = [s for s in assets if "/" in s and "USDT" in s]
            other_assets = [s for s in assets if "/" not in s]
            
            print(f"[SCANNER] Processing {len(crypto_assets)} crypto assets...")
            market_data = await self.coingecko_service.fetch_market_data(crypto_assets)
            
            filtered_crypto = []
            for sym in crypto_assets:
                data = market_data.get(sym)
                if not data:
                    filtered_crypto.append(sym) # Keep if no data (safety)
                    continue
                    
                mcap = data.get('market_cap', 0)
                vol = data.get('volume_24h', 0)
                price = data.get('current_price', 0)
                
                # 1. Fundamental Filter (Trash Coins)
                # RELAXED: Only filter if we HAVE data and it is low. If 0 (API error), let it pass for Technical Analysis.
                is_trash = False
                if mcap > 0 and mcap < 25_000_000: is_trash = True
                if vol > 0 and vol < 1_000_000: is_trash = True
                
                # 2. User Price Filter
                price_ok = (price >= min_price and price <= max_price)
                
                if not is_trash and price_ok:
                    filtered_crypto.append(sym)
                else:
                    if is_trash:
                        logger.warning(f"🗑️ SKIPPED {sym}: Low Liquidity (Mcap ${mcap/1_000_000:.1f}M, Vol ${vol/1_000:.1f}K)")
                    elif not price_ok:
                        logger.warning(f"🚫 SKIPPED {sym}: Price ${price} out of range (${min_price}-${max_price})")
            
            assets = filtered_crypto + other_assets
            logger.info(f"[SCANNER] Active Assets after Fundamental Filter: {len(assets)}")
            
        except Exception as e:
            logger.error(f"Fundamental Filter Failed: {e}")
            # Continue with original assets on error

        # Get Global Sentiment once per loop
        print("[DEBUG] Analyzing Global Sentiment (May take time)...")
        try:
            global_sent = await self.sent_engine.analyze_sentiment()
            print("[DEBUG] Sentiment Analysis Complete.")
        except Exception as e:
            logger.error(f"Error analyzing global sentiment: {e}")
            global_sent = {"score": 50, "sentiment": "NEUTRAL"} # Fixed Fallback keys
            print("[DEBUG] Using Fallback Sentiment: NEUTRAL")
            global_sent_val = 50
            
            
        global_sent_val = global_sent.get('score', 50)
        
        for symbol in assets:
            try:
                print(f"[DEBUG] Processing {symbol}...")
                # Resolve Asset Class Authoritatively
                from app.engine.macro.universal_adapter import universal_adapter
                info = universal_adapter.resolve_listing(symbol)
                asset_class = info.get('class', 'CRYPTO')
                
                print(f"[DEBUG] Processing {symbol} ({asset_class})...")
                
                # Check Market Hours — still scan but flag as closed
                market_open = universal_adapter.is_market_open(symbol)
                if not market_open:
                    logger.info(f"💤 Market Closed for {symbol} ({asset_class}). Fetching last known data.")
                
                # Pass Timeframe to Analyze (even when market closed — show last data)
                # 90-second hard timeout per asset to prevent hangs on non-existent symbols
                try:
                    await asyncio.wait_for(
                        self.analyze_asset(asset_class, symbol, global_sent_val, timeframe=scanner_tf, market_open=market_open),
                        timeout=90
                    )
                except asyncio.TimeoutError:
                    logger.warning(f"⏱️ TIMEOUT scanning {symbol} after 90s — skipping")
                print(f"[DEBUG] Finished {symbol}")
                await asyncio.sleep(0.5) # Yield to event loop for HTTP requests
            except Exception as e:
                logger.error(f"Error scanning {symbol}: {e}")
                # Generate basic signal even on error to show something in UI
                try:
                    # Use universal_adapter for price (works for all asset classes)
                    from app.engine.macro.universal_adapter import universal_adapter
                    ac = universal_adapter.resolve_listing(symbol).get('class', 'CRYPTO')
                    price = await universal_adapter.get_price(symbol)
                    self._pending_signals.append({
                        "symbol": symbol,
                        "asset_class": ac,
                        "price": price,
                        "change24h": 0.0,
                        "score": 50,
                        "action": "WAIT",
                        "status": "MONITORING",
                        "recommendation": f"Analysis pending - {str(e)[:50]}",
                        "volatility": "SIDEWAYS",
                        "ai_confidence": 0,
                        "analysis": {}
                    })
                except:
                    pass

        # Swap: publish completed scan results atomically
        self.cached_signals = self._pending_signals
        logger.info(f"✅ Scan complete: {len(self.cached_signals)} signals published")
        return self.cached_signals

    def _get_fallback_assets(self) -> list:
        """
        Fallback list of top coins + forex/equity/commodity symbols
        when all data sources are unavailable.
        Covers multi-asset classes for complete market scanning.
        """
        return [
            # Top 10 Crypto
            "BTC/USDT", "ETH/USDT", "BNB/USDT", "SOL/USDT", "XRP/USDT",
            "DOGE/USDT", "ADA/USDT", "AVAX/USDT", "DOT/USDT", "LINK/USDT",
            # 11-20
            "MATIC/USDT", "LTC/USDT", "UNI/USDT", "ATOM/USDT", "ETC/USDT",
            "XLM/USDT", "NEAR/USDT", "APT/USDT", "INJ/USDT", "FIL/USDT",
            # 21-30
            "ARB/USDT", "OP/USDT", "IMX/USDT", "ALGO/USDT", "VET/USDT",
            "ICP/USDT", "AAVE/USDT", "GRT/USDT", "MKR/USDT", "SAND/USDT",
            # 31-40
            "MANA/USDT", "AXS/USDT", "THETA/USDT", "FTM/USDT", "KAVA/USDT",
            "RUNE/USDT", "CRV/USDT", "LDO/USDT", "SNX/USDT", "COMP/USDT",
            # 41-50
            "SUSHI/USDT", "YFI/USDT", "BAL/USDT", "1INCH/USDT", "ENJ/USDT",
            "GALA/USDT", "CHZ/USDT", "FLOW/USDT", "ROSE/USDT", "ZIL/USDT",
            # 51-60
            "STX/USDT", "TIA/USDT", "SEI/USDT", "SUI/USDT", "PEPE/USDT",
            "SHIB/USDT", "FLOKI/USDT", "WIF/USDT", "BONK/USDT", "ORDI/USDT",
            # 61-70
            "FET/USDT", "AGIX/USDT", "RNDR/USDT", "OCEAN/USDT", "TAO/USDT",
            "WLD/USDT", "AR/USDT", "KAS/USDT", "EGLD/USDT", "QNT/USDT",
            # 71-80
            "HBAR/USDT", "XMR/USDT", "TRX/USDT", "TON/USDT", "CKB/USDT",
            "LUNC/USDT", "NEO/USDT", "XTZ/USDT", "IOTA/USDT", "ZEC/USDT",
            # 81-90
            "BCH/USDT", "EOS/USDT", "WAVES/USDT", "DASH/USDT", "XEM/USDT",
            "BTT/USDT", "HOT/USDT", "ONE/USDT", "ZEN/USDT", "ICX/USDT",
            # 91-100
            "QTUM/USDT", "ONT/USDT", "SC/USDT", "RVN/USDT", "DGB/USDT",
            "DCR/USDT", "LSK/USDT", "STORJ/USDT", "ANKR/USDT", "CELO/USDT",
            # --- FOREX (Major & Minor Pairs) ---
            "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD",
            "NZDUSD", "USDCHF", "EURGBP", "EURJPY", "GBPJPY",
            # --- COMMODITIES ---
            "XAUUSD", "XAGUSD",
            # --- EQUITY (Top US Stocks) ---
            "AAPL", "MSFT", "NVDA", "AMZN", "GOOGL",
            "TSLA", "META", "AMD", "JPM", "V",
        ]

    def get_strategy_name(self, regime: str) -> str:
        """Determines the active strategy name based on regime."""
        if regime == "VOLATILE":
            return "Event-Driven (Breakout)"
        if regime == "SIDEWAYS":
             return "Mean Reversion (Range)"
        if regime == "BULLISH":
             return "Trend Following (Long)"
        if regime == "BEARISH":
             return "Trend Following (Short)"
        return "Hybrid"
        
    def get_dynamic_weights(self, regime: str) -> Dict[str, float]:
        """
        Returns strategy weights optimized for the current market regime.
        """
        # Load Base Weights
        from app.core.settings_manager import settings as config_manager
        base_weights = config_manager.get("strategy", "weights")
        if not base_weights:
             base_weights = {
                'WEIGHT_EMA': 1.5,
                'WEIGHT_RSI_LEVEL': 1.0, 
                'WEIGHT_SMC_OB': 2.0, 
                'WEIGHT_SMC_FVG': 1.0, 
                'WEIGHT_VOL_POC': 1.0, 
                'WEIGHT_LINREG': 0.5, 
                'WEIGHT_ASTRO': 0.5, 
                'WEIGHT_HARMONIC': 1.0,
                'WEIGHT_SENTIMENT': 1.0,
                'WEIGHT_FUNDAMENTAL': 1.0,
                'WEIGHT_TRENDLINE': 1.5,
                'WEIGHT_ICT_KILLZONE': 2.0,
                'WEIGHT_PATTERN_CDL': 1.5,
                'WEIGHT_PATTERN_CHART': 2.0,
                'WEIGHT_SNR': 2.5,
                'WEIGHT_LIQUIDITY_SWEEP': 3.5,
                'WEIGHT_HIDDEN_DIV': 2.5,
                'WEIGHT_FIBONACCI': 2.0
             }
        
        weights = base_weights.copy()
        
        # 1. Volatile / Event Driven
        if regime == "VOLATILE":
             weights['WEIGHT_SENTIMENT'] = 3.0 * weights.get('WEIGHT_SENTIMENT', 1.0)
             weights['WEIGHT_VOL_POC'] = 2.0 * weights.get('WEIGHT_VOL_POC', 1.0)
             weights['WEIGHT_HARMONIC'] = 0.5 * weights.get('WEIGHT_HARMONIC', 1.0)
        
        # 2. Sideways -> Mean Reversion
        elif regime == "SIDEWAYS":
            weights['WEIGHT_EMA'] = 0.5 * weights.get('WEIGHT_EMA', 1.0)
            weights['WEIGHT_RSI_LEVEL'] = 2.0 * weights.get('WEIGHT_RSI_LEVEL', 1.0)
            weights['WEIGHT_HARMONIC'] = 2.0 * weights.get('WEIGHT_HARMONIC', 1.0)
            
        # 3. Trending (Bull/Bear) -> Momentum
        elif regime in ["BULLISH", "BEARISH"]:
            weights['WEIGHT_EMA'] = 2.0 * weights.get('WEIGHT_EMA', 1.0)
            weights['WEIGHT_RSI_LEVEL'] = 0.5 * weights.get('WEIGHT_RSI_LEVEL', 1.0)
             
        return weights

    async def analyze_asset(self, category: str, symbol: str, global_sent_val: float, timeframe: str = "15m", market_open: bool = True):
        """
        AI Assessment of a single asset using Custom Weighted Logic & Regime Adaptation.
        """
        logger.info(f"Analyzing {category}: {symbol}...")
        
        # 1. Resolve Asset Class & Fetch Data
        from app.engine.macro.universal_adapter import universal_adapter
        info = universal_adapter.resolve_listing(symbol)
        asset_class = info['class'] # CRYPTO, FOREX, EQUITY
        
        # Fetch Price
        current_price = await universal_adapter.get_price(symbol)
        
        # Verify Price Filter for Non-Crypto assets (Forex/Stocks)
        # We check here because we didn't have bulk data earlier
        from app.core.settings_manager import settings as config_manager
        min_p = float(config_manager.get("strategy", "min_price") or 0.0)
        max_p = float(config_manager.get("strategy", "max_price") or 100000.0)
        if max_p == 0: max_p = 1000000.0

        if current_price > 0:
             if current_price < min_p or current_price > max_p:
                 logger.info(f"🚫 SKIPPED {symbol}: Price ${current_price} out of range (${min_p}-${max_p})")
                 return

        # Get OHLCV data via Multi-Source Provider (3-4 sources per asset class with auto-failover)
        import pandas as pd
        from app.engine.all_markets.multi_ohlcv_provider import multi_ohlcv_provider
        df_ltf = await multi_ohlcv_provider.get_ohlcv(symbol, asset_class, timeframe, 100)

        
        # REAL DATA ENFORCEMENT
        # If real data fetch failed, we DO NOT generate mock data. 
        # We skip analysis to ensure authenticity.
        if df_ltf.empty: 
            logger.warning(f"SKIPPING {symbol}: No Real Market Data Available.")
            return 

        if df_ltf.empty: 
            logger.warning(f"No Data for {symbol} ({asset_class})")
            return

        # 2. Detect Regime (AI Classifier)
        if self.regime_classifier:
            regime = self.regime_classifier.predict(df_ltf)
        else:
            regime = "SIDEWAYS"  # Fallback when sklearn unavailable
        custom_weights = self.get_dynamic_weights(regime)
        
        # 3. Technical Score
        tech_score_weighted = self.ta_engine.analyze_weighted(df_ltf, custom_weights)
        tech_score = 50 + (tech_score_weighted * 10)
        
        # --- ASSET SPECIFIC INTELLIGENCE ---
        flow_score = 0
        whale_score = 0
        
        # 3. Sentiment Analysis (AI News + Twitter + Fear & Greed)
        try:
            sent_data = await self.sent_engine.analyze(symbol)
            sent_score = sent_data.value  # 0-100 (using .value not .score_value)
            
            # Add Fear & Greed/Sentiment Context to Reason
            # We will use this later in the final reason construction
            logger.info(f"Sentiment for {symbol}: {sent_score} ({sent_data.classification})")
        except Exception as e:
            logger.error(f"Sentiment Analysis Failed: {e}")
            sent_score = global_sent_val

        # 4. Fundamental Analysis (Tokenomics + OnChain + Macro)
        try:
            fund_data = await self.fund_engine.get_market_data(symbol)
            # Calculate Score (0-1) -> Map to 0-100
            fund_raw = self.fund_engine.calculate_fundamental_score(fund_data)
            fund_score = fund_raw * 100
        except Exception as e:
            logger.error(f"Fundamental Analysis Failed: {e}")
            fund_score = 50.0

        if asset_class == "CRYPTO":
            # Order Flow
            from app.engine.orderflow.order_book_analyzer import order_flow
            flow_data = await order_flow.get_flow_signal(symbol)
            flow_score = flow_data['score']
            
            # On-Chain (Legacy hook, but now handled in fundamental engine too)
            # We check specific whale alerts for immediate dumping
            from app.engine.onchain.whale_watcher import whale_watcher
            whale_data = await whale_watcher.check_onchain_activity(symbol)
            if whale_data['signal'] == 'SELL': whale_score = -20
            
        elif asset_class == "FOREX" or asset_class == "METALS":
            # Event Sniper (News)
            from app.engine.macro.event_sniper import event_sniper
            # Check if any recent signal exists in sniper memory (simulated)
            pass
            
        elif asset_class == "EQUITY":
            # Pairs Trading check
            from app.engine.macro.pairs_trader import pairs_trader
            # Logic to check pair correlation would go here
            pass
            
        # Combine Scores
        # Normalize into Votes (-1.0 to 1.0) for Swarm
        tech_vote = (tech_score - 50) / 50.0 # 0..100 -> -1..1
        sent_vote = (sent_score - 50) / 50.0
        fund_vote = (fund_score - 50) / 50.0
        
        # Fractal Vote
        from app.engine.math.fractal_geometry import fractal_math
        fractal_res = fractal_math.analyze_fractal_dimension(df_ltf['close'])
        fractal_vote = 0.0
        if fractal_res['state'] == "TRENDING": fractal_vote = 0.8
        elif fractal_res['state'] == "MEAN_REVERSION": fractal_vote = -0.0 
        fractal_vote = tech_vote * fractal_res['fractal_confidence']
        
        # Research Agent Vote
        from app.engine.research.auto_analyst import auto_analyst
        research = await auto_analyst.conduct_research(symbol, asset_class)
        research_vote = (research['score'] - 50) / 50.0
        
        # Alternative Data Vote (Satellite/Weather)
        alt_vote = 0.0
        if asset_class == "EQUITY":
            # Retail Stocks -> Check Parking Lots
            if symbol in ["WMT", "TGT", "COST", "MCD"]:
                from app.engine.alt_data.satellite_service import satellite_service
                sat_data = await satellite_service.analyze_retail_traffic(symbol)
                if sat_data['signal'] == "BUY": alt_vote = 0.8
                elif sat_data['signal'] == "SELL": alt_vote = -0.8
                logger.info(f"🛰️ Satellite Signal for {symbol}: {sat_data['signal']}")
                
        elif asset_class == "FOREX" or asset_class == "METALS":
            # Commodities/Energy Proxies -> Check Weather
            # Checking generic impact for now
            from app.engine.alt_data.weather_service import weather_service
            # Assume Energy impact for USD (inflation) or specific commodity tickers if added
            # For demo, we check generic Commodity impact
            weather_data = await weather_service.analyze_commodity_impact("NATURAL_GAS")
            if weather_data['signal'] != "NEUTRAL":
                # Weak correlation to generic Forex, but strong alpha if we traded Commodities directly
                # Applying small weight for demonstration
                if weather_data['signal'] == "BUY": alt_vote = 0.4
                elif weather_data['signal'] == "SELL": alt_vote = -0.4
                logger.info(f"🌪️ Weather Impact: {weather_data['weather_condition']}")
        
        # Swarm Consensus
        from app.engine.ai.swarm_consensus import swarm
        consensus = swarm.get_consensus(tech_vote, research_vote, sent_vote, fractal_vote, alt_vote)
        
        # Cosmic Filter (Astrology)
        from app.engine.astrology_engine import astrology_engine
        cosmic = await astrology_engine.analyze_cosmic_impact()
        if cosmic['signal'] == "SELL_RISK" and consensus['score'] > 0:
            consensus['score'] *= 0.8 # Reduce Bullishness on Full Moon
            logger.info(f"🌕 Moon Phase Alert: {cosmic['moon_phase']}. Reduced Confidence.")
            
        final_score = 50 + (consensus['score'] * 50) 
        
        # --- AI CONFIDENCE VERIFICATION ---
        # 1. Prepare Signal Object for Scorer
        # Rough estimation of 'Signal Type' based on score
        signal_type = "NEUTRAL"
        if final_score > 60: signal_type = "BUY"
        elif final_score < 40: signal_type = "SELL"
        
        signal_obj_for_scorer = {
            "signal": signal_type,
            "confluence_score": final_score
        }
        
        # 2. Calculate Confidence
        if self.confidence_scorer:
            ai_confidence = self.confidence_scorer.calculate_score(signal_obj_for_scorer, regime, sent_score)
        else:
            ai_confidence = 0.5  # Neutral fallback
        
        # 3. Adjust Final Score based on Confidence
        # If AI is confident (>0.7), boost score. If not, dampen it.
        if ai_confidence > 0.8:
            final_score *= 1.1 # 10% Boost
        elif ai_confidence < 0.5:
            final_score *= 0.8 # 20% Penalty
            
        final_score = min(100, max(0, final_score)) # Clamp
        
        logger.info(f"[{asset_class}] {symbol} Regime: {regime} | Conf: {ai_confidence:.2f} | Final: {final_score:.0f}") 
        
        logger.info(f"[{asset_class}] {symbol} Swarm: {consensus['status']} ({final_score:.1f}). "
                    f"Votes: Tech {tech_vote:.2f}, Fund {research_vote:.2f}, Fractal {fractal_vote:.2f}, Alt {alt_vote:.2f}")

        # --- GENESIS STRATEGY OVERRIDE ---
        # Execute any Self-Coded Strategies
        from app.engine.genesis_self_coding import genesis
        if genesis.active_strategies:
            print(f"[GENESIS] Running {len(genesis.active_strategies)} generated strategies on {symbol}...")
            for strat_name, strategy in genesis.active_strategies.items():
                try:
                    # Run Analysis
                    signal = strategy.analyze(df_ltf)
                    
                    if signal and signal.get("signal") in ["BUY", "SELL"]:
                        logger.info(f"🧬 GENESIS SIGNAL ({strat_name}): {signal['signal']} on {symbol}")
                        
                        # Execute immediately if confidence high
                        if signal.get("confidence", 0) > 80:
                             await self.execute_trade(
                                 symbol, 
                                 signal['signal'], 
                                 current_price, 
                                 f"Genesis Strategy: {strat_name} ({signal['reason']})", 
                                 risk_mult=1.0
                             )
                             return # Skip standard logic if Genesis triggers? Or allow both?
                             # Let's allow both but avoid double entry.
                except Exception as e:
                    logger.error(f"Genesis Strategy {strat_name} error: {e}")

        # 6. Execution Logic (Adaptive Strategy Selector)
        from app.core.settings_manager import settings as config_manager
        base_threshold = config_manager.get("strategy", "confluence_threshold") or 75
        
        # Predator Mode Adjustment
        from app.engine.institutional.wealth_manager import wealth_manager
        predator_metrics = wealth_manager.get_aggression_metrics()
        
        threshold = base_threshold + predator_metrics['threshold_mod']
        
        # Regime-based threshold adjustment (regime is a string like "BULLISH", "BEARISH", etc.)
        if regime == "SIDEWAYS":
             threshold += 10  # Raise threshold in low-volatility/sideways markets
             
        # --- NEW STRATEGY ORCHESTRATION ---
        from app.engine.strategies.strategy_orchestrator import strategy_orchestrator
        
        # Run TA Engine Full Analysis first to get Data
        # (Assuming self.ta_engine.run_full_analysis returns the needed dict)
        try:
             ta_full_data = self.ta_engine.run_full_analysis(df_ltf)
        except Exception as e:
             logger.error(f"TA Engine run_full_analysis FAILED for {symbol}: {e}", exc_info=True)
             ta_full_data = {}
             
        # Run Strategy Engine
        strat_result = strategy_orchestrator.execute_all(df_ltf, ta_full_data, regime)
        
        # Decision Logic
        action = "WAIT"
        status = "WATCHLIST"
        reason = strat_result['reason']
        strategy_name = strat_result['strategy_used']
        
        # Blend Swarm Consensus (multi-factor AI ensemble) with Strategy Orchestrator
        # final_score already holds the swarm consensus score (50 + consensus * 50, adjusted by AI confidence)
        swarm_score = final_score  # Preserve the swarm score computed above
        strat_score = strat_result['confidence']  # Strategy-specific score (0-100)
        
        # If strategy produced an actionable signal (BUY/SELL), weight it more heavily
        if strat_result['signal'] in ['BUY', 'SELL'] and strat_score > 50:
            # Strategy has conviction — blend 40% swarm + 60% strategy
            final_score = (swarm_score * 0.4) + (strat_score * 0.6)
        else:
            # Strategy is WAIT — use swarm as primary, strategy as modifier
            final_score = (swarm_score * 0.7) + (strat_score * 0.3)
        
        final_score = min(100, max(0, final_score))  # Clamp
        logger.info(f"[SCORE] {symbol}: Swarm={swarm_score:.0f} Strategy={strat_score} -> Blended={final_score:.0f}")
        
        # If Strategy output is strong enough... (only trade when market is open)
        if strat_result['signal'] in ['BUY', 'SELL'] and final_score >= threshold and market_open:
            status = "OPPORTUNITY"
            action = strat_result['signal']
            
            reason = (f"Strategy: {strategy_name} | Score: {final_score:.0f} | {reason}")
            
            # Log Alpha Signal
            add_audit_event("signal", f"Alpha Signal: {symbol} {action.upper()} via {strategy_name}")
            
            # Execute
            await self.execute_trade(symbol, action, current_price, reason, predator_metrics['risk_mult'])

        else:
             reason = f"Monitoring ({strategy_name}). Score {final_score} < {threshold}."

        # Store Signal for API (Heatmap)
        signal_obj = {
            "symbol": symbol,
            "asset_class": asset_class,
            "price": current_price,
            "change24h": 0.0, 
            "score": int(final_score),
            "action": action if market_open else "CLOSED",
            "status": status if market_open else "MARKET_CLOSED",
            "recommendation": reason,
            "volatility": regime, # mapped string
            "ai_confidence": round(ai_confidence * 100, 1), # 0-100%
            "analysis": ta_full_data, # Contains visual coordinates
            "market_open": market_open
        }
        self._pending_signals.append(signal_obj)
            
        # Calculate 24h change via Multi-Source Provider
        change_24h = await multi_ohlcv_provider.get_24h_change(symbol, asset_class)

        # Fallback: Calculate from OHLCV data if all providers returned 0
        if change_24h == 0.0 and not df_ltf.empty and len(df_ltf) > 1:
            first_close = df_ltf['close'].iloc[0]
            last_close = df_ltf['close'].iloc[-1]
            if first_close > 0:
                change_24h = ((last_close - first_close) / first_close) * 100

        # Broadcast Opportunity to Frontend (ALWAYS broadcast for visibility)
        import uuid
        if not hasattr(self, 'server_id'): self.server_id = str(uuid.uuid4())[:8]
        
        print(f"[SCANNER] Broadcasting {symbol}: price={current_price}, 24h={change_24h}")
        scan_msg = {
             "type": "SCAN_RESULT",
             "server_id": self.server_id, # TRACK ZOMBIE SERVERS
             "symbol": symbol,
             "score": int(final_score),
             "price": float(current_price),  # FORCE FLOAT
             "price_str": str(current_price), # DEBUG string version
             "change_24h": round(change_24h, 2),  # Real 24h change
             "regime": regime,
             "ai_confidence": round(ai_confidence * 100, 1),
             "mode": predator_metrics['mode'],
             "asset_class": asset_class,  # NEW: Frontend can use this for icons
             "action": action if market_open else "CLOSED",
             "timeframe": timeframe,
             "timestamp": "Live",
             "status": status if market_open else "MARKET_CLOSED",
             "market_open": market_open
        }
        json_payload = json.dumps(scan_msg)
        print(f"[SCANNER] JSON PAYLOAD: {json_payload}")
        logger.info(f"Broadcast: {symbol} Score={int(final_score)} Status={status}")
        await manager.broadcast(json_payload)
        
        # Cache signal for API access
        from app.api.scanner import cache_signal
        cache_signal(scan_msg)

    async def execute_trade(self, symbol: str, side: str, price: float, reason: str, risk_mult: float = 1.0):
        """
        Executes the trade with Institutional logic (Compliance + Macro Risk + Smart Routing + Stealth).
        """
        # 0. Stealth Mode Preparation (Avoid Broker Detect)
        from app.engine.execution.stealth_executor import stealth_executor
        stealth = await stealth_executor.prepare_execution(symbol)
        
        if not stealth['allowed']:
            logger.warning("Stealth Executor: Trade Skipped due to Broker Latency/Manipulation risk.")
            return # Abort
            
        # 1. Macro Risk Check (Quant Layer)
        from app.engine.quant.macro_correlation import macro_engine
        risk_scalar = await macro_engine.get_macro_risk_scalar()
        
        # PREDATOR MODE: Apply Goal Seeking Multiplier
        base_size = self.min_position_size
        final_size = base_size * risk_scalar * risk_mult
        
        # 2. Compliance Check (Aladdin Layer)
        from app.engine.institutional.compliance_guard import compliance_guard
        mock_portfolio = {'total_value': 10000, 'daily_pnl_pct': 0.0, 'holdings': {}}
        
        trade_signal = {'symbol': symbol, 'size_usd': final_size}
        compliance = await compliance_guard.check_trade(trade_signal, mock_portfolio)
        
        if not compliance['allowed']:
            logger.warning(f"Compliance Blocked Trade {symbol}: {compliance['reason']}")
            return 
        
        # 3. Execution (Standard vs Institutional)
        logger.info(f"🚀 EXECUTION -> {side} {symbol} @ {price}")
        logger.info(f"Reason: {reason}")
        logger.info(f"Institutional Params: Size=${final_size:.2f} (Macro {risk_scalar}x)")

        from app.engine.macro.universal_adapter import universal_adapter
        info = universal_adapter.resolve_listing(symbol)
        asset_class = info.get('class', 'CRYPTO')

        # Unified Execution Logic
        execution_quantity = 0.0
        exchange_target = "binance"
        
        if asset_class == 'CRYPTO':
             execution_quantity = final_size / price if price > 0 else 0
             exchange_target = "binance"
        else:
             # For Forex/Stocks, we pass USD Value as quantity (Execution Service handles it)
             execution_quantity = final_size
             exchange_target = "mt5" # Default to MT5/Universal routing
             
        if execution_quantity > 0 and self.trade_executor:
             await self.trade_executor.execute_trade(
                 symbol=symbol,
                 side=side,
                 quantity=execution_quantity,
                 entry_price=price,
                 stop_loss=price * (1 - self.stop_loss_pct) if side == "BUY" else price * (1 + self.stop_loss_pct),
                 take_profit=price * (1 + self.take_profit_pct) if side == "BUY" else price * (1 - self.take_profit_pct),
                 confluence_score=int(75), # Default
                 reasoning=reason,
                 exchange_name=exchange_target,
                 asset_class=asset_class.lower()
             )

# Singleton — one instance used everywhere
_scanner_instance = None

def get_scanner_service():
    global _scanner_instance
    if _scanner_instance is None:
        _scanner_instance = ScannerService()
    return _scanner_instance

# Module-level alias for backward compat (same instance)
scanner_service = get_scanner_service()
