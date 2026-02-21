
import asyncio
import logging
import sys
import os

# Add backend directory to sys.path
backend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), 'app', '..'))
sys.path.append(backend_path)

# Mock config
from app.core import config
config.settings = type('Settings', (), {'LLM_PROVIDER': 'ollama', 'GROQ_API_KEY': ''})()

from app.engine.macro.universal_adapter import universal_adapter

async def test_adapter():
    logging.basicConfig(level=logging.INFO)
    print("Testing Universal Adapter...")
    
    symbols = ["IBM", "OGDC.KA", "RELIANCE.NS"]
    
    for sym in symbols:
        print(f"\n--- Testing {sym} ---")
        try:
            data = await universal_adapter.get_price_data(sym)
            print(f"Result: {data}")
            if data.get('price', 0) > 0:
                print("✅ SUCECSS")
            else:
                print("❌ FAILED (Price 0)")
        except Exception as e:
            print(f"❌ EXCEPTION: {e}")

if __name__ == "__main__":
    asyncio.run(test_adapter())
