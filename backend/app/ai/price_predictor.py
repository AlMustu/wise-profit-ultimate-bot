import torch
import torch.nn as nn
import numpy as np
import pandas as pd
from sklearn.preprocessing import MinMaxScaler
import logging
import os
import joblib

logger = logging.getLogger("PricePredictor")

# Model persistence paths
MODEL_DIR = os.path.join(os.path.dirname(__file__), '..', '..', 'models')
os.makedirs(MODEL_DIR, exist_ok=True)

class LSTMModel(nn.Module):
    def __init__(self, input_size=5, hidden_layer_size=50, output_size=1, num_layers=2, dropout=0.2):
        super().__init__()
        self.hidden_layer_size = hidden_layer_size
        self.num_layers = num_layers
        self.lstm = nn.LSTM(input_size, hidden_layer_size, num_layers=num_layers, 
                           batch_first=True, dropout=dropout if num_layers > 1 else 0)
        self.linear = nn.Linear(hidden_layer_size, output_size)

    def forward(self, input_seq):
        batch_size = input_seq.size(0)
        lstm_out, _ = self.lstm(input_seq)
        predictions = self.linear(lstm_out[:, -1, :])
        return predictions

class PricePredictor:
    """
    Deep Learning Price Forecaster using LSTM (Long Short-Term Memory).
    Predicts the *exact* next closing price based on recent sequence.
    Supports model and scaler persistence for production use.
    """
    
    def __init__(self, lookback_window=60, model_name="lstm_price"):
        self.lookback_window = lookback_window
        self.model_name = model_name
        self.scaler = MinMaxScaler()
        self.model = LSTMModel()
        self.is_trained = False
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model.to(self.device)
        
        # Persistence paths
        self.model_path = os.path.join(MODEL_DIR, f"{model_name}.pt")
        self.scaler_path = os.path.join(MODEL_DIR, f"{model_name}_scaler.joblib")
        
        # Try to load existing model
        self._load_model()
        
    def _load_model(self):
        """Load model and scaler from disk if available."""
        try:
            if os.path.exists(self.model_path) and os.path.exists(self.scaler_path):
                self.model.load_state_dict(torch.load(self.model_path, map_location=self.device))
                self.scaler = joblib.load(self.scaler_path)
                self.is_trained = True
                logger.info(f"Loaded pre-trained LSTM model from {self.model_path}")
        except Exception as e:
            logger.warning(f"Could not load pre-trained model: {e}")
            self.is_trained = False
    
    def _save_model(self):
        """Save model and scaler to disk."""
        try:
            torch.save(self.model.state_dict(), self.model_path)
            joblib.dump(self.scaler, self.scaler_path)
            logger.info(f"Saved LSTM model to {self.model_path}")
        except Exception as e:
            logger.error(f"Failed to save model: {e}")
        
    def train(self, df: pd.DataFrame, epochs=50, learning_rate=0.001):
        """
        Train the LSTM on provided OHLCV DataFrame.
        """
        if len(df) < self.lookback_window + 10:
            logger.warning("Not enough data to train LSTM.")
            return

        # Prepare Data
        data = df[['open', 'high', 'low', 'close', 'volume']].values
        scaled_data = self.scaler.fit_transform(data)
        
        X, y = [], []
        for i in range(self.lookback_window, len(scaled_data)):
            X.append(scaled_data[i-self.lookback_window:i])
            y.append(scaled_data[i, 3])  # Predicting Close Price (index 3)
            
        X = torch.FloatTensor(np.array(X)).to(self.device)
        y = torch.FloatTensor(np.array(y)).to(self.device)
        
        # Training Loop with validation split
        train_size = int(len(X) * 0.8)
        X_train, X_val = X[:train_size], X[train_size:]
        y_train, y_val = y[:train_size], y[train_size:]
        
        loss_function = nn.MSELoss()
        optimizer = torch.optim.Adam(self.model.parameters(), lr=learning_rate)
        scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(optimizer, patience=5, factor=0.5)
        
        logger.info(f"Starting LSTM training for {epochs} epochs on {self.device}...")
        best_val_loss = float('inf')
        patience_counter = 0
        
        self.model.train()
        for i in range(epochs):
            optimizer.zero_grad()
            y_pred = self.model(X_train)
            train_loss = loss_function(y_pred.squeeze(), y_train)
            train_loss.backward()
            optimizer.step()
            
            # Validation
            self.model.eval()
            with torch.no_grad():
                val_pred = self.model(X_val)
                val_loss = loss_function(val_pred.squeeze(), y_val)
            self.model.train()
            
            scheduler.step(val_loss)
            
            if i % 10 == 0:
                logger.debug(f'Epoch {i} - Train Loss: {train_loss.item():.6f}, Val Loss: {val_loss.item():.6f}')
            
            # Early stopping
            if val_loss < best_val_loss:
                best_val_loss = val_loss
                patience_counter = 0
            else:
                patience_counter += 1
                if patience_counter >= 10:
                    logger.info(f"Early stopping at epoch {i}")
                    break
                
        self.is_trained = True
        self._save_model()  # Persist model and scaler
        logger.info("LSTM Training Complete and saved.")

    def predict_next_price(self, df: pd.DataFrame) -> float:
        """
        Predict the next closing price.
        """
        if not self.is_trained or len(df) < self.lookback_window:
            # Fallback to simple moving average if not ready
            logger.debug("Model not trained, returning last close")
            return df['close'].iloc[-1]
            
        self.model.eval()
        
        # Get last sequence
        data = df[['open', 'high', 'low', 'close', 'volume']].tail(self.lookback_window).values
        
        try:
            scaled_data = self.scaler.transform(data)
        except Exception as e:
            logger.warning(f"Scaler transform failed: {e}. Returning last close.")
            return df['close'].iloc[-1]
        
        with torch.no_grad():
            seq = torch.FloatTensor(np.array([scaled_data])).to(self.device)
            pred_scaled = self.model(seq).item()
            
        # Inverse transform using dummy array
        dummy = np.zeros((1, 5))
        dummy[0, 3] = pred_scaled
        pred_inverse = self.scaler.inverse_transform(dummy)[0, 3]
        
        return pred_inverse
    
    def predict_price_range(self, df: pd.DataFrame, confidence_pct: float = 0.95) -> dict:
        """
        Predict price with confidence interval using Monte Carlo dropout.
        """
        if not self.is_trained:
            current_price = df['close'].iloc[-1]
            return {
                "predicted": current_price,
                "lower": current_price * 0.98,
                "upper": current_price * 1.02,
                "confidence": 0.0
            }
        
        # Enable dropout for Monte Carlo estimation
        self.model.train()
        predictions = []
        
        data = df[['open', 'high', 'low', 'close', 'volume']].tail(self.lookback_window).values
        scaled_data = self.scaler.transform(data)
        seq = torch.FloatTensor(np.array([scaled_data])).to(self.device)
        
        # Run multiple forward passes
        for _ in range(100):
            with torch.no_grad():
                pred = self.model(seq).item()
                dummy = np.zeros((1, 5))
                dummy[0, 3] = pred
                predictions.append(self.scaler.inverse_transform(dummy)[0, 3])
        
        self.model.eval()
        
        predictions = np.array(predictions)
        mean_pred = np.mean(predictions)
        std_pred = np.std(predictions)
        
        # Confidence interval
        z_score = 1.96 if confidence_pct == 0.95 else 2.576  # 95% or 99%
        
        return {
            "predicted": mean_pred,
            "lower": mean_pred - z_score * std_pred,
            "upper": mean_pred + z_score * std_pred,
            "confidence": 1.0 - (std_pred / mean_pred) if mean_pred > 0 else 0.0
        }

price_predictor = PricePredictor()
