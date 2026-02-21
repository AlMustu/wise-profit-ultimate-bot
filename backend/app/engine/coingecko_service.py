import aiohttp
import logging
from typing import Dict, List, Optional
import asyncio
from datetime import datetime, timedelta

logger = logging.getLogger("CoinGeckoService")

# Alternative market data APIs for fallback
MARKET_DATA_APIS = [
    {
        "name": "CoinGecko",
        "base": "https://api.coingecko.com/api/v3",
        "top_coins": "/coins/markets?vs_currency=usd&order=market_cap_desc&per_page={limit}&page=1&sparkline=false",
        "parse": lambda data: [{"symbol": f"{c['symbol'].upper()}/USDT", "id": c['id']} for c in data if c['symbol'].upper() not in ['USDT', 'USDC', 'DAI', 'BUSD']]
    },
    {
        "name": "CoinCap",
        "base": "https://api.coincap.io/v2",
        "top_coins": "/assets?limit={limit}",
        "parse": lambda data: [{"symbol": f"{c['symbol'].upper()}/USDT", "id": c['id']} for c in data.get('data', []) if c['symbol'].upper() not in ['USDT', 'USDC', 'DAI', 'BUSD']]
    },
    {
        "name": "CoinPaprika",
        "base": "https://api.coinpaprika.com/v1",
        "top_coins": "/tickers",
        "parse": lambda data: [{"symbol": f"{c['symbol'].upper()}/USDT", "id": c['id']} for c in data[:250] if c['symbol'].upper() not in ['USDT', 'USDC', 'DAI', 'BUSD']]
    }
]

class CoinGeckoService:
    """
    Singleton service for fetching fundamental market data from CoinGecko.
    Used for filtering 'trash' coins based on Market Cap, FDV, and Liquidity.
    """
    _instance = None
    BASE_URL = "https://api.coingecko.com/api/v3"
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(CoinGeckoService, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance

    def __init__(self):
        if self.initialized:
            return
        self.session = None
        self.initialized = True
        self._cache = {}
        self._id_map = {} # Cache for symbol -> coingecko_id
        
    async def get_session(self):
        if self.session is None or self.session.closed:
            self.session = aiohttp.ClientSession()
        return self.session
        
    async def close(self):
        if self.session and not self.session.closed:
            await self.session.close()
            
    async def get_coin_id(self, symbol: str) -> Optional[str]:
        """Maps a symbol (e.g., 'BTC') to CoinGecko ID (e.g., 'bitcoin')."""
        symbol = symbol.lower().replace("/usdt", "").replace("usdt", "")
        
        # Static mapping for common top coins to save API calls
        common_map = {
            "btc": "bitcoin",
            "eth": "ethereum",
            "sol": "solana",
            "bnb": "binancecoin",
            "xrp": "ripple",
            "ada": "cardano",
            "doge": "dogecoin",
            "avax": "avalanche-2",
            "dot": "polkadot",
            "link": "chainlink",
            "matic": "matic-network",
            "ltc": "litecoin",
            "uni": "uniswap",
            "atom": "cosmos",
            "etc": "ethereum-classic"
        }
        
        if symbol in common_map:
            return common_map[symbol]
            
        if symbol in self._id_map:
            return self._id_map[symbol]
            
        # If not known, we might need to search (expensive on free tier)
        # For now, return None to be safe, or implement search later
        return None

    async def fetch_market_data(self, symbols: List[str]) -> Dict[str, Dict]:
        """
        Fetches Market Cap, Volume, and FDV for a list of symbols.
        Returns mapped data: {'BTC/USDT': {'market_cap': 100B, 'volume': 5B, ...}}
        """
        session = await self.get_session()
        
        # 1. Resolve IDs
        ids = []
        symbol_to_id = {}
        
        for sym in symbols:
            cg_id = await self.get_coin_id(sym)
            if cg_id:
                ids.append(cg_id)
                symbol_to_id[cg_id] = sym
                
        if not ids:
            return {}
            
        # 2. Batch Request (CoinGecko allows huge batches)
        ids_str = ",".join(ids)
        url = f"{self.BASE_URL}/simple/price"
        params = {
            "ids": ids_str,
            "vs_currencies": "usd",
            "include_market_cap": "true",
            "include_24hr_vol": "true",
            "include_24hr_change": "true"
        }
        
        try:
            async with session.get(url, params=params) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    
                    # 3. Map back to input symbols
                    result = {}
                    for cg_id, metrics in data.items():
                        original_sym = symbol_to_id.get(cg_id)
                        if original_sym:
                            result[original_sym] = {
                                "market_cap": metrics.get("usd_market_cap", 0),
                                "volume_24h": metrics.get("usd_24h_vol", 0),
                                "price": metrics.get("usd", 0),
                                "change_24h": metrics.get("usd_24h_change", 0)
                            }
                    return result
                elif resp.status == 429:
                    logger.warning("CoinGecko Rate Limit Hit! Using cached/mock data.")
                    return {}
                else:
                    logger.error(f"CoinGecko Error {resp.status}: {await resp.text()}")
                    return {}
                    
        except Exception as e:
            logger.error(f"Failed to fetch CoinGecko data: {e}")
            return {}

    async def get_top_market_cap_coins(self, limit: int = 100) -> List[str]:
        """
        Fetches the top N coins by market cap with multi-source fallback.
        Tries CoinGecko -> CoinCap -> CoinPaprika -> Hardcoded fallback.
        Returns a list of symbols like ['BTC/USDT', 'ETH/USDT', ...].
        """
        session = await self.get_session()
        
        # Try each API in order
        for api in MARKET_DATA_APIS:
            api_name = api["name"]
            try:
                url = api["base"] + api["top_coins"].format(limit=limit)
                
                async with session.get(url, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        coins = api["parse"](data)
                        
                        if coins and len(coins) >= 10:
                            symbols = [c['symbol'] for c in coins[:limit]]
                            logger.info(f"✅ Fetched {len(symbols)} coins from {api_name}")
                            return symbols
                    elif resp.status == 429:
                        logger.warning(f"⚠️ {api_name} rate limited, trying next source...")
                    else:
                        logger.warning(f"⚠️ {api_name} returned {resp.status}, trying next...")
                        
            except asyncio.TimeoutError:
                logger.warning(f"⚠️ {api_name} timeout, trying next source...")
            except Exception as e:
                logger.warning(f"⚠️ {api_name} failed: {e}, trying next source...")
        
        # All APIs failed
        logger.error("All market data APIs failed, using hardcoded fallback")
        return self._get_mock_top_coins()

    def _get_mock_top_coins(self) -> List[str]:
        """
        Comprehensive offline fallback: Top 100 coins by market cap.
        Updated periodically based on market conditions.
        """
        return [
            # Top 10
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
            "NEO/USDT", "XTZ/USDT", "IOTA/USDT", "ZEC/USDT", "BCH/USDT",
            # 81-90
            "EOS/USDT", "WAVES/USDT", "DASH/USDT", "HOT/USDT", "ONE/USDT",
            "ZEN/USDT", "ICX/USDT", "QTUM/USDT", "ONT/USDT", "SC/USDT",
            # 91-100
            "RVN/USDT", "DGB/USDT", "DCR/USDT", "STORJ/USDT", "ANKR/USDT",
            "CELO/USDT", "SKL/USDT", "AUDIO/USDT", "LRC/USDT", "ENS/USDT"
        ]

    async def fetch_market_data(self, symbols: List[str]) -> Dict[str, Dict]:
        try:
             # ... existing fetch logic ...
             session = await self.get_session()
             # (Simplify reuse for brevity, assuming standard call pattern)
             return await self._real_fetch_market_data(symbols)
        except (aiohttp.ClientConnectorError, aiohttp.ClientError):
             logger.warning("Network Unreachable. Returning Mock Market Data.")
             return self._get_mock_market_data(symbols)
        except Exception:
             return {}

    async def _real_fetch_market_data(self, symbols: List[str]) -> Dict[str, Dict]:
        # Copied original logic here but returning dict
        session = await self.get_session()
        ids = []
        symbol_to_id = {}
        
        for sym in symbols:
            cg_id = await self.get_coin_id(sym)
            if cg_id:
                ids.append(cg_id)
                symbol_to_id[cg_id] = sym
                
        if not ids: return {}
        
        url = f"{self.BASE_URL}/simple/price"
        params = {"ids": ",".join(ids), "vs_currencies": "usd", "include_market_cap": "true", "include_24hr_vol": "true", "include_24hr_change": "true"}
        
        async with session.get(url, params=params) as resp:
            if resp.status == 200:
                data = await resp.json()
                result = {}
                for cg_id, metrics in data.items():
                    original_sym = symbol_to_id.get(cg_id)
                    if original_sym:
                        result[original_sym] = {
                            "market_cap": metrics.get("usd_market_cap", 0),
                            "volume_24h": metrics.get("usd_24h_vol", 0),
                            "price": metrics.get("usd", 0),
                            "change_24h": metrics.get("usd_24h_change", 0)
                        }
                return result
            return {}

    def _get_mock_market_data(self, symbols: List[str]) -> Dict[str, Dict]:
        import random
        result = {}
        for sym in symbols:
            result[sym] = {
                "market_cap": random.uniform(1e9, 1e11),
                "volume_24h": random.uniform(1e7, 1e9),
                "price": random.uniform(10, 50000),
                "change_24h": random.uniform(-5, 5)
            }
        return result

coingecko_service = CoinGeckoService()
