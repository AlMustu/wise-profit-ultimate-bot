import logging
import json
import httpx
from datetime import datetime
from typing import Dict, Any, Optional

logger = logging.getLogger("DeepAnalyst")

class DeepAnalyst:
    """
    The AI Brain of Project Citadel.
    Uses LLM (Ollama/Groq) to review trades, write investment theses, and VETO bad setups.
    """
    
    def __init__(self):
        self.provider = "ollama" # Default, can be switched to 'groq' or 'openai'
        self.model = "mistral" # Fast, reasoning capable
        self.api_url = "http://localhost:11434/api/generate"
        self.enabled = True

    async def analyze_trade_setup(self, symbol: str, confluence_data: Dict[str, Any]) -> Dict[str, Any]:
        """
        Send trade data to LLM for final validation.
        Returns: { "decision": "APPROVE"|"VETO", "reasoning": "...", "confidence": 0.9 }
        """
        if not self.enabled:
            return {"decision": "APPROVE", "reasoning": "AI Analyst Disabled - Auto Approve", "confidence": 0.5}

        prompt = self._construct_prompt(symbol, confluence_data)
        
        try:
            # Call LLM
            response = await self._call_llm(prompt)
            # Parse JSON from LLM
            analysis = self._parse_response(response)
            
            logger.info(f"DeepAnalyst Report for {symbol}: {analysis.get('decision')} | {analysis.get('reasoning')[:50]}...")
            return analysis
            
        except Exception as e:
            logger.error(f"DeepAnalyst failed for {symbol}: {e}")
            # Fail safe: Allow trade but flag it, or block? 
            # "Set and Forget" safest verification is to block if AI is down, OR pass if tech is strong.
            # Let's pass valid tech signals if AI fails to avoid paralysis.
            return {"decision": "APPROVE", "reasoning": f"AI Error ({str(e)}) - Falling back to Algo", "confidence": 0.5}

    def _construct_prompt(self, symbol: str, data: Dict) -> str:
        return f"""
        You are DeepAnalyst, a senior hedge fund portfolio manager. 
        Review this trade setup for {symbol} and decide to APPROVE or VETO.
        
        DATA:
        - Technical Score: {data.get('technical_score', 0):.2f}
        - Trend: {data.get('market_regime', {}).get('trend', 'Unknown')}
        - Sentiment: {data.get('sentiment_score', 0):.2f}
        - Fundamental Data: {data.get('fundamental_data', 'N/A')}
        - Risk: {data.get('reason', {}).get('risk_assessment', 'N/A')}
        
        CRITERIA:
        1. VETO if Technical Score < 0.6 (unless Sentiment is > 0.8).
        2. VETO if Fundamental Market Cap is < $10M (Scam risk).
        3. APPROVE if Trend and Sentiment align.
        
        OUTPUT JSON ONLY:
        {{
            "decision": "APPROVE" or "VETO",
            "reasoning": "One sentence summary of why.",
            "confidence": 0.0 to 1.0
        }}
        """

    async def _call_llm(self, prompt: str) -> str:
        """Raw HTTP call to Ollama"""
        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
            "format": "json" # Force JSON mode
        }
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(self.api_url, json=payload)
            resp.raise_for_status()
            return resp.json().get("response", "{}")

    def _parse_response(self, response_text: str) -> Dict:
        try:
            # Clean generic markdown blocks
            clean_text = response_text.replace("```json", "").replace("```", "").strip()
            return json.loads(clean_text)
        except json.JSONDecodeError:
            # Basic fallback parsing
            decision = "VETO" if "VETO" in response_text.upper() else "APPROVE"
            return {"decision": decision, "reasoning": "Failed to parse JSON", "confidence": 0.5}

# Singleton
ai_analyst = DeepAnalyst()
