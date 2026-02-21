import pandas as pd
import numpy as np
from typing import List, Dict
from app.engine.technical_analysis import TechnicalAnalysisEngine
from app.engine.patterns.ict_advanced import AdvancedICT

class TrainDataBuilder:
    """
    Prepares raw OHLCV data for the Reinforcement Learning Environment.
    Adds Technical Indicators, Normalizes values, and structures rewards.
    """
    
    def __init__(self):
        self.ta = TechnicalAnalysisEngine()
        self.ict = AdvancedICT()
        
    def prepare_data(self, df: pd.DataFrame) -> pd.DataFrame:
        """
        Enriches DF with features for the AI.
        """
        if df.empty: return df
        
        data = df.copy()
        
        # 1. Add Indicators
        data['ema_20'] = self.ta.calculate_ema(data, 20)
        data['ema_50'] = self.ta.calculate_ema(data, 50)
        data['ema_200'] = self.ta.calculate_ema(data, 200)
        data['rsi'] = self.ta.calculate_rsi(data)
        data['atr'] = self.ta.calculate_atr(data)
        
        # 2. Add ICT Features (Binary)
        # Note: ICT functions return lists of objects, we need to map to time series
        # Ideally we'd modify ICT engine to return properly indexed series, 
        # but for now we'll do simple lag features
        
        # 3. Feature Engineering (Normalization)
        # Log Returns (Stationary)
        data['log_ret'] = np.log(data['close'] / data['close'].shift(1))
        
        # Distance from EMAs (Normalized by Price)
        data['dist_ema20'] = (data['close'] - data['ema_20']) / data['close']
        data['dist_ema50'] = (data['close'] - data['ema_50']) / data['close']
        data['dist_ema200'] = (data['close'] - data['ema_200']) / data['close']
        
        # RSI Normalized (-0.5 to 0.5)
        data['rsi_norm'] = (data['rsi'] - 50) / 100
        
        # Clean NaNs
        data.dropna(inplace=True)
        
        return data

    def split_data(self, df: pd.DataFrame, train_ratio=0.8):
        n = len(df)
        train_n = int(n * train_ratio)
        return df.iloc[:train_n], df.iloc[train_n:]
