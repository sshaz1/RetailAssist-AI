"""
Communicates with the locally hosted generative language model
through Ollama.

- Constructs chat requests.
- Applies configurable generation parameters.
- Extracts and validates generated responses.
- Handles connection failures and invalid responses.

This service provides the text generation foundation for RAG
and future AI agent functionality.
"""

# Literal restricts a type to specific permitted values.
# TypedDict defines the expected structure of a dictionary
# for static type checking.
from typing import Literal, TypedDict

import httpx

from app.config import settings


class LLMError(RuntimeError):
    """Raised when LLM response generation fails."""


class ChatMessage(TypedDict):
    """
    Defines the structure of a message sent to the LLM.

    System: Instructions that define assistant behaviour.
    User: The employee's question or request.
    Assistant: A previous response from the model.
    """

    role: Literal["system", "user", "assistant"]
    content: str


def generate_response(messages: list[ChatMessage]) -> str:
    """Send conversation messages to Ollama and return its answer."""

    # Avoid unnecessary API requests for missing or blank messages.
    if not messages:
        raise LLMError("At least one message is required.")

    if any(not message["content"].strip() for message in messages):
        raise LLMError("Messages cannot contain empty content.")

    # rstrip removes trailing slashes, preventing a double slash
    # when appending the chat endpoint to the configured base URL.
    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"

    # Construct the request body expected by Ollama.
    payload = {
        "model": settings.llm_model,
        "messages": messages,

        # Wait for the complete response instead of receiving
        # individual pieces of generated text.
        "stream": False,

        "think": settings.llm_thinking,

        # Runtime parameters controlling model generation.
        "options": {
            "temperature": settings.llm_temperature,
            "num_ctx": settings.llm_context_length,
            "num_predict": settings.llm_max_tokens,
        },
    }

    try:
        response = httpx.post(
            url,
            json=payload,
            timeout=settings.llm_timeout,
            trust_env=False,
        )

        # Convert unsuccessful HTTP responses into exceptions.
        response.raise_for_status()

    except httpx.HTTPError as exc:
        raise LLMError(
            "Unable to generate a response through Ollama."
        ) from exc

    try:
        data = response.json()

    except ValueError as exc:
        raise LLMError(
            "Ollama returned invalid JSON."
        ) from exc

    return validate_response(data)


def validate_response(data: object) -> str:
    """Verify that Ollama returned a complete, usable answer."""

    if not isinstance(data, dict):
        raise LLMError("Invalid LLM response.")

    # With streaming disabled, Ollama should return a completed
    # response rather than a partially generated message.
    if data.get("done") is not True:
        raise LLMError("Ollama returned an incomplete response.")

    # A length-based termination indicates that generation
    # reached its token limit. Reject potentially truncated answers.
    if data.get("done_reason") == "length":
        raise LLMError("LLM response exceeded the token limit.")

    message = data.get("message")

    if not isinstance(message, dict):
        raise LLMError("Missing assistant message.")

    content = message.get("content")

    if not isinstance(content, str) or not content.strip():
        raise LLMError("Ollama returned an empty response.")

    # Remove unnecessary whitespace from the generated answer.
    return content.strip()