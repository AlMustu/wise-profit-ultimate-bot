"""
Institutional Trading Module
============================
Hedge fund-grade components for risk management, compliance, and opportunity scanning.
"""

from .circuit_breaker import CircuitBreakerSystem, circuit_breaker
from .opportunity_hunter import OpportunityHunter

__all__ = [
    "CircuitBreakerSystem",
    "circuit_breaker",
    "OpportunityHunter"
]
