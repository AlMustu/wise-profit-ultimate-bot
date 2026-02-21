from app.strategies.base_strategy import BaseStrategy

from base_strategy import BaseStrategy
import numpy as np
import pandas as pd

class testStrategy(BaseStrategy):
    def __init__(self):
        pass

    def analyze(self, data: pd.DataFrame) -> bool:
        try:
            if not isinstance(data, pd.DataFrame):
                raise TypeError("Input data must be a pandas DataFrame")
            if data.empty:
                raise ValueError("Input data cannot be empty")
            # Add your analysis logic here
            # For demonstration purposes, a simple moving average crossover strategy is implemented
            short_window = 20
            long_window = 50
            data['short_ma'] = data['Close'].rolling(window=short_window).mean()
            data['long_ma'] = data['Close'].rolling(window=long_window).mean()
            if data['short_ma'].iloc[-1] > data['long_ma'].iloc[-1]:
                return True
            else:
                return False
        except Exception as e:
            print(f"An error occurred: {e}")
            return False
