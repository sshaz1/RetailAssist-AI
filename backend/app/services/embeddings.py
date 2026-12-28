"""
Generates text embeddings using the local Ollama API.

- Communicates with the Qwen3 embedding model.
- Processes text in batches.
- Validates returned embedding dimensions and values.
- Handles connection failures and invalid responses.

The generated embeddings will be stored in PostgreSQL
and used for semantic similarity searches.
"""

import math

import httpx

from app.models.document import EMBEDDING_DIMENSIONS


# Connect only to our locally running Ollama server.
OLLAMA_EMBED_URL = "http://127.0.0.1:11434/api/embed"

EMBEDDING_MODEL = "qwen3-embedding:0.6b"

EMBEDDING_BATCH_SIZE = 16

REQUEST_TIMEOUT = 60.0


class EmbeddingError(RuntimeError):
    """Raised when embedding generation fails."""

class EmbeddingUnavailableError(EmbeddingError):
    """Raised when the Ollama embedding service is unreachable or times out."""


def generate_embeddings(
    texts: list[str],
) -> list[list[float]]:
    """Generate one embedding for each supplied text passage."""

    # No input means no API request is necessary.
    if not texts:
        return []

    if any(not text.strip() for text in texts):
        raise EmbeddingError("Cannot embed empty text.")

    embeddings: list[list[float]] = []

    # range(start, stop, step) advances by the batch size.
    # This prevents sending an entire large document in one request.
    for start in range(0, len(texts), EMBEDDING_BATCH_SIZE):

        batch = texts[start:start + EMBEDDING_BATCH_SIZE]

        batch_embeddings = embed_batch(batch)

        # extend() adds every element from another list.
        # Unlike append(), it does not create a nested batch list.
        embeddings.extend(batch_embeddings)

    return embeddings


def embed_batch(
    texts: list[str],
) -> list[list[float]]:
    """Send a batch of text passages to Ollama."""

    try:

        response = httpx.post(
            OLLAMA_EMBED_URL,

            # httpx automatically converts this dictionary to JSON.
            json={
                "model": EMBEDDING_MODEL,
                "input": texts,

                # Reject inputs exceeding the model's context
                # limit instead of silently removing text.
                "truncate": False,
            },

            timeout=REQUEST_TIMEOUT,

            # Ignore system proxy settings because this request
            # should communicate directly with the local server.
            trust_env=False,
        )

        # Raise an exception for unsuccessful HTTP responses.
        response.raise_for_status()

    except (httpx.ConnectError, httpx.ConnectTimeout) as exc:

        # Ollama may not be running or its server may be unreachable.
        raise EmbeddingUnavailableError(
            "Unable to generate embeddings through Ollama. "
            "Cannot connect to the local AI server. "
            "Please ensure Ollama is running and try again."
        ) from exc

    except httpx.TimeoutException as exc:

        # The request timed out while communicating with Ollama.
        raise EmbeddingUnavailableError(
            "The Ollama embedding request timed out. "
            "The model may be busy or taking too long to respond. "
            "Please try again."
        ) from exc

    except httpx.HTTPError as exc:

        # Handle other HTTP failures, such as server errors.
        raise EmbeddingError(
            "Unable to generate embeddings through Ollama."
        ) from exc

        # Parse the JSON response returned by Ollama into a Python
    # object before validating the generated embeddings.
    try:
        data = response.json()

    except ValueError as exc:
        raise EmbeddingError(
            "Ollama returned invalid JSON."
        ) from exc

    # Validate the number, dimensions and numerical values
    # of the returned embeddings.
    return validate_embeddings(data, len(texts))


def validate_embeddings(
    data: object,
    expected_count: int,
) -> list[list[float]]:
    """Verify the structure and contents of Ollama's response."""

    if not isinstance(data, dict):
        raise EmbeddingError("Invalid embedding response.")

    vectors = data.get("embeddings")

    # Every submitted passage must have exactly one embedding.
    if not isinstance(vectors, list):
        raise EmbeddingError("Missing embeddings.")

    if len(vectors) != expected_count:
        raise EmbeddingError(
            "Unexpected number of embeddings."
        )

    validated: list[list[float]] = []

    for vector in vectors:

        # Verify the vector matches our PostgreSQL column.
        if (
            not isinstance(vector, list)
            or len(vector) != EMBEDDING_DIMENSIONS
        ):
            raise EmbeddingError(
                f"Expected {EMBEDDING_DIMENSIONS} dimensions."
            )

        # Reject non-numerical and non-finite values,
        # including NaN (Not a Number) and infinity.
        if not all(
            type(value) in (int, float)
            and math.isfinite(value)
            for value in vector
        ):
            raise EmbeddingError(
                "Embedding contains invalid numerical values."
            )

        # Cosine similarity requires nonzero vectors.
        if not any(vector):
            raise EmbeddingError(
                "Embedding cannot be a zero vector."
            )

        validated.append(
            [float(value) for value in vector]
        )

    return validated


def generate_embedding(text: str) -> list[float]:
    """Generate a single embedding."""

    # Reuse the batch function instead of duplicating HTTP logic.
    return generate_embeddings([text])[0]