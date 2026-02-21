import logging
from typing import List, Dict
import requests
import json
from app.core.config import settings

logger = logging.getLogger("LLMAnalyst")

class LLMAnalyst:
    """
    The 'Analyst' Agent.
    Generates human-readable daily briefings and trade rationales 
    using a Large Language Model (LLM).
    
    Supports:
    - Ollama (Local): Free, private, requires download.
    - Groq (Cloud): Free tier, fast, requires API Key.
    """
    
    def __init__(self, provider=None, model=None):
        # Allow override via settings (from .env)
        self.provider = provider or settings.LLM_PROVIDER.lower()
        
        if self.provider == "groq":
            self.model = model or "llama-3.3-70b-versatile"
            self.api_key = settings.GROQ_API_KEY
            self.api_url = "https://api.groq.com/openai/v1/chat/completions"
        else:
            self.provider = "ollama"
            self.model = model or "llama3:latest"
            self.ollama_url = "http://localhost:11434/api/generate"
            
        logger.info(f"LLM Analyst initialized with provider: {self.provider}, model: {self.model}")
        
    def generate_briefing(self, 
                          market_data: Dict, 
                          news_headlines: List[str], 
                          sentiment_score: float) -> str:
        """
        Generates a Daily Morning Briefing based on quantitative data.
        """
        prompt = self._construct_briefing_prompt(market_data, news_headlines, sentiment_score)
        
        if self.provider == "groq":
            return self._call_groq(prompt)
        else:
            return self._call_ollama(prompt)

    def _call_groq(self, prompt: str) -> str:
        if not self.api_key:
            raise Exception("Missing GROQ_API_KEY environment variable. Sign up at console.groq.com")
            
        try:
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            }
            payload = {
                "model": self.model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.7
            }
            
            response = requests.post(self.api_url, headers=headers, json=payload, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                return data['choices'][0]['message']['content']
            else:
                logger.warning(f"Groq API Error: {response.text}")
                raise Exception(f"Groq API Error ({response.status_code}): {response.text}")
                
        except Exception as e:
            logger.error(f"Groq connection failed: {e}")
            raise e

    def _call_ollama(self, prompt: str) -> str:
        # Raise exceptions to let the caller handle fallback logic
        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False
        }
        # Let connection errors propagate
        response = requests.post(self.ollama_url, json=payload, timeout=30)
        
        if response.status_code == 200:
            return response.json().get('response', '')
        else:
            logger.warning(f"Ollama Error: {response.text}")
            raise Exception(f"Ollama Error ({response.status_code}): {response.text}")

    def _construct_briefing_prompt(self, 
                                   data: Dict, 
                                   headlines: List[str], 
                                   sentiment: float) -> str:
        
        sentiment_str = "Bullish" if sentiment > 0.2 else "Bearish" if sentiment < -0.2 else "Neutral"
        
        headline_text = "\n".join([f"- {h}" for h in headlines[:5]])
        
        return f"""
        You are a senior hedge fund analyst for Wise Profit.
        Write a concise, professional Morning Briefing for the internal trading desk.
        
        **Market Context:**
        - Overall Sentiment: {sentiment_str} (Score: {sentiment:.2f})
        - Key Data Points: {json.dumps(data)}
        
        **Top Headlines:**
        {headline_text}
        
        **Instructions:**
        1. Summarize the key market drivers.
        2. Explain WHY the sentiment is {sentiment_str}.
        3. Identify one key risk and one key opportunity.
        4. Keep it under 200 words.
        """
        
    def generate_prediction(self, 
                          symbol: str, 
                          market_data: Dict, 
                          ta_data: Dict,
                          fa_data: Dict,
                          onchain_data: Dict,
                          sentiment_data: Dict) -> str:
        """
        Generates a comprehensive price prediction with reasoning.
        Returns a JSON string (which we will parse).
        """
        prompt = self._construct_prediction_prompt(symbol, market_data, ta_data, fa_data, onchain_data, sentiment_data)
        
        if self.provider == "groq":
            return self._call_groq(prompt)
        else:
            return self._call_ollama(prompt)

    def _construct_prediction_prompt(self, 
                                   symbol: str, 
                                   market_data: Dict, 
                                   ta_dict: Dict,
                                   fa_dict: Dict,
                                   onchain_dict: Dict,
                                   sentiment_dict: Dict) -> str:
        
        return f"""
        You are a legendary hedge fund portfolio manager (like Ray Dalio or Renaissance Technologies).
        Analyze the following data for {symbol} and provide a structured price prediction.
        
        **Market Context:** {json.dumps(market_data)}
        **Technical Analysis:** {json.dumps(ta_dict)}
        **Fundamental Analysis:** {json.dumps(fa_dict)}
        **On-Chain Activity:** {json.dumps(onchain_dict)}
        **Sentiment:** {json.dumps(sentiment_dict)}
        
        **Instructions:**
        1. Synthesize all signals into a cohesive narrative.
        2. Assign a weighted confidence score (0-100%).
        3. Predict high/low targets for 24h, 7d, and 30d.
        4. Provide 3 key bullish factors and 3 key bearish risks.

        **Output Logic:**
        - If Technicals are Bullish but On-Chain is Bearish -> Lower confidence.
        - If Fundamentals are strong but Sentiment is weak -> Opportunity (Undervalued).
        
        **REQUIRED JSON OUTPUT FORMAT ONLY (No markdown, no intro):**
        {{
            "analysis": {{
                "technical": {{"score": 8, "bias": "BULLISH", "summary": "..."}},
                "fundamental": {{"score": 6, "bias": "NEUTRAL", "summary": "..."}},
                "on_chain": {{"score": 5, "bias": "NEUTRAL", "summary": "..."}},
                "sentiment": {{"score": 9, "bias": "EXTREME GREED", "summary": "..."}}
            }},
            "predictions": {{
                "24h": {{"target": 123.45, "change_pct": 1.5, "confidence": 80}},
                "7d": {{"target": 130.00, "change_pct": 5.2, "confidence": 70}},
                "30d": {{"target": 145.00, "change_pct": 15.0, "confidence": 60}}
            }},
            "reasoning": "Full paragraph reasoning...",
            "bullish_factors": ["Factor 1", "Factor 2", "Factor 3"],
            "bearish_risks": ["Risk 1", "Risk 2", "Risk 3"]
        }}
        """

    def generate_python_code(self, task_description: str, context_files: Dict[str, str] = {}) -> str:
        """
        Generates executable Python code for a requested feature or strategy.
        Used by Genesis Self-Coding Engine.
        """
        prompt = f"""
        You are a Senior Python Backend Developer for an Algorithmic Trading System.
        Your task is to write a Python class that implements the following requirement:
        
        Requirement: {task_description}
        
        **Context Code:**
        {json.dumps(context_files, indent=2)}
        
        **Constraints:**
        1. Output ONLY valid Python code. No markdown, no commentary.
        2. Must be production-ready, typed, and error-handled.
        3. Do not use external libraries unless standard (numpy, pandas, asyncio).
        4. If creating a Strategy, inherit from 'BaseStrategy'.
        """
        
        if self.provider == "groq":
             return self._call_groq(prompt)
        else:
             return self._call_ollama(prompt)

llm_analyst = LLMAnalyst()
