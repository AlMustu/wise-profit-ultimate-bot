from app.strategies.base_strategy import BaseStrategy

from base_strategy import BaseStrategy
import pandas as pd
import numpy as np

class Strategy_1770466109588Strategy(BaseStrategy):
    def __init__(self, data: pd.DataFrame):
        self.data = data
        self.ema_window = 200
        self.rsi_window = 14
        self.stop_loss_percent = 0.02

    def calculate_rsi(self, data: pd.DataFrame) -> pd.Series:
        delta = data['Close'].diff(1)
        up, down = delta.copy(), delta.copy()
        up[up < 0] = 0
        down[down > 0] = 0
        roll_up1 = up.ewm(com=self.rsi_window - 1, adjust=False).mean()
        roll_down1 = down.ewm(com=self.rsi_window - 1, adjust=False).mean().abs()
        RS = roll_up1 / roll_down1
        RSI = 100.0 - (100.0 / (1.0 + RS))
        return RSI

    def calculate_ema(self, data: pd.DataFrame) -> pd.Series:
        return data['Close'].ewm(span=self.ema_window, adjust=False).mean()

    def analyze(self, data: pd.DataFrame) -> dict:
        try:
            data['RSI'] = self.calculate_rsi(data)
            data['EMA'] = self.calculate_ema(data)
            buy_signal = (data['RSI'] < 30) & (data['Close'] > data['EMA'])
            sell_signal = (data['RSI'] > 70) | ((data['Close'] / data['Close'].shift(1)) - 1 < -self.stop_loss_percent)
            signals = pd.DataFrame({'Buy': buy_signal, 'Sell': sell_signal})
            return signals.to_dict(orient='records')
        except Exception as e:
            raise Exception(f"Error analyzing data: {str(e)}")

    def get_entry_exit(self, data: pd.DataFrame) -> dict:
        signals = self.analyze(data)
        entry_exit = []
        for i in range(len(signals)):
            if signals[i]['Buy']:
                entry_exit.append({'Type': 'Entry', 'Price': data['Close'].iloc[i]})
            elif signals[i]['Sell']:
                entry_exit.append({'Type': 'Exit', 'Price': data['Close'].iloc[i]})
        return entry_exit
