"""
Prediction History Storage & Accuracy Tracking

Persists every prediction to disk (JSON) and compares against actual
outcomes so we can calculate rolling accuracy per model.
"""

import json
import os
import logging
import uuid
from datetime import datetime, timezone, timedelta
from typing import Dict, List, Optional

logger = logging.getLogger("PredictionHistory")

HISTORY_DIR = os.path.join(os.path.dirname(__file__), '..', 'data')
HISTORY_FILE = os.path.join(HISTORY_DIR, 'prediction_history.json')
os.makedirs(HISTORY_DIR, exist_ok=True)


class PredictionHistoryManager:
    """Manages storage and accuracy tracking of all model predictions."""

    def __init__(self):
        self._load()

    # ------------------------------------------------------------------
    # Persistence
    # ------------------------------------------------------------------
    def _load(self):
        try:
            if os.path.exists(HISTORY_FILE):
                with open(HISTORY_FILE, 'r') as f:
                    self.data = json.load(f)
            else:
                self.data = {"predictions": []}
        except Exception as e:
            logger.error(f"Failed to load prediction history: {e}")
            self.data = {"predictions": []}

    def _save(self):
        try:
            with open(HISTORY_FILE, 'w') as f:
                json.dump(self.data, f, indent=2, default=str)
        except Exception as e:
            logger.error(f"Failed to save prediction history: {e}")

    # ------------------------------------------------------------------
    # Save a new prediction
    # ------------------------------------------------------------------
    def save_prediction(
        self,
        symbol: str,
        model: str,
        current_price: float,
        target_24h: float = None,
        target_7d: float = None,
        target_30d: float = None,
        confidence: float = None,
        direction: str = None,
    ) -> str:
        """Persist a new prediction.  Returns a short prediction ID."""
        pred_id = str(uuid.uuid4())[:8]
        entry = {
            "id": pred_id,
            "symbol": symbol.upper(),
            "model": model,                   # "llm" | "lstm" | "ensemble"
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "current_price": current_price,
            "target_24h": target_24h,
            "target_7d": target_7d,
            "target_30d": target_30d,
            "confidence": confidence,
            "direction": direction,
            # --- filled later by update_actuals() ---
            "actual_24h": None,
            "actual_7d": None,
            "actual_30d": None,
            "error_24h_pct": None,
            "error_7d_pct": None,
            "error_30d_pct": None,
            "direction_correct": None,
        }
        self.data["predictions"].append(entry)

        # cap at 500 entries
        if len(self.data["predictions"]) > 500:
            self.data["predictions"] = self.data["predictions"][-500:]

        self._save()
        return pred_id

    # ------------------------------------------------------------------
    # Fill in actual prices once enough time has elapsed
    # ------------------------------------------------------------------
    def update_actuals(self, symbol: str, current_price: float):
        """Compare stored predictions to *current_price* based on elapsed
        time and fill in 24 h / 7 d / 30 d actuals + error metrics."""
        now = datetime.now(timezone.utc)
        changed = False

        for p in self.data["predictions"]:
            if p["symbol"] != symbol.upper():
                continue
            try:
                ts = datetime.fromisoformat(p["timestamp"].replace("Z", "+00:00"))
            except Exception:
                continue

            elapsed = now - ts

            # 24-hour check
            if p["actual_24h"] is None and elapsed >= timedelta(hours=23):
                p["actual_24h"] = current_price
                if p["target_24h"] and p["current_price"] and p["current_price"] > 0:
                    p["error_24h_pct"] = round(
                        abs(p["target_24h"] - current_price) / p["current_price"] * 100, 2
                    )
                    pred_dir = p["target_24h"] >= p["current_price"]
                    actual_dir = current_price >= p["current_price"]
                    p["direction_correct"] = pred_dir == actual_dir
                changed = True

            # 7-day check
            if p["actual_7d"] is None and elapsed >= timedelta(days=6, hours=20):
                p["actual_7d"] = current_price
                if p["target_7d"] and p["current_price"] and p["current_price"] > 0:
                    p["error_7d_pct"] = round(
                        abs(p["target_7d"] - current_price) / p["current_price"] * 100, 2
                    )
                changed = True

            # 30-day check
            if p["actual_30d"] is None and elapsed >= timedelta(days=29):
                p["actual_30d"] = current_price
                if p["target_30d"] and p["current_price"] and p["current_price"] > 0:
                    p["error_30d_pct"] = round(
                        abs(p["target_30d"] - current_price) / p["current_price"] * 100, 2
                    )
                changed = True

        if changed:
            self._save()

    # ------------------------------------------------------------------
    # Retrieval
    # ------------------------------------------------------------------
    def get_history(self, symbol: str = None, limit: int = 50) -> List[Dict]:
        preds = self.data["predictions"]
        if symbol:
            preds = [p for p in preds if p["symbol"] == symbol.upper()]
        return preds[-limit:]

    # ------------------------------------------------------------------
    # Model accuracy comparison  (LLM vs LSTM vs Ensemble)
    # ------------------------------------------------------------------
    def get_model_accuracy(self, symbol: str = None) -> Dict:
        """Side-by-side accuracy metrics per model."""
        preds = self.data["predictions"]
        if symbol:
            preds = [p for p in preds if p["symbol"] == symbol.upper()]

        models = {}
        for name in ("llm", "lstm", "ensemble"):
            mp = [p for p in preds if p["model"] == name]
            e24 = [p["error_24h_pct"] for p in mp if p["error_24h_pct"] is not None]
            e7  = [p["error_7d_pct"]  for p in mp if p["error_7d_pct"]  is not None]
            e30 = [p["error_30d_pct"] for p in mp if p["error_30d_pct"] is not None]
            dirs = [p["direction_correct"] for p in mp if p["direction_correct"] is not None]

            models[name] = {
                "total_predictions": len(mp),
                "evaluated_24h": len(e24),
                "evaluated_7d": len(e7),
                "evaluated_30d": len(e30),
                "avg_error_24h": round(sum(e24) / len(e24), 2) if e24 else None,
                "avg_error_7d":  round(sum(e7)  / len(e7),  2) if e7  else None,
                "avg_error_30d": round(sum(e30) / len(e30), 2) if e30 else None,
                "direction_accuracy": round(sum(dirs) / len(dirs) * 100, 1) if dirs else None,
                "best_prediction": min(e24) if e24 else None,
                "worst_prediction": max(e24) if e24 else None,
            }

        return {
            "symbol": symbol,
            "models": models,
            "total_tracked": len(preds),
            "generated_at": datetime.now(timezone.utc).isoformat(),
        }


prediction_history = PredictionHistoryManager()
