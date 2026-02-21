from app.strategies.base_strategy import BaseStrategy

from base_strategy import BaseStrategy
import numpy as np
import pandas as pd

class Strategy_1769457440445Strategy(BaseStrategy):
    def __init__(self):
        self.rsi_window = 14
        self.ema_window = 200

    def calculate_rsi(self, data: pd.DataFrame) -> np.ndarray:
        delta = data['Close'].diff()
        up, down = delta.copy(), delta.copy()
        up[up < 0] = 0
        down[down > 0] = 0
        roll_up = up.rolling(window=self.rsi_window).mean()
        roll_down = down.rolling(window=self.rsi_window).mean().abs()
        rs = roll_up / roll_down
        rsi = 100.0 - (100.0 / (1.0 + rs))
        return rsi

    def calculate_ema(self, data: pd.DataFrame) -> np.ndarray:
        return data['Close'].ewm(span=self.ema_window, adjust=False).mean()

    def analyze(self, data: pd.DataFrame) -> bool:
        try:
            if data.empty:
                return False
            rsi = self.calculate_rsi(data)
            ema = self.calculate_ema(data)
            last_rsi = rsi.iloc[-1]
            last_ema = ema.iloc[-1]
            last_price = data['Close'].iloc[-1]
            if last_rsi < 20 and last_price > last_ema:
                return True
            return False
        except Exception as e:
            print(f"Error in analyze: {str(e)}")
            return False
