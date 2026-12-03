from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str
    SECRET_KEY: str
    ALGORITHM: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int
    FRONTEND_URL: str
    CORS_ORIGINS: str

    def get_cors_origins(self) -> list[str]:
        """Return normalized, deduplicated CORS origin URLs without trailing slashes."""
        raw = [origin.strip().rstrip("/") for origin in self.CORS_ORIGINS.split(",") if origin.strip()]
        frontend = self.FRONTEND_URL.strip().rstrip("/")
        if frontend and frontend not in raw:
            raw.append(frontend)
        return list(dict.fromkeys(raw))

    class Config:
        env_file = ".env"


settings = Settings()
