"""
Centralizes application configuration, including database credentials
and local AI settings. Loads and validates values from environment
variables and the .env file using Pydantic Settings.
"""

# Path provides an object-oriented way to locate and manipulate
# filesystem paths across different operating systems.
from pathlib import Path

# SecretStr is a Pydantic type that masks sensitive string values
# when displayed, reducing accidental exposure of credentials.
from pydantic import Field, SecretStr

# BaseSettings automatically loads and validates configuration values.
# SettingsConfigDict defines how those values should be loaded.
from pydantic_settings import BaseSettings, SettingsConfigDict


# Resolve the backend directory by moving two levels up from config.py.
# Using an absolute path ensures .env can be located regardless of
# the terminal's current working directory.
BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Defines application configuration fields, data types and defaults."""

    # General application settings.
    app_name: str = "RetailAssist AI API"

    # PostgreSQL connection settings.
    # Pydantic converts and validates values against their declared types.
    db_host: str = "localhost"
    db_port: int = 5432
    db_name: str = "retailassist"
    db_user: str = "retailassist_app"

    # SecretStr masks the password when displayed but does not encrypt it.
    # No default is provided, making this a required configuration value.
    db_password: SecretStr

    # Local Ollama server address and selected AI models.
    ollama_base_url: str = "http://127.0.0.1:11434"
    llm_model: str = "qwen3.5:9b"
    embedding_model: str = "qwen3-embedding:0.6b"

    # LLM generation settings.
    # Field() adds validation rules to configuration values.
    """ge means greater than or equal to, 
    le means less than or equal to, and gt means greater than.
    Pydantic validates these settings when the application starts, 
    preventing invalid configuration values."""

    # Temperature controls randomness in generated responses.
    # A low value encourages more consistent, focused answers.
    llm_temperature: float = Field(
        default=0.1, ge=0.0, le=2.0
    )

    # Context window: maximum number of tokens the model can
    # work with, including instructions, documents and responses.
    llm_context_length: int = Field(default=8192, gt=0)

    # Maximum number of new tokens generated in a response.
    llm_max_tokens: int = Field(default=512, gt=0)

    # Allow additional time for model loading and text generation.
    llm_timeout: float = Field(default=120.0, gt=0)

    # Disable thinking output for routine policy questions.
    llm_thinking: bool = False

    # Configure Pydantic to load values from the backend's .env file.
    # Environment variables take precedence over .env values and defaults.
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
    )


# Instantiate Settings to load and validate configuration when imported.
# Other modules can reuse this centralized settings object.
settings = Settings()