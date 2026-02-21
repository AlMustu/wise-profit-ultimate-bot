import logging
import random
from typing import Dict

logger = logging.getLogger("WeatherService")

class WeatherService:
    """
    Analyzes Meteorological Data to predict Commodity Prices.
    Impacts: Natural Gas (NG), Heating Oil, Wheat/Corn.
    """
    
    async def analyze_commodity_impact(self, commodity: str) -> Dict:
        """
        Returns prediction based on Real-Time OpenMeteo Weather Data.
        """
        try:
            import requests
            # OpenMeteo Free API (No Key)
            # NYC (Henry Hub Proxy)
            lat, lon = 40.7128, -74.0060 
            
            url = f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&current_weather=true"
            resp = requests.get(url, timeout=2).json()
            temp_c = resp['current_weather']['temperature']
            
            # Simple Seasonality Logic (Winter Base = 5C)
            normal = 5.0
            deviation = temp_c - normal
            
            signal = "NEUTRAL"
            confidence = 0.0
            
            if commodity == "NATURAL_GAS":
                if deviation < -5: 
                    signal = "BUY" # Cold -> Demand
                    confidence = 0.8
                elif deviation > 5:
                    signal = "SELL" # Warm -> Oversupply
                    confidence = 0.6
                
            return {
                "commodity": commodity,
                "weather_condition": f"NYC Temp: {temp_c}C (Dev {deviation:.1f}C)",
                "signal": signal,
                "confidence": confidence
            }
        except:
             # Fallback
             return {"commodity": commodity, "weather_condition": "Data Unavail", "signal": "NEUTRAL", "confidence": 0}

weather_service = WeatherService()
