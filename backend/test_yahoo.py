
import yfinance as yf
import sys

def test_ticker(symbol):
    print(f"Testing {symbol}...")
    try:
        t = yf.Ticker(symbol)
        try:
            price = t.fast_info['lastPrice']
            currency = t.fast_info['currency']
            print(f"FAST_INFO Price: {price} {currency}")
        except Exception as e:
            print(f"FAST_INFO Failed: {e}")

        # Try history
        hist = t.history(period="5d")
        if not hist.empty:
            print(f"HISTORY Last Close: {hist['Close'].iloc[-1]}")
        else:
            print("HISTORY Empty")
            
    except Exception as e:
        print(f"CRITICAL ERROR: {e}")

if __name__ == "__main__":
    test_ticker("IBM")
    test_ticker("IB") # What IBM becomes if 'm' is stripped
    test_ticker("MSFT")
    test_ticker("MSF") # What MSFT becomes
    test_ticker("OGDC.KA") # Oil & Gas Development (Karachi)
    test_ticker("LUCK.KA") # Lucky Cement
    test_ticker("TRG.KA")  



