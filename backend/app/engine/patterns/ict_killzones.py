"""
ICT Kill Zones – Institutional Time-Based Filtering
=====================================================
Kill Zones are specific intraday windows where institutional/smart-money
order flow is most concentrated, producing the highest-probability moves.

Zones (all UTC):
  • Asian Session         20:00 – 00:00  (Accumulation / Range Build)
  • London Kill Zone      02:00 – 05:00  (Manipulation / Initial Move)
  • New York Kill Zone    12:00 – 15:00  (Distribution / True Move)
  • London Close          15:00 – 16:00  (Fix / Reversal Window)

Usage
-----
    from app.engine.patterns.ict_killzones import ict_killzones

    info = ict_killzones.get_current_killzone()          # live
    info = ict_killzones.get_killzone_for_time(some_dt)  # historical

    # Scoring helper for weighted engine
    score = ict_killzones.score_killzone_bias(df)
"""

from __future__ import annotations

from dataclasses import dataclass, asdict
from datetime import datetime, timezone, time as dt_time
from typing import Dict, List, Optional

import pandas as pd


# ── Zone Definitions ──────────────────────────────────────────────────────────

@dataclass(frozen=True)
class KillZone:
    name: str
    start: dt_time        # UTC
    end: dt_time          # UTC
    bias: str             # 'accumulation', 'manipulation', 'distribution', 'reversal'
    volatility: str       # 'low', 'medium', 'high'
    weight_multiplier: float   # how much to boost/reduce signal confidence
    description: str

# All times are UTC
KILL_ZONES: List[KillZone] = [
    KillZone(
        name="Asian Session",
        start=dt_time(20, 0),
        end=dt_time(23, 59),
        bias="accumulation",
        volatility="low",
        weight_multiplier=0.7,
        description="Range building / liquidity pool creation. Avoid breakout trades.",
    ),
    KillZone(
        name="London Kill Zone",
        start=dt_time(2, 0),
        end=dt_time(5, 0),
        bias="manipulation",
        volatility="high",
        weight_multiplier=1.5,
        description="Smart-money stop hunts & initial displacement. High-probability setups.",
    ),
    KillZone(
        name="New York Kill Zone",
        start=dt_time(12, 0),
        end=dt_time(15, 0),
        bias="distribution",
        volatility="high",
        weight_multiplier=1.4,
        description="True daily move / continuation. Highest volume window.",
    ),
    KillZone(
        name="London Close",
        start=dt_time(15, 0),
        end=dt_time(16, 0),
        bias="reversal",
        volatility="medium",
        weight_multiplier=1.1,
        description="London fix reversal window. Counter-trend setups valid.",
    ),
]

# Dead zones – low probability windows
DEAD_ZONES = [
    {"name": "Pre-London Lull", "start": dt_time(0, 0), "end": dt_time(2, 0)},
    {"name": "Lunch Hour",      "start": dt_time(16, 0), "end": dt_time(18, 0)},
]


# ── Main Class ────────────────────────────────────────────────────────────────

class ICTKillZones:
    """
    Detects which ICT Kill Zone is currently active and provides
    scoring adjustments for the confluence / weighted engines.
    """

    def __init__(self):
        self.zones = KILL_ZONES
        self.dead_zones = DEAD_ZONES

    # ── Time helpers ──────────────────────────────────────────────────────────

    @staticmethod
    def _in_window(t: dt_time, start: dt_time, end: dt_time) -> bool:
        """Check whether `t` falls within [start, end]. Handles midnight wrap."""
        if start <= end:
            return start <= t <= end
        else:
            # Wraps midnight (e.g. 20:00 – 23:59)
            return t >= start or t <= end

    # ── Public: single-point lookup ───────────────────────────────────────────

    def get_killzone_for_time(self, dt: datetime) -> Dict:
        """
        Given a datetime (UTC), return the active kill zone info.
        Returns a dict with keys: active, zone, multiplier, bias, description.
        """
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)

        t = dt.time()

        for kz in self.zones:
            if self._in_window(t, kz.start, kz.end):
                return {
                    "active": True,
                    "zone": kz.name,
                    "multiplier": kz.weight_multiplier,
                    "bias": kz.bias,
                    "volatility": kz.volatility,
                    "description": kz.description,
                }

        # Check dead zones
        for dz in self.dead_zones:
            if self._in_window(t, dz["start"], dz["end"]):
                return {
                    "active": False,
                    "zone": dz["name"],
                    "multiplier": 0.5,   # penalise signals in dead zones
                    "bias": "none",
                    "volatility": "low",
                    "description": "Low-probability window. Reduce position size.",
                }

        return {
            "active": False,
            "zone": "Off-Session",
            "multiplier": 0.8,
            "bias": "none",
            "volatility": "low",
            "description": "Outside primary kill zones.",
        }

    def get_current_killzone(self) -> Dict:
        """Return kill zone info for the current UTC time."""
        return self.get_killzone_for_time(datetime.now(timezone.utc))

    # ── Public: DataFrame-level scoring ──────────────────────────────────────

    def score_killzone_bias(self, data: pd.DataFrame) -> float:
        """
        Returns a multiplier (0.5 – 1.5) based on whether the latest candle
        falls inside or outside a kill zone.

        If the DataFrame has a datetime index or a 'timestamp'/'date' column,
        the last bar's time is used. Otherwise falls back to current UTC time.
        """
        dt = self._extract_latest_time(data)
        info = self.get_killzone_for_time(dt)
        return info["multiplier"]

    def get_killzone_detail_for_data(self, data: pd.DataFrame) -> Dict:
        """Full kill-zone detail dict for the latest bar in the DataFrame."""
        dt = self._extract_latest_time(data)
        return self.get_killzone_for_time(dt)

    # ── Helpers ───────────────────────────────────────────────────────────────

    @staticmethod
    def _extract_latest_time(data: pd.DataFrame) -> datetime:
        """Best-effort extraction of the last candle's timestamp."""
        # 1. DatetimeIndex
        if isinstance(data.index, pd.DatetimeIndex):
            ts = data.index[-1]
            if ts.tzinfo is None:
                ts = ts.tz_localize("UTC")
            return ts.to_pydatetime()

        # 2. Column named timestamp/date/datetime/time
        for col in ("timestamp", "date", "datetime", "time"):
            if col in data.columns:
                val = data[col].iloc[-1]
                if isinstance(val, (pd.Timestamp, datetime)):
                    if val.tzinfo is None:
                        val = val.replace(tzinfo=timezone.utc)
                    return val

        # 3. Fallback to now
        return datetime.now(timezone.utc)


# ── Module-level singleton ────────────────────────────────────────────────────
ict_killzones = ICTKillZones()
