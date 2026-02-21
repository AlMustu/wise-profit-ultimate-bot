from abc import ABC, abstractmethod

class BaseStrategy(ABC):
    def __init__(self, name: str):
        self.name = name

    @abstractmethod
    async def analyze(self, market_data: dict) -> dict:
        """
        Analyze market data and return signal details.
        """
        pass

    @abstractmethod
    async def validate(self, signal: dict) -> bool:
        """
        Validate a signal before execution.
        """
        pass
