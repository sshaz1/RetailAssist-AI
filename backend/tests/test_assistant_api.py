"""
API integration tests for the AI assistant.

- Verifies successful answers and resolved citations.
- Validates incoming employee messages.
- Tests insufficient-information responses.
- Verifies HTTP error handling for unavailable AI services,
  invalid responses and database failures.

The shared API client uses the isolated PostgreSQL test
database, while AI generation is mocked.
"""

from unittest.mock import patch

import pytest

from sqlalchemy.exc import SQLAlchemyError

from app.schemas.assistant import (
    RAGCitation,
    RAGResponse,
)

from app.services.embeddings import (
    EmbeddingError,
    EmbeddingUnavailableError,
)

from app.services.llm import (
    LLMError,
    LLMUnavailableError,
)

from app.services.rag import (
    INSUFFICIENT_INFORMATION_MESSAGE,
    RAGError,
)


ASSISTANT_URL = "/api/assistant/message"


@pytest.fixture
def answered_response():
    """Create a simulated successful RAG response."""

    return RAGResponse(
        status="answered",
        answer="Eligible products can be returned within 30 days.",
        citations=[
            RAGCitation(
                source_id=1,
                chunk_id=14,
                document_id=9,
                filename="return-policy.txt",
                chunk_index=0,
                page_number=None,
                content=(
                    "Customers can return eligible products "
                    "within 30 days of purchase."
                ),
                similarity=0.74,
            )
        ],
    )


def test_answer_question(
    api_client,
    test_db_session,
    answered_response,
):
    """Verify successful requests return answers and citations."""

    question = "What is the return policy?"

    # Patch the function where the API module uses it,
    # allowing us to test the endpoint without running the LLM.
    with patch(
        "app.api.assistant.answer_question"
    ) as answer:

        answer.return_value = answered_response

        response = api_client.post(
            ASSISTANT_URL,
            json={"message": question},
        )

        assert response.status_code == 200

        # Verify that FastAPI supplied the shared test database
        # session and the validated employee question.
        answer.assert_called_once_with(
            test_db_session,
            question,
        )

        data = response.json()

        assert data["status"] == "answered"
        assert data["answer"] == answered_response.answer
        assert len(data["citations"]) == 1

        citation = data["citations"][0]

        assert citation["source_id"] == 1
        assert citation["chunk_id"] == 14
        assert citation["document_id"] == 9
        assert citation["filename"] == "return-policy.txt"
        assert citation["similarity"] == 0.74


def test_insufficient_information(api_client):
    """Verify insufficient information is a successful API response."""

    with patch(
        "app.api.assistant.answer_question"
    ) as answer:

        answer.return_value = RAGResponse(
            status="insufficient_information",
            answer=INSUFFICIENT_INFORMATION_MESSAGE,
            citations=[],
        )

        response = api_client.post(
            ASSISTANT_URL,
            json={
                "message": "How many paid vacation days do I receive?"
            },
        )

        assert response.status_code == 200

        data = response.json()

        assert data["status"] == "insufficient_information"
        assert data["answer"] == INSUFFICIENT_INFORMATION_MESSAGE
        assert data["citations"] == []


@pytest.mark.parametrize(
    "payload",
    [
        # Missing required message.
        {},

        # Empty or whitespace-only messages.
        {"message": ""},
        {"message": "   "},

        # Exceeds the 500-character limit.
        {"message": "a" * 501},

        # Incorrect data types.
        {"message": 123},
        {"message": None},

        # Unexpected request field.
        {"message": "Return policy?", "unexpected": True},
    ],
)
def test_invalid_message(api_client, payload):
    """Reject invalid messages before calling the RAG service."""

    with patch(
        "app.api.assistant.answer_question"
    ) as answer:

        response = api_client.post(
            ASSISTANT_URL,
            json=payload,
        )

        assert response.status_code == 422

        # Pydantic validation should prevent invalid messages
        # from reaching retrieval or generation.
        answer.assert_not_called()


@pytest.mark.parametrize(
    "error, expected_status, expected_detail",
    [
        (
            EmbeddingUnavailableError(
                "Please ensure Ollama is running and try again."
            ),
            503,
            "Please ensure Ollama is running and try again.",
        ),
        (
            LLMUnavailableError(
                "The AI response took too long to generate."
            ),
            503,
            "The AI response took too long to generate.",
        ),
        (
            EmbeddingError("Invalid embedding dimensions."),
            502,
            (
                "The AI assistant could not generate a valid "
                "response. Please try again."
            ),
        ),
        (
            LLMError("Invalid structured response."),
            502,
            (
                "The AI assistant could not generate a valid "
                "response. Please try again."
            ),
        ),
        (
            RAGError("LLM referenced an unknown source: 999."),
            502,
            (
                "The AI assistant could not generate a valid "
                "response. Please try again."
            ),
        ),
    ],
)
def test_ai_service_failures(
    api_client,
    error,
    expected_status,
    expected_detail,
):
    """Verify AI failures produce appropriate HTTP responses."""

    with patch(
        "app.api.assistant.answer_question"
    ) as answer:

        # side_effect makes the mocked function raise an
        # exception instead of returning its normal value.
        answer.side_effect = error

        response = api_client.post(
            ASSISTANT_URL,
            json={"message": "What is the return policy?"},
        )

        assert response.status_code == expected_status
        assert response.json()["detail"] == expected_detail


def test_database_failure(api_client):
    """Return a safe error message when database operations fail."""

    with patch(
        "app.api.assistant.answer_question"
    ) as answer:

        answer.side_effect = SQLAlchemyError(
            "Internal database failure."
        )

        response = api_client.post(
            ASSISTANT_URL,
            json={"message": "What is the return policy?"},
        )

        assert response.status_code == 500

        assert response.json()["detail"] == (
            "The assistant could not access the knowledge "
            "base. Please try again."
        )