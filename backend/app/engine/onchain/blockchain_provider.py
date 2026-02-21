"""
Real On-Chain Data Providers
Fetches data from public blockchain APIs (no API keys required).

Providers:
  1. Mempool.space  — BTC mempool large-tx scanning  (free, no key)
  2. Blockchair      — Multi-chain network statistics  (free tier, no key)
  3. Blockchain.info — BTC unconfirmed-tx flow analysis (free, no key)
"""

import httpx
import logging
from typing import Dict
from datetime import datetime, timezone

logger = logging.getLogger("BlockchainProvider")

# ---------------------------------------------------------------------------
# 1. Mempool.space — BTC mempool & large-transaction scanning
# ---------------------------------------------------------------------------

class MempoolSpaceProvider:
    """BTC on-chain data via mempool.space (free, no API key)."""
    BASE = "https://mempool.space/api"

    async def get_recent_large_txs(self, min_btc: float = 10.0) -> Dict:
        """Scan the BTC mempool for large unconfirmed transactions."""
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.get(f"{self.BASE}/mempool/recent")
                if resp.status_code != 200:
                    return {"error": f"HTTP {resp.status_code}"}

                txs = resp.json()
                sats_threshold = int(min_btc * 1e8)
                large = [t for t in txs if t.get("value", 0) >= sats_threshold]
                whale_vol = sum(t.get("value", 0) for t in large) / 1e8

                return {
                    "source": "mempool.space",
                    "large_tx_count": len(large),
                    "total_whale_volume_btc": round(whale_vol, 4),
                    "mempool_total_txs": len(txs),
                    "whale_ratio": round(len(large) / max(len(txs), 1), 4),
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
        except Exception as e:
            logger.warning(f"mempool.space failed: {e}")
            return {"error": str(e)}

    async def get_mempool_stats(self) -> Dict:
        """Get overall BTC mempool statistics."""
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.get(f"{self.BASE}/mempool")
                if resp.status_code == 200:
                    d = resp.json()
                    return {
                        "source": "mempool.space",
                        "tx_count": d.get("count", 0),
                        "total_fee_btc": d.get("total_fee", 0) / 1e8,
                        "vsize": d.get("vsize", 0),
                    }
                return {"error": f"HTTP {resp.status_code}"}
        except Exception as e:
            return {"error": str(e)}


# ---------------------------------------------------------------------------
# 2. Blockchair — Multi-chain blockchain statistics
# ---------------------------------------------------------------------------

class BlockchairProvider:
    """Multi-chain stats from Blockchair (free tier, no API key)."""
    BASE = "https://api.blockchair.com"
    CHAIN_MAP = {
        "BTC": "bitcoin", "ETH": "ethereum", "LTC": "litecoin",
        "DOGE": "dogecoin", "BCH": "bitcoin-cash",
    }

    async def get_chain_stats(self, symbol: str) -> Dict:
        """Get blockchain network-level statistics."""
        chain = self.CHAIN_MAP.get(symbol.upper())
        if not chain:
            return {"error": f"Chain not supported: {symbol}"}

        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(f"{self.BASE}/{chain}/stats")
                if resp.status_code != 200:
                    return {"error": f"HTTP {resp.status_code}"}

                d = resp.json().get("data", {})
                return {
                    "source": "blockchair",
                    "chain": chain,
                    "transactions_24h": d.get("transactions_24h", 0),
                    "volume_24h_usd": d.get("volume_24h_usd", 0),
                    "avg_transaction_usd": d.get("average_transaction_amount_usd", 0),
                    "mempool_transactions": d.get("mempool_transactions", 0),
                    "mempool_size": d.get("mempool_size", 0),
                    "blocks_24h": d.get("blocks_24h", 0),
                    "hashrate": d.get("hashrate_24h"),
                    "difficulty": d.get("difficulty"),
                    "market_price_usd": d.get("market_price_usd", 0),
                    "market_dominance": d.get("market_dominance_percentage", 0),
                    "suggested_fee_sat": d.get("suggested_transaction_fee_per_byte_sat", 0),
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
        except Exception as e:
            logger.warning(f"Blockchair failed for {symbol}: {e}")
            return {"error": str(e)}


# ---------------------------------------------------------------------------
# 3. Blockchain.info — BTC unconfirmed-transaction flow analysis
# ---------------------------------------------------------------------------

class BlockchainInfoProvider:
    """BTC large-tx / exchange-flow analysis via blockchain.info (free)."""

    async def get_unconfirmed_txs(self) -> Dict:
        """Scan BTC unconfirmed txs for whale activity & exchange-flow direction."""
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    "https://blockchain.info/unconfirmed-transactions?format=json",
                    headers={"Accept": "application/json"},
                )
                if resp.status_code != 200:
                    return {"error": f"HTTP {resp.status_code}"}

                txs = resp.json().get("txs", [])

                whale_txs = []
                for tx in txs[:200]:
                    total_btc = sum(o.get("value", 0) for o in tx.get("out", [])) / 1e8
                    if total_btc >= 10:
                        whale_txs.append({
                            "hash": tx.get("hash", "")[:16],
                            "btc": round(total_btc, 4),
                            "outputs": len(tx.get("out", [])),
                        })

                total_whale_btc = sum(w["btc"] for w in whale_txs)

                # Heuristic: few outputs → likely exchange deposit (bearish)
                #            many outputs → distribution / cold-wallet (bullish)
                exchange_hint = sum(1 for w in whale_txs if w["outputs"] <= 2)
                cold_hint = sum(1 for w in whale_txs if w["outputs"] > 5)

                net_flow = "NEUTRAL"
                if exchange_hint > cold_hint * 1.5:
                    net_flow = "EXCHANGE_INFLOW"   # bearish
                elif cold_hint > exchange_hint * 1.5:
                    net_flow = "EXCHANGE_OUTFLOW"   # bullish

                return {
                    "source": "blockchain.info",
                    "whale_tx_count": len(whale_txs),
                    "total_whale_btc": round(total_whale_btc, 4),
                    "exchange_inflow_hint": exchange_hint,
                    "exchange_outflow_hint": cold_hint,
                    "net_flow_direction": net_flow,
                    "sample_size": min(len(txs), 200),
                    "top_whales": whale_txs[:5],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                }
        except Exception as e:
            logger.warning(f"blockchain.info failed: {e}")
            return {"error": str(e)}


# ---------------------------------------------------------------------------
# Singleton instances
# ---------------------------------------------------------------------------
mempool_provider = MempoolSpaceProvider()
blockchair_provider = BlockchairProvider()
blockchain_info_provider = BlockchainInfoProvider()
