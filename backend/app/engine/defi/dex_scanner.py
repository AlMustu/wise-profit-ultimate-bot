import logging
import asyncio
from typing import Dict, List, Optional

logger = logging.getLogger("DeFi_Aggregator")

class DexRegistry:
    """
    Registry of supported Decentralized Exchanges across chains.
    """
    DEX_LIST = [
        # Ethereum / EVM
        {"name": "Uniswap", "chain": "ETH", "type": "AMM"},
        {"name": "SushiSwap", "chain": "MULTI", "type": "AMM"},
        {"name": "Curve Finance", "chain": "MULTI", "type": "STABLE_SWAP"},
        {"name": "Balancer", "chain": "ETH", "type": "WEIGHTED_POOL"},
        {"name": "1inch", "chain": "MULTI", "type": "AGGREGATOR"},
        {"name": "Kyber Network", "chain": "MULTI", "type": "AGGREGATOR"},
        {"name": "0x", "chain": "MULTI", "type": "AGGREGATOR"},
        {"name": "Dodo", "chain": "MULTI", "type": "PMM"},
        {"name": "Slingshot", "chain": "MULTI", "type": "AGGREGATOR"},
        {"name": "SynFutures", "chain": "BLAST/BASE", "type": "PERPS"},
        
        # BSC
        {"name": "PancakeSwap", "chain": "BSC", "type": "AMM"},
        
        # Solana
        {"name": "Jupiter", "chain": "SOL", "type": "AGGREGATOR"},
        {"name": "Raydium", "chain": "SOL", "type": "AMM"},
        {"name": "Orca", "chain": "SOL", "type": "AMM"},
        
        # L2 / AppChain
        {"name": "dYdX", "chain": "L2", "type": "PERPS_OB"},
    ]

    @staticmethod
    def get_dexs_by_chain(chain: str) -> List[Dict]:
        return [d for d in DexRegistry.DEX_LIST if d['chain'] == chain or d['chain'] == 'MULTI']

class DexScanner:
    """
    Universal DEX Scanner.
    Capable of querying prices across EVM (ETH, BSC) and SVM (Solana).
    """
    
    def __init__(self):
        self.registry = DexRegistry()
        # In prod: Initialize Web3 nodes and Solana RPC clients here
        
    async def get_price(self, dex_name: str, symbol: str) -> float:
        """
        Routes the price query to the correct chain logic.
        """
        dex_info = next((d for d in self.registry.DEX_LIST if d['name'] == dex_name), None)
        if not dex_info:
            logger.warning(f"DEX {dex_name} not found in registry.")
            return 0.0
            
        chain = dex_info['chain']
        
        if chain == 'SOL':
            return await self._fetch_solana_price(dex_name, symbol)
        elif chain == 'BSC':
            return await self._fetch_evm_price(dex_name, symbol, chain_id=56)
        elif chain == 'ETH' or chain == 'MULTI':
            return await self._fetch_evm_price(dex_name, symbol, chain_id=1)
        elif chain == 'L2':
            return await self._fetch_l2_price(dex_name, symbol)
            
        return 0.0

    async def _fetch_evm_price(self, dex: str, symbol: str, chain_id: int) -> float:
        """
        Simulates interaction with Uniswap/Pancake/Curve Router Contracts.
        """
        # Mock logic: random slight variations to simulate arb opportunities
        import random
        base_price = 98000.0 # BTC
        variation = random.uniform(-0.02, 0.02) # +/- 2%
        
        # Curve usually has lower slip/variation for stables, but generic here
        return base_price * (1 + variation)

    async def _fetch_solana_price(self, dex: str, symbol: str) -> float:
        """
        Simulates interaction with Jupiter/Raydium SDK.
        """
        import random
        base_price = 98000.0
        # Solana often has different price due to bridging/isolation
        variation = random.uniform(-0.03, 0.03) 
        return base_price * (1 + variation)
        
    async def _fetch_l2_price(self, dex: str, symbol: str) -> float:
        # dYdX logic (API based usually)
        return 98000.0

    async def scan_all_dexs(self, symbol: str, cex_price: float) -> List[Dict]:
        """
        Scans ALL 15+ DEXs and compares with CEX price.
        Returns list of Arbitrage Opportunities.
        """
        opportunities = []
        
        # Parallel scanning
        tasks = []
        for dex in self.registry.DEX_LIST:
            tasks.append(self.get_price(dex['name'], symbol))
            
        prices = await asyncio.gather(*tasks)
        
        for dex, price in zip(self.registry.DEX_LIST, prices):
            if price == 0: continue
            
            spread = (price - cex_price) / cex_price
            
            # Arb Logic
            action = "NONE"
            if spread > 0.015: # DEX price is 1.5% higher -> Buy CEX, Sell DEX
                action = f"BUY_CEX_SELL_{dex['name']} ({dex['chain']})"
            elif spread < -0.015: # DEX price is 1.5% lower -> Buy DEX, Sell CEX
                action = f"BUY_{dex['name']}_SELL_CEX"
                
            if action != "NONE":
                opportunities.append({
                    "dex": dex['name'],
                    "chain": dex['chain'],
                    "dex_price": price,
                    "spread_pct": spread * 100,
                    "action": action
                })
        
        # Sort by best spread
        opportunities.sort(key=lambda x: abs(x['spread_pct']), reverse=True)
        return opportunities

dex_scanner = DexScanner()
