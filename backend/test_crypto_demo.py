"""
Demo script to test the Crypto Spot Trading System.
Run this to verify the confluence engine works correctly.
"""
import asyncio
from app.engine.confluence_engine import UnifiedConfluenceEngine

async def main():
    print("=" * 80)
    print("WISE PROFIT ULTIMATE BOT - CRYPTO SPOT ANALYSIS DEMO")
    print("=" * 80)
    print()
    
    # Initialize the confluence engine
    engine = UnifiedConfluenceEngine()
    
    # Test with BTC/USDT
    symbol = "BTC/USDT"
    timeframe = "1h"
    
    print(f"Analyzing {symbol} on {timeframe} timeframe...")

    print()
    
    try:
        # Get confluence score
        score = await engine.get_confluence_score(
            symbol=symbol,
            timeframe=timeframe,
            exchange_name="binance"
        )
        
        # Print formatted report
        report = engine.format_trade_reasoning(score)
        print(report)
        
        print()
        print("=" * 80)
        print("Demo completed successfully!")
        print("=" * 80)
        
    except Exception as e:
        print(f"Error during analysis: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
