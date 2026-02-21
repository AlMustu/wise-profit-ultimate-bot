
import sys
import os
import unittest
from datetime import datetime
from unittest.mock import MagicMock, patch

# Add backend to path
sys.path.append(os.path.join(os.getcwd(), 'backend'))

from app.engine.macro.universal_adapter import UniversalAdapter

class TestMarketHours(unittest.TestCase):
    def setUp(self):
        self.adapter = UniversalAdapter()

    @patch('app.engine.macro.universal_adapter.datetime')
    def test_weekend_trading(self, mock_datetime):
        """Test that Forex/Commodities are closed on Sat/Sun, but Crypto is Open."""
        
        # Simulate a Saturday (2026-01-24)
        mock_now = datetime(2026, 1, 24, 12, 0, 0)
        mock_datetime.now.return_value = mock_now
        
        # 1. Crypto (Should be Open)
        self.assertTrue(self.adapter.is_market_open("BTC/USDT"), "Crypto should be OPEN on Saturday")
        self.assertTrue(self.adapter.is_market_open("ETH-USD"), "Crypto should be OPEN on Saturday")
        
        # 2. Forex (Should be Closed)
        self.assertFalse(self.adapter.is_market_open("EURUSD"), "Forex should be CLOSED on Saturday")
        
        # 3. Commodities (Should be Closed)
        self.assertFalse(self.adapter.is_market_open("XAU/USD"), "Gold should be CLOSED on Saturday")
        self.assertFalse(self.adapter.is_market_open("XAG/USD"), "Silver should be CLOSED on Saturday")
        
        # 4. Stocks (Should be Closed)
        self.assertFalse(self.adapter.is_market_open("NVDA"), "Stocks should be CLOSED on Saturday")

    @patch('app.engine.macro.universal_adapter.datetime')
    def test_weekday_trading(self, mock_datetime):
        """Test that everything is open on a Tuesday."""
        
        # Simulate a Tuesday (2026-01-27)
        mock_now = datetime(2026, 1, 27, 14, 0, 0) # 2 PM
        mock_datetime.now.return_value = mock_now
        
        self.assertTrue(self.adapter.is_market_open("BTC/USDT"), "Crypto should be OPEN on Tuesday")
        self.assertTrue(self.adapter.is_market_open("EURUSD"), "Forex should be OPEN on Tuesday")
        self.assertTrue(self.adapter.is_market_open("XAU/USD"), "Gold should be OPEN on Tuesday")

if __name__ == '__main__':
    unittest.main()
