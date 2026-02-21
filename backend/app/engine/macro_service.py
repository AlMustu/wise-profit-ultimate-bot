import pandas_datareader.data as web
from datetime import datetime
import pandas as pd
import logging
from typing import Dict, Any

logger = logging.getLogger("MacroService")

class MacroService:
    """
    Fetches Macroeconomic data (Rates, CPI, Unemployment) 
    from FRED (Federal Reserve Economic Data).
    """
    
    def __init__(self):
        self.indicators = {
            "FEDFUNDS": "Interest Rate",
            "CPIAUCSL": "CPI (Inflation)",
            "UNRATE": "Unemployment Rate",
            "DGS10": "10Y Treasury Yield"
        }
        self._cache = {}
        self._cache_time = None
        self._cache_ttl = 3600  # 1 hour cache
    
    def get_macro_data(self) -> Dict[str, Any]:
        """
        Fetch latest macro indicators.
        Returns a dictionary of {Indicator Name: {current, prev, trend}}
        """
        # Return cached data if fresh (macro data changes daily at most)
        import time
        now = time.time()
        if self._cache and self._cache_time and (now - self._cache_time) < self._cache_ttl:
            return self._cache
        start = datetime.now() - pd.DateOffset(months=3)
        end = datetime.now()
        
        result = {}
        
        try:
            # Fetch all at once if possible, or loop
            # FRED supports multiple symbols
            df = web.DataReader(list(self.indicators.keys()), 'fred', start, end)
            
            for code, name in self.indicators.items():
                if code in df.columns:
                    series = df[code].dropna()
                    if len(series) >= 2:
                        current = float(series.iloc[-1])
                        prev = float(series.iloc[-2])
                        trend = "Rising" if current > prev else "Falling" if current < prev else "Stable"
                        
                        # Institutional scoring impact
                        # Rising rates/yields = Bearish for Risk Assets
                        # Rising CPI = Bearish
                        sentiment = "Neutral"
                        if code in ["FEDFUNDS", "DGS10", "CPIAUCSL"]:
                            sentiment = "Bearish" if trend == "Rising" else "Bullish"
                        elif code == "UNRATE":
                            sentiment = "Bullish" if trend == "Rising" else "Bearish" # Bad news is good news (fed pivot) logic? Or standard?
                            # Let's stick to standard: Rising Unemployment = Recession risk = Bearish for stocks technically, but maybe bullish for liquidity.
                            # Standard interpretation: Rising Unemp = Bearish Economic Health
                            sentiment = "Bearish" if trend == "Rising" else "Bullish"

                        result[name] = {
                            "value": current,
                            "prev": prev,
                            "trend": trend,
                            "sentiment": sentiment
                        }
        except Exception as e:
            logger.error(f"FRED Data Fetch Error: {e}")
            return self._cache or {}
        
        if result:
            self._cache = result
            self._cache_time = time.time()
            
        return result

macro_service = MacroService()
