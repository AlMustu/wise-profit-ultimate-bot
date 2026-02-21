import logging
import asyncio
from typing import Dict
from datetime import datetime, timezone

logger = logging.getLogger("WhaleWatcher")


class WhaleWatcher:
    """
    Real On-Chain Whale Activity Monitor.

    Multi-source approach:
      1. Mempool.space API  — BTC mempool scanning for large txs  (free, no key)
      2. Blockchair API     — Multi-chain blockchain statistics    (free tier, no key)
      3. Blockchain.info    — BTC unconfirmed-tx flow analysis     (free, no key)
      4. Volume Z-score     — Statistical fallback for any chain
    """

    BTC_ALIASES = {"BTC", "BITCOIN"}
    BLOCKCHAIR_CHAINS = {"BTC", "ETH", "LTC", "DOGE", "BCH"}

    # ------------------------------------------------------------------
    @staticmethod
    def _extract_base(symbol: str) -> str:
        """BTC/USDT → BTC"""
        return symbol.upper().split("/")[0].strip()

    # ------------------------------------------------------------------
    async def check_onchain_activity(self, symbol: str) -> Dict:
        """
        Aggregate real on-chain intelligence from multiple free blockchain
        APIs.  Falls back to volume-based heuristic when no chain provider
        is available.
        """
        base = self._extract_base(symbol)
        result = {
            "symbol": base,
            "signal": "NEUTRAL",
            "net_flow": 0,
            "large_tx_count": 0,
            "details": "",
            "sources": [],
            "onchain_metrics": {},
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

        try:
            tasks = []

            # === Source 1 + 3: Mempool.space & Blockchain.info  (BTC only) ===
            if base in self.BTC_ALIASES:
                from app.engine.onchain.blockchain_provider import (
                    mempool_provider,
                    blockchain_info_provider,
                )
                tasks.append(("mempool_space", mempool_provider.get_recent_large_txs(min_btc=10)))
                tasks.append(("blockchain_info", blockchain_info_provider.get_unconfirmed_txs()))

            # === Source 2: Blockchair  (BTC / ETH / LTC / DOGE / BCH) ===
            if base in self.BLOCKCHAIR_CHAINS:
                from app.engine.onchain.blockchain_provider import blockchair_provider
                tasks.append(("blockchair", blockchair_provider.get_chain_stats(base)))

            # ---- Run all API calls concurrently ----
            if tasks:
                task_results = await asyncio.gather(
                    *[t[1] for t in tasks], return_exceptions=True
                )
                for (name, _), res in zip(tasks, task_results):
                    if isinstance(res, Exception):
                        logger.warning(f"{name} failed: {res}")
                        continue
                    if isinstance(res, dict) and "error" not in res:
                        result["sources"].append(name)
                        result["onchain_metrics"][name] = res

            # ---- Interpret mempool.space ----
            mp = result["onchain_metrics"].get("mempool_space", {})
            if mp:
                wc = mp.get("large_tx_count", 0)
                wr = mp.get("whale_ratio", 0)
                result["large_tx_count"] += wc
                if wr > 0.05:
                    result["signal"] = "HIGH_ACTIVITY"
                    result["details"] += (
                        f"Mempool: {wc} whale txs ({wr:.1%} of mempool). "
                    )

            # ---- Interpret blockchain.info flow ----
            bc = result["onchain_metrics"].get("blockchain_info", {})
            if bc:
                flow = bc.get("net_flow_direction", "NEUTRAL")
                whale_btc = bc.get("total_whale_btc", 0)
                result["large_tx_count"] += bc.get("whale_tx_count", 0)

                if flow == "EXCHANGE_INFLOW":
                    result["signal"] = "SELL"
                    result["net_flow"] = int(whale_btc * 100)
                    result["details"] += (
                        f"On-chain: {whale_btc:.1f} BTC flowing TO exchanges (bearish). "
                    )
                elif flow == "EXCHANGE_OUTFLOW":
                    result["signal"] = "BUY"
                    result["net_flow"] = -int(whale_btc * 100)
                    result["details"] += (
                        f"On-chain: {whale_btc:.1f} BTC flowing FROM exchanges (bullish). "
                    )
                else:
                    result["details"] += f"On-chain: {whale_btc:.1f} BTC moved, neutral flow. "

            # ---- Interpret Blockchair stats ----
            bs = result["onchain_metrics"].get("blockchair", {})
            if bs:
                avg_tx = bs.get("avg_transaction_usd", 0)
                vol24  = bs.get("volume_24h_usd", 0)
                mpool  = bs.get("mempool_transactions", 0)
                if avg_tx > 50_000:
                    if result["signal"] == "NEUTRAL":
                        result["signal"] = "HIGH_ACTIVITY"
                    result["details"] += (
                        f"Avg tx ${avg_tx:,.0f}, 24 h vol ${vol24:,.0f}. "
                    )
                result["onchain_metrics"]["network_summary"] = {
                    "avg_transaction_usd": avg_tx,
                    "volume_24h_usd": vol24,
                    "mempool_congestion": mpool,
                }

            # ---- Fallback / supplement with volume Z-score ----
            if not result["sources"]:
                return await self._volume_zscore_fallback(symbol, result)

            if result["signal"] == "NEUTRAL":
                vol_res = await self._volume_zscore_fallback(symbol, result)
                if vol_res["signal"] != "NEUTRAL":
                    result["signal"] = vol_res["signal"]
                    result["details"] += vol_res.get("volume_details", "")
                    result["sources"].append("volume_zscore")

            if not result["details"]:
                result["details"] = "On-chain activity within normal range."

            return result

        except Exception as e:
            logger.error(f"WhaleWatcher failed for {symbol}: {e}")
            return await self._volume_zscore_fallback(symbol, result)

    # ------------------------------------------------------------------
    async def _volume_zscore_fallback(self, symbol: str, result: Dict) -> Dict:
        """Original volume Z-score heuristic — works for every asset."""
        try:
            from app.engine.crypto_exchange import crypto_service
            import pandas as pd
            import numpy as np

            df = await crypto_service.get_ohlcv(symbol, timeframe="15m", limit=50)
            if df is None or df.empty:
                result["details"] = "Insufficient data for volume analysis."
                result["sources"].append("volume_zscore_nodata")
                return result

            recent_vol = df["volume"].iloc[-1]
            avg_vol    = df["volume"].mean()
            std_vol    = df["volume"].std()
            z_score    = (recent_vol - avg_vol) / std_vol if std_vol > 0 else 0

            if z_score > 3.0:
                price_chg = df["close"].iloc[-1] - df["open"].iloc[-1]
                if price_chg > 0:
                    result["signal"] = "BUY"
                    result["net_flow"] = -1000
                else:
                    result["signal"] = "SELL"
                    result["net_flow"] = 1000
                result["large_tx_count"] = int(z_score)
                result["volume_details"] = f"Volume spike {z_score:.1f}σ above mean. "
                result["details"] += result["volume_details"]
                logger.info(f"🐋 WHALE ALERT: {symbol} Vol Z-Score {z_score:.1f}!")
            else:
                result["volume_details"] = f"Volume normal (Z={z_score:.2f}). "
                result["details"] += result["volume_details"]

            result["sources"].append("volume_zscore")
            return result

        except Exception as e:
            logger.warning(f"Volume fallback failed: {e}")
            result["details"] = "All on-chain sources unavailable."
            return result


whale_watcher = WhaleWatcher()
