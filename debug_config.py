import sys
import os

# Add backend directory to path so we can import app modules
sys.path.append(os.path.join(os.getcwd(), 'backend'))

try:
    from app.core.config import settings
    print("--- Configuration Debug ---")
    print(f"LLM_PROVIDER: {settings.LLM_PROVIDER}")
    
    key = settings.GROQ_API_KEY
    if key:
        masked = key[:4] + "..." + key[-4:] if len(key) > 8 else "***"
        print(f"GROQ_API_KEY: {masked} (Length: {len(key)})")
    else:
        print("GROQ_API_KEY: None")
        
    print("---------------------------")
    
except Exception as e:
    print(f"Error loading settings: {e}")
