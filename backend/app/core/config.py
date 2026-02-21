from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Wise Profit Ultimate Bot"
    API_V1_STR: str = "/api/v1"
    
    # DATABASE
    DATABASE_URL: str = "sqlite:///./wise_profit.db"
    
    # SECURITY
    SECRET_KEY: str = "CHANGE_THIS_TO_A_SECURE_RANDOM_KEY"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7 # 1 week

    # AI CONFIG
    LLM_PROVIDER: str = "ollama"
    GROQ_API_KEY: str | None = None

    # MODE CONFIG
    DEMO_MODE: bool = True # Master Toggle: True = Simulation, False = Real Money
    
    # EXTERNAL APIS (For Real Mode)
    ORBITAL_API_KEY: str | None = None # For Helios
    TWITTER_API_KEY: str | None = None # For Cerebro
    ETHERSCAN_API_KEY: str | None = None # For Leviathan
    
    class Config:
        env_file = ".env"

settings = Settings()
