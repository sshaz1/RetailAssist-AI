from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


# Find the backend directory relative to this Python file.
# This ensures that .env can be located regardless of
# the terminal's current working directory.
BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    # General application settings.
    app_name: str = "RetailAssist AI API"

    # PostgreSQL connection settings.
    # Pydantic validates that each value has the correct data type.
    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "retailassist"
    db_user: str = "retailassist_app"

    # SecretStr masks the password when the settings object is printed.
    # No default password is provided, so this value must be configured.
    db_password: SecretStr

    # Local AI server and selected model configurations.
    ollama_base_url: str = "http://127.0.0.1:11434"
    llm_model: str = "qwen3.5:9b"
    embedding_model: str = "qwen3-embedding:0.6b"

    # Tell Pydantic where to load the environment file.
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
    )


# Create a settings instance that other modules can import.
# Configuration is loaded and validated when this module is imported.
settings = Settings()