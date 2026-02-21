from app.strategies.base_strategy import BaseStrategy

from base_strategy import BaseStrategy
import pandas as pd
import numpy as np

class Strategy_1770465985401Strategy(BaseStrategy):
    def __init__(self, data: pd.DataFrame):
        self.data = data

    def calculate_rsi(self, data: pd.DataFrame, n: int = 14) -> pd.Series:
        delta = data['close'].diff()
        gain, loss = delta.copy(), delta.copy()
        gain[gain < 0] = 0
        loss[loss > 0] = 0
        avg_gain = gain.rolling(n).mean()
        avg_loss = abs(loss).rolling(n).mean()
        rs = avg_gain / avg_loss
        rsi = 100 - (100 / (1 + rs))
        return rsi

    def calculate_ema(self, data: pd.DataFrame, n: int = 200) -> pd.Series:
        return data['close'].ewm(span=n, adjust=False).mean()

    def analyze(self, data: pd.DataFrame) -> dict:
        try:
            rsi = self.calculate_rsi(data)
            ema = self.calculate_ema(data)
            data['rsi'] = rsi
            data['ema'] = ema
            buy_signal = (rsi < 30) & (data['close'] > ema)
            sell_signal = (rsi > 70) | ((data['close'] / data['close'].shift(1)) - 1 < -0.02)
            return {
                'buy': buy_signal.any(),
                'sell': sell_signal.any(),
                'data': data
            }
        except Exception as e:
            print(f"Error: {str(e)}")
            return {
                'buy': False,
                'sell': False,
                'data': data
            }
