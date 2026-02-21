"""Test Yahoo Finance data fetching"""
import yfinance as yf

symbols = ['AAPL', 'NVDA', 'TSLA', 'EURUSD=X', 'GC=F']

for symbol in symbols:
    print(f"\n=== {symbol} ===")
    try:
        ticker = yf.Ticker(symbol)
        
        # Try fast_info
        try:
            fi = ticker.fast_info
            print(f"fast_info.lastPrice: {fi.get('lastPrice', 'N/A')}")
        except Exception as e:
            print(f"fast_info error: {e}")
        
        # Try history
        try:
            hist = ticker.history(period='5d')
            if not hist.empty:
                print(f"History Close (last): {hist['Close'].iloc[-1]:.4f}")
            else:
                print("History: Empty")
        except Exception as e:
            print(f"History error: {e}")
            
    except Exception as e:
        print(f"Error: {e}")
