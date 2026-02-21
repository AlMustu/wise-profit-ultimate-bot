import asyncio
import logging
import sys
import os

# Setup path
sys.path.append(os.getcwd())

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ConnectivityTest")

async def test_providers():
    print("--- STARTING CONNECTIVITY TEST ---")
    
    # 1. Test MultiProviderPriceService directly
    try:
        from app.engine.multi_provider_price import multi_provider_price
        
        print("\n[1] Testing MultiProviderPriceService...")
        
        # Test Crypto (Binance/CoinGecko)
        btc_price = await multi_provider_price.get_crypto_price("BTC/USDT")
        print(f"BTC/USDT Price: {btc_price}")
        
        # Test Stock (Yahoo)
        aapl_price = await multi_provider_price.get_stock_price("AAPL")
        print(f"AAPL Price: {aapl_price}")
        
    except Exception as e:
        print(f"[ERROR] MultiProvider Error: {e}")

    # 2. Test Universal Adapter
    try:
        from app.engine.macro.universal_adapter import universal_adapter
        print("\n[2] Testing UniversalAdapter...")
        
        eth_price = await universal_adapter.get_price("ETH/USDT")
        print(f"Universal Adapter ETH/USDT: {eth_price}")
        
        gold_price = await universal_adapter.get_price("XAUUSD")
        print(f"Universal Adapter GOLD (XAUUSD): {gold_price}")
        
    except Exception as e:
        print(f"[ERROR] UniversalAdapter Error: {e}")

    # 3. Test CCXT Direct (Binance)
    try:
        import ccxt.async_support as ccxt
        print("\n[3] Testing CCXT (Binance Direct)...")
        exchange = ccxt.binance()
        ticker = await exchange.fetch_ticker('BTC/USDT')
        print(f"CCXT Binance BTC/USDT: {ticker['last']}")
        await exchange.close()
    except Exception as e:
        print(f"[ERROR] CCXT Error: {e}")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(test_providers())
