"""
Unit tests for the local LLM service.

Verifies request construction, configuration usage, response
validation and error handling without requiring a running
Ollama server or AI model.
"""

from unittest.mock import Mock, patch

import httpx
import pytest

from app.config import settings
from app.services.llm import (
    ChatMessage,
    LLMError,
    LLMUnavailableError,
    generate_response,
    generate_structured_response,
)
from app.schemas.assistant import RAGAnswer

from app.services.llm import generate_structured_response


MESSAGES: list[ChatMessage] = [
    {
        "role": "system",
        "content": "You are a retail support assistant.",
    },
    {
        "role": "user",
        "content": "What is a support ticket?",
    },
]


def mock_response(content: str):
    """Construct a simulated successful Ollama response."""

    response = Mock()

    response.json.return_value = {
        "model": settings.llm_model,
        "message": {
            "role": "assistant",
            "content": content,
        },
        "done": True,
        "done_reason": "stop",
    }

    return response


def test_generate_response():
    """Verify successful response generation."""

    with patch("app.services.llm.httpx.post") as post:

        post.return_value = mock_response(
            "A support ticket records an employee issue."
        )

        answer = generate_response(MESSAGES)

        assert answer == (
            "A support ticket records an employee issue."
        )

        post.assert_called_once()

        # Verify that the service uses centralized configuration.
        expected_url = (
            f"{settings.ollama_base_url.rstrip('/')}/api/chat"
        )

        assert post.call_args.args[0] == expected_url

        payload = post.call_args.kwargs["json"]

        assert payload["model"] == settings.llm_model
        assert payload["messages"] == MESSAGES
        assert payload["stream"] is False
        assert payload["think"] == settings.llm_thinking

        assert payload["options"] == {
            "temperature": settings.llm_temperature,
            "num_ctx": settings.llm_context_length,
            "num_predict": settings.llm_max_tokens,
        }

        assert (
            post.call_args.kwargs["timeout"]
            == settings.llm_timeout
        )

        assert post.call_args.kwargs["trust_env"] is False


def test_custom_configuration(monkeypatch):
    """Verify that configuration changes affect API requests."""

    # Temporarily replace settings during this test.
    # Pytest restores the original values after the test ends.
    monkeypatch.setattr(settings, "llm_temperature", 0.3)
    monkeypatch.setattr(settings, "llm_context_length", 4096)

    with patch("app.services.llm.httpx.post") as post:

        post.return_value = mock_response("Example answer.")

        generate_response(MESSAGES)

        options = post.call_args.kwargs["json"]["options"]

        assert options["temperature"] == 0.3
        assert options["num_ctx"] == 4096


def test_empty_messages():
    """Reject requests without conversation messages."""

    with patch("app.services.llm.httpx.post") as post:

        with pytest.raises(LLMError, match="At least one"):
            generate_response([])

        post.assert_not_called()


def test_blank_message():
    """Reject messages containing only whitespace."""

    with pytest.raises(LLMError, match="empty content"):
        generate_response([
            {"role": "user", "content": "   "}
        ])


@pytest.mark.parametrize(
    "error, expected_message",
    [
        (
            httpx.ConnectError("Connection refused"),
            "Please ensure Ollama is running",
        ),
        (
            httpx.ConnectTimeout("Connection timed out"),
            "Please ensure Ollama is running",
        ),
        (
            httpx.ReadTimeout("Request timed out"),
            "took too long to generate",
        ),
    ],
)
def test_ollama_connection_failure(error, expected_message):
    """Verify unavailable LLM errors provide helpful messages."""

    with patch("app.services.llm.httpx.post") as post:

        post.side_effect = error

        with pytest.raises(
            LLMUnavailableError,
            match=expected_message,
        ):
            generate_response(MESSAGES)


def test_http_error():
    """Handle unsuccessful HTTP responses from Ollama."""

    with patch("app.services.llm.httpx.post") as post:

        request = httpx.Request(
            "POST",
            "http://localhost:11434/api/chat",
        )

        post.return_value = httpx.Response(
            500,
            request=request,
        )

        with pytest.raises(LLMError):
            generate_response(MESSAGES)


def test_invalid_json():
    """Reject responses that cannot be decoded as JSON."""

    with patch("app.services.llm.httpx.post") as post:

        response = Mock()
        response.json.side_effect = ValueError("Invalid JSON")

        post.return_value = response

        with pytest.raises(LLMError, match="invalid JSON"):
            generate_response(MESSAGES)


@pytest.mark.parametrize(
    "data",
    [
        # Incorrect response type.
        [],

        # Missing assistant message.
        {"done": True},

        # Incomplete generation.
        {
            "done": False,
            "message": {"content": "Partial answer"},
        },

        # Generation stopped at the token limit.
        {
            "done": True,
            "done_reason": "length",
            "message": {"content": "Truncated answer"},
        },

        # Missing response content.
        {
            "done": True,
            "message": {},
        },

        # Empty response content.
        {
            "done": True,
            "message": {"content": "   "},
        },

        # Invalid response content type.
        {
            "done": True,
            "message": {"content": 123},
        },
    ],
)
def test_invalid_responses(data):
    """Reject incomplete, malformed or unusable AI responses."""

    with patch("app.services.llm.httpx.post") as post:

        response = Mock()
        response.json.return_value = data

        post.return_value = response

        with pytest.raises(LLMError):
            generate_response(MESSAGES)


def test_response_whitespace():
    """Remove unnecessary whitespace from an answer."""

    with patch("app.services.llm.httpx.post") as post:

        post.return_value = mock_response(
            "  Example answer.  \n"
        )

        assert generate_response(MESSAGES) == "Example answer."

def test_generate_structured_response():
    """Verify JSON Schema submission and response validation."""

    expected = RAGAnswer(
        status="answered",
        answer="Products can be returned within 30 days.",
        citation_ids=[1],
    )

    with patch("app.services.llm.httpx.post") as post:

        # model_dump_json converts the Pydantic object into
        # a JSON string, simulating the LLM's generated output.
        post.return_value = mock_response(
            expected.model_dump_json()
        )

        result = generate_structured_response(
            MESSAGES,
            RAGAnswer,
        )

        # The returned value is a validated Pydantic object,
        # not an ordinary JSON string or dictionary.
        assert isinstance(result, RAGAnswer)
        assert result == expected

        payload = post.call_args.kwargs["json"]

        assert payload["format"] == RAGAnswer.model_json_schema()


@pytest.mark.parametrize(
    "content",
    [
        # Ordinary text instead of valid JSON.
        "This is not JSON.",

        # Valid JSON, but an invalid response structure.
        '{"status": "answered"}',

        # Correct structure, but inconsistent field values.
        """
        {
            "status": "answered",
            "answer": "Example answer.",
            "citation_ids": []
        }
        """,
    ],
)
def test_invalid_structured_response(content):
    """Reject invalid structured output from the LLM."""

    with patch("app.services.llm.httpx.post") as post:

        post.return_value = mock_response(content)

        with pytest.raises(
            LLMError,
            match="invalid structured response",
        ):
            generate_structured_response(
                MESSAGES,
                RAGAnswer,
            )