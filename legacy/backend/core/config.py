import os
import secrets
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "NIRMAN - Construction Business Management System"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY") or secrets.token_hex(32)  # random per run unless set
    DEMO_USER_PASSWORD: str = ""  # needed only to create the demo users
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./construction.db")
    
    # AI Assistant (Optional - fallback to intelligent deterministic local reasoning if not set)
    GEMINI_API_KEY: Optional[str] = os.getenv("GEMINI_API_KEY", None)
    OPENAI_API_KEY: Optional[str] = os.getenv("OPENAI_API_KEY", None)
    
    # Company Profile Defaults (Editable via Settings)
    COMPANY_NAME: str = os.getenv("COMPANY_NAME", "Shree Ram Constructions & Infra")
    COMPANY_TAGLINE: str = os.getenv("COMPANY_TAGLINE", "Civil Engineers & Premium Building Contractors")
    COMPANY_GSTIN: str = os.getenv("COMPANY_GSTIN", "27AABCU9603R1ZM")
    COMPANY_PAN: str = os.getenv("COMPANY_PAN", "AABCU9603R")
    COMPANY_ADDRESS: str = os.getenv("COMPANY_ADDRESS", "Plot 42, Sector 18, Vashi, Navi Mumbai, Maharashtra 400703")
    COMPANY_PHONE: str = os.getenv("COMPANY_PHONE", "+91 98201 54321")
    COMPANY_EMAIL: str = os.getenv("COMPANY_EMAIL", "projects@shreeramconstructions.in")
    COMPANY_STATE: str = os.getenv("COMPANY_STATE", "Maharashtra (27)")

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
