"""
Communicates with the locally hosted generative language model
through Ollama.

- Constructs chat requests.
- Applies configurable generation parameters.
- Extracts and validates generated responses.
- Handles connection failures and invalid responses.
- Supports structured JSON output and Pydantic validation.

This service provides the text generation foundation for RAG
and future AI agent functionality.
"""

# Literal restricts a type to specific permitted values.
# TypedDict defines the expected structure of a dictionary
# for static type checking.
from typing import Any, Literal, TypedDict, TypeVar

import httpx

from pydantic import BaseModel, ValidationError

from app.config import settings


class LLMError(RuntimeError):
    """Raised when LLM response generation fails."""

class LLMUnavailableError(LLMError):
    """Raised when the Ollama generation service is unreachable or times out."""


class ChatMessage(TypedDict):
    """
    Defines the structure of a message sent to the LLM.

    System: Instructions that define assistant behaviour.
    User: The employee's question or request.
    Assistant: A previous response from the model.
    """

    role: Literal["system", "user", "assistant"]
    content: str

"""
messages: list[ChatMessage]-Accepts a list of conversation messages to send to Ollama.

*-Requires all parameters after it to be passed using their names. 
example: generate_response(messages, response_schema=my_schema)

response_schema: dict[str, Any]-Defines the expected structure of the AI's response.
A dictionary with string keys and values of any type.

| None=None-Allows the schema to be a dictionary or None.
=None-Assigns None as the default value when the argument is omitted.

-> str	Indicates that the function returns a string.
"""
def generate_response(messages: list[ChatMessage],*,
    response_schema: dict[str, Any] | None = None,) -> str:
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
    payload: dict[str, Any] = {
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

    # When a JSON schema is provided, instruct Ollama to
    # generate output matching that structure.
    if response_schema is not None:
        payload["format"] = response_schema

    try:
        response = httpx.post(
            url,
            json=payload,
            timeout=settings.llm_timeout,
            trust_env=False,
        )

        # Convert unsuccessful HTTP responses into exceptions.
        response.raise_for_status()

    except (httpx.ConnectError, httpx.ConnectTimeout) as exc:

        raise LLMUnavailableError(
            "Unable to connect to the local AI server. "
            "Please ensure Ollama is running and try again."
        ) from exc

    except httpx.TimeoutException as exc:

        raise LLMUnavailableError(
            "The AI response took too long to generate. "
            "Ollama may be busy. Please try again."
        ) from exc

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

# A generic type variable representing any Pydantic model.
# The caller determines which response schema is used.
ResponseModel = TypeVar(
    "ResponseModel",
    bound=BaseModel, #type must be BaseModel or a class inheriting from it.
)

def generate_structured_response(
    messages: list[ChatMessage],
    response_model: type[ResponseModel],
) -> ResponseModel:
    """
    Generate a structured AI response and validate it against
    the supplied Pydantic model.
    """

    # Convert the Python Pydantic model into a JSON Schema
    # that Ollama can use to constrain its generated output.
    schema = response_model.model_json_schema()

    # Reuse the existing HTTP communication and error handling.
    raw_response = generate_response(
        messages,
        response_schema=schema,
    )

    try:
        # Parse the generated JSON and create a validated
        # instance of the requested Pydantic model.
        return response_model.model_validate_json(raw_response)

    except ValidationError as exc:
        raise LLMError(
            "LLM returned an invalid structured response."
        ) from exc