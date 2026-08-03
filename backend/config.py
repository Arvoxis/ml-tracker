"""Application configuration.

All settings are read from `backend/.env` at startup and validated by
pydantic-settings. Reading config in ONE typed place (instead of scattering
os.getenv calls around the code) means a missing or malformed value surfaces
here, once, rather than as a mystery crash deep in a request later.

The Supabase fields default to "" so the app can still boot and serve /docs
before Suyash shares the real keys. Any endpoint that actually touches the DB
or verifies a token will fail until they're filled in — which is what we want.
"""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # env_file → where to read from; extra="ignore" → don't choke on unrelated
    # vars (the root .env.example has frontend/db keys we don't care about here).
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    # --- Supabase (from Project Settings > API) ---
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # --- Server ---
    cors_origins: str = "http://localhost:5173"

    # --- NL Search (Ollama + read-only SQL execution) ---
    ollama_host: str = "http://localhost:11434"
    ollama_model: str = "llama3"              # Text-to-SQL generation
    ollama_embed_model: str = "nomic-embed-text"  # 768-dim, matches schema
    # Set to 0 to force CPU inference (works around GPU/CUDA errors). None =
    # let Ollama decide (use GPU if available).
    ollama_num_gpu: int | None = None
    # Connection string for a SELECT-only Postgres role. LLM-generated SQL runs
    # here, so even a bypassed filter cannot write. Empty → NL search disabled.
    database_url_readonly: str = ""

    @property
    def cors_origins_list(self) -> list[str]:
        """CORS_ORIGINS is a comma-separated string in .env; CORS wants a list."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    # lru_cache → Settings is built once and reused, not re-parsed per import.
    return Settings()


settings = get_settings()
