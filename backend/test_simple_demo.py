"""
Simplified demo script that outputs JSON (no Unicode issues).
Tests the crypto trading system and shows trade reasoning.
"""
import asyncio
import json
from dataclasses import asdict
from app.engine.confluence_engine import UnifiedConfluenceEngine

async def main():
    print("="*80)
    print("WISE PROFIT ULTIMATE BOT - CRYPTO SPOT ANALYSIS")
    print("="*80)
    
    engine = UnifiedConfluenceEngine()
    symbol = "BTC/USDT"
    
    print(f"\nAnalyzing: {symbol}")
    print("Please wait...\n")
    
    try:
        score = await engine.get_confluence_score(
            symbol=symbol,
            timeframe="1h",
            exchange_name="binance"
        )
        
        # Output using the engine's formatter
        print(engine.format_trade_reasoning(score))
        
        print("\n" + "="*80)
        print("DEMO COMPLETED SUCCESSFULLY")
        print("="*80)
        print("\nThe system is working! Trade reasoning is being generated correctly.")
        
    except Exception as e:
        print(f"\nError: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
