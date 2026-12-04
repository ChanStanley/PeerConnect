from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str
    secret_key: str
    access_token_expire_minutes: int = 60
    frontend_origin: str = "http://localhost:5173"
    google_client_id: str = "" # blank means Google sign-in is switched off; make sure you update .env accordingly

    class Config:
        env_file = ".env"

settings = Settings()