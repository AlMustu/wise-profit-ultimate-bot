import logging
from typing import List, Dict

logger = logging.getLogger("Jarvis")

class JarvisBrain:
    """
    RAG Logic for 'Jarvis' Interface.
    Translates technical logs into human conversation.
    """
    
    def __init__(self):
        # In prod: Vector Database (ChromaDB) to store logs
        self.context_buffer = [] # Simple list for recent logs
        
    def add_context(self, log_entry: str):
        """Stream logs into short-term memory."""
        self.context_buffer.append(log_entry)
        if len(self.context_buffer) > 50:
            self.context_buffer.pop(0)
            
    async def ask(self, question: str) -> str:
        """
        User asks a question. Jarvis answers based on context.
        """
        # 1. Retrieve Context (Naive: Last 20 lines)
        context_str = "\n".join(self.context_buffer[-20:])
        
        # 2. Construct Prompt
        prompt = f"""
        You are Jarvis, an advanced AI Trading Assistant.
        Context (Recent Logs):
        {context_str}
        
        User Question: {question}
        
        Answer professionally and concisely based on the context provided.
        """
        
        # 3. Call LLM (Mocked for now)
        # response = await openai.ChatCompletion...
        
        return self._mock_llm_response(question, context_str)

    def _mock_llm_response(self, question: str, context: str) -> str:
        """
        Deterministic RAG: Synthesizes answer from actual log context.
        """
        q_lower = question.lower()
        lines = context.split('\n')
        
        # 1. Asset Status Query (e.g., "How is BTC?", "What about TSLA?")
        for word in q_lower.split():
            # Clean punctuation
            clean_word = word.strip("?,.!")
            if clean_word.isupper() and len(clean_word) >= 3:
                # Potential symbol match
                relevant_logs = [l for l in lines if clean_word in l]
                if relevant_logs:
                    # Find the most recent actionable log
                    for log in reversed(relevant_logs):
                        if "Score" in log and "Status" in log:
                            return f"Based on latest analysis: {log.split('] ')[-1]}"
                        if "Error" in log:
                            return f"Report on {clean_word}: Encountered error - {log.split(': ')[-1]}"
                    return f"I see activity for {clean_word}: {relevant_logs[-1]}"
        
        # 2. General System Status
        if "status" in q_lower or "health" in q_lower:
            errors = [l for l in lines if "Error" in l or "Warning" in l]
            if not errors:
                return "System is Nominal. All engines running without errors."
            return f"System functional, but detected {len(errors)} warnings. Most recent: {errors[-1]}"
        
        # 3. Why/Reasoning
        if "why" in q_lower:
            # Look for "Reason" logs
            reasons = [l for l in lines if "Reason:" in l]
            if reasons:
                return f"Primary logic driver: {reasons[-1].split('Reason: ')[-1]}"
            
        return "I am scanning the logs but found no specific match for your query. Try asking about a specific asset (e.g., 'How is BTC?')."

jarvis = JarvisBrain()
