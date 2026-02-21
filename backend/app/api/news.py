from fastapi import APIRouter
from app.engine.news_service import news_service

router = APIRouter()

@router.get("/")
async def get_news():
    """Get latest analyzed market news."""
    headlines = await news_service.fetch_news(limit=20)
    sentiment = news_service.get_latest_sentiment()
    return {
        "news": headlines,
        "sentiment": sentiment
    }
