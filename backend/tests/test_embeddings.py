"""
Unit tests for the local embedding service.

Verifies HTTP request construction, batching, embedding validation
and error handling without requiring Ollama or a running AI model.
"""

from unittest.mock import Mock, patch

import httpx
import pytest

from app.services.embeddings import (
    EMBEDDING_MODEL,
    EMBEDDING_DIMENSIONS,
    EMBEDDING_BATCH_SIZE,
    OLLAMA_EMBED_URL,
    EmbeddingError,
    EmbeddingUnavailableError,
    generate_embeddings,
    generate_embedding,
)


# An artificial but structurally valid embedding.
# The model does not need to run during unit tests.
VALID_VECTOR = [0.01] * EMBEDDING_DIMENSIONS


def mock_response(vectors):
    """Construct a simulated successful Ollama response."""

    response = Mock()

    response.json.return_value = {
        "model": EMBEDDING_MODEL,
        "embeddings": vectors,
    }

    return response


def test_generate_embeddings():
    """Verify the request and returned embeddings."""

    texts = [
        "Customers can return eligible items.",
        "Refunds use the original payment method.",
    ]

    with patch(
        "app.services.embeddings.httpx.post"
    ) as post:

        post.return_value = mock_response(
            [VALID_VECTOR, VALID_VECTOR]
        )

        embeddings = generate_embeddings(texts)

        assert len(embeddings) == 2
        assert len(embeddings[0]) == EMBEDDING_DIMENSIONS

        # Inspect the arguments passed to the mocked HTTP function.
        post.assert_called_once()

        assert post.call_args.args[0] == OLLAMA_EMBED_URL

        payload = post.call_args.kwargs["json"]

        assert payload["model"] == EMBEDDING_MODEL
        assert payload["input"] == texts
        assert payload["truncate"] is False


def test_generate_single_embedding():
    """Verify the single-text convenience function."""

    with patch(
        "app.services.embeddings.httpx.post"
    ) as post:

        post.return_value = mock_response([VALID_VECTOR])

        embedding = generate_embedding("Return policy.")

        assert embedding == VALID_VECTOR


def test_embedding_batching():
    """Verify large inputs are divided into multiple requests."""

    texts = ["Policy text"] * (EMBEDDING_BATCH_SIZE + 1)

    with patch(
        "app.services.embeddings.httpx.post"
    ) as post:

        # side_effect provides a different mock response
        # for each successive call.
        post.side_effect = [
            mock_response(
                [VALID_VECTOR] * EMBEDDING_BATCH_SIZE
            ),
            mock_response([VALID_VECTOR]),
        ]

        embeddings = generate_embeddings(texts)

        assert len(embeddings) == len(texts)
        assert post.call_count == 2

        first_call = post.call_args_list[0]
        second_call = post.call_args_list[1]

        assert len(
            first_call.kwargs["json"]["input"]
        ) == EMBEDDING_BATCH_SIZE

        assert len(
            second_call.kwargs["json"]["input"]
        ) == 1


def test_empty_input():
    """Avoid contacting Ollama when there are no passages."""

    with patch(
        "app.services.embeddings.httpx.post"
    ) as post:

        assert generate_embeddings([]) == []

        post.assert_not_called()


def test_blank_input():
    """Reject passages containing only whitespace."""

    with pytest.raises(EmbeddingError, match="empty text"):
        generate_embeddings(["   "])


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
            "embedding request timed out",
        ),
    ],
)
def test_ollama_connection_failure(error, expected_message):
    """Verify unavailable Ollama errors provide helpful messages."""

    with patch("app.services.embeddings.httpx.post") as post:

        post.side_effect = error

        with pytest.raises(
            EmbeddingUnavailableError,
            match=expected_message,
        ):
            generate_embedding("Return policy.")


def test_invalid_json_response():
    """Reject responses containing invalid JSON."""

    with patch(
        "app.services.embeddings.httpx.post"
    ) as post:

        response = Mock()
        response.json.side_effect = ValueError("Invalid JSON")

        post.return_value = response

        with pytest.raises(EmbeddingError, match="invalid JSON"):
            generate_embedding("Return policy.")


@pytest.mark.parametrize(
    "vectors",
    [
        # Incorrect number of embeddings.
        [],

        # Incorrect dimensions.
        [[0.1, 0.2, 0.3]],

        # Non-numerical values.
        [["invalid"] * EMBEDDING_DIMENSIONS],

        # Zero vector.
        [[0.0] * EMBEDDING_DIMENSIONS],

        # Non-finite values.
        [[float("nan")] * EMBEDDING_DIMENSIONS],
    ],
)
def test_invalid_embeddings(vectors):
    """Reject embeddings that cannot be safely stored or searched."""

    with patch(
        "app.services.embeddings.httpx.post"
    ) as post:

        post.return_value = mock_response(vectors)

        with pytest.raises(EmbeddingError):
            generate_embedding("Return policy.")