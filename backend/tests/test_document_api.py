"""
Integration tests for the knowledge base REST API.

- Verifies uploads, listing, previews and semantic search.
- Tests duplicate detection and input validation.
- Verifies document deletion and cascading chunk removal.

Uses real PostgreSQL operations with mocked Ollama embeddings.
"""

import pytest

from sqlalchemy import select, func

from app.models.document import (
    DocumentChunk,
    EMBEDDING_DIMENSIONS,
)

from app.services.embeddings import EmbeddingError

from app.services.document_processing import MAX_DOCUMENT_BYTES


DOCUMENTS_URL = "/api/documents"


def make_vector(first, second):
    """Generate a controlled 1024-dimensional vector."""

    return [
        first,
        second,
        *([0.0] * (EMBEDDING_DIMENSIONS - 2)),
    ]


# autouse=True automatically applies this fixture to every
# test in this file, preventing accidental real Ollama requests.
@pytest.fixture(autouse=True)
def mock_models(monkeypatch):
    """Replace document and query embedding generation."""

    def fake_embeddings(texts):

        return [
            make_vector(1.0, 0.0)
            if "return" in text.lower()
            else make_vector(0.0, 1.0)
            for text in texts
        ]

    monkeypatch.setattr(
        "app.services.document_ingestion.generate_embeddings",
        fake_embeddings,
    )

    monkeypatch.setattr(
        "app.services.knowledge_search.generate_embedding",
        lambda query: make_vector(1.0, 0.0),
    )


def upload_file(client, filename, data):
    """Send a multipart file upload request."""

    # Unlike json=, files= constructs a multipart/form-data request.
    # The tuple contains the filename, contents and MIME type.
    return client.post(
        DOCUMENTS_URL,
        files={
            "file": (filename, data, "text/plain"),
        },
    )


def create_test_document(
    client,
    filename="returns.txt",
    data=b"Customers can return items within 30 days.",
):
    """Upload a valid test document and return its metadata."""

    response = upload_file(client, filename, data)

    assert response.status_code == 201

    return response.json()


def test_upload_and_retrieve_document(api_client):
    """Verify document creation, retrieval and preview."""

    document = create_test_document(api_client)

    assert document["id"] > 0
    assert document["filename"] == "returns.txt"
    assert document["file_type"] == "txt"
    assert document["status"] == "Ready"
    assert len(document["content_hash"]) == 64

    document_id = document["id"]

    response = api_client.get(
        f"{DOCUMENTS_URL}/{document_id}"
    )

    assert response.status_code == 200
    assert response.json() == document

    response = api_client.get(
        f"{DOCUMENTS_URL}/{document_id}/chunks"
    )

    assert response.status_code == 200

    chunks = response.json()

    assert len(chunks) == 1

    assert chunks[0]["content"] == (
        "Customers can return items within 30 days."
    )

    # Embeddings should remain internal to the application.
    assert "embedding" not in chunks[0]


def test_duplicate_upload(api_client):
    """Reject identical contents even with a different filename."""

    create_test_document(api_client)

    response = upload_file(
        api_client,
        "returns-copy.txt",
        b"Customers can return items within 30 days.",
    )

    assert response.status_code == 409

    response = api_client.get(DOCUMENTS_URL)

    assert len(response.json()) == 1


def test_document_pagination(api_client):
    """Verify document ordering and pagination."""

    first = create_test_document(
        api_client,
        "first.txt",
        b"First policy.",
    )

    second = create_test_document(
        api_client,
        "second.txt",
        b"Second policy.",
    )

    response = api_client.get(
        DOCUMENTS_URL,
        params={"limit": 1, "offset": 0},
    )

    assert response.status_code == 200
    assert response.json()[0]["id"] == second["id"]

    response = api_client.get(
        DOCUMENTS_URL,
        params={"limit": 1, "offset": 1},
    )

    assert response.json()[0]["id"] == first["id"]


def test_chunk_pagination(api_client):
    """Verify individual document passages can be paginated."""

    document = create_test_document(
        api_client,
        "long-policy.txt",
        b"policy " * 181,
    )

    url = f"{DOCUMENTS_URL}/{document['id']}/chunks"

    response = api_client.get(
        url,
        params={"limit": 1, "offset": 0},
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["chunk_index"] == 0

    response = api_client.get(
        url,
        params={"limit": 1, "offset": 1},
    )

    assert len(response.json()) == 1
    assert response.json()[0]["chunk_index"] == 1


def test_semantic_search(api_client):
    """Verify semantic ranking and similarity thresholds."""

    create_test_document(api_client)

    create_test_document(
        api_client,
        "passwords.txt",
        b"Contact IT support to reset your password.",
    )

    response = api_client.get(
        f"{DOCUMENTS_URL}/search",
        params={
            "query": "How can I return an item?",
            "limit": 2,
        },
    )

    assert response.status_code == 200

    results = response.json()

    assert len(results) == 2
    assert results[0]["filename"] == "returns.txt"
    assert results[0]["similarity"] == pytest.approx(1.0)
    assert results[1]["similarity"] == pytest.approx(0.0)

    # A threshold should exclude the unrelated password policy.
    response = api_client.get(
        f"{DOCUMENTS_URL}/search",
        params={
            "query": "How can I return an item?",
            "min_similarity": 0.8,
        },
    )

    assert response.status_code == 200
    assert len(response.json()) == 1


def test_delete_document(api_client, test_db_session):
    """Verify deletion removes the document and its stored chunks."""

    document = create_test_document(api_client)

    document_id = document["id"]

    response = api_client.delete(
        f"{DOCUMENTS_URL}/{document_id}"
    )

    assert response.status_code == 204
    assert response.content == b""

    response = api_client.get(
        f"{DOCUMENTS_URL}/{document_id}"
    )

    assert response.status_code == 404

    # Query PostgreSQL directly to verify cascade deletion.
    chunk_count = test_db_session.scalar(
        select(func.count())
        .select_from(DocumentChunk)
        .where(DocumentChunk.document_id == document_id)
    )

    assert chunk_count == 0


def test_failed_text_extraction(api_client):
    """Verify document processing failures are recorded."""

    response = upload_file(
        api_client,
        "blank.txt",
        b"   \n  ",
    )

    assert response.status_code == 201

    document = response.json()

    assert document["status"] == "Failed"
    assert document["error_message"] is not None


def test_failed_embedding_generation(api_client, monkeypatch):
    """Verify failed ingestion when Ollama is unavailable."""

    def fail_embeddings(texts):
        raise EmbeddingError("Ollama is unavailable.")

    monkeypatch.setattr(
        "app.services.document_ingestion.generate_embeddings",
        fail_embeddings,
    )

    response = upload_file(
        api_client,
        "policy.txt",
        b"Company policy.",
    )

    assert response.status_code == 201
    assert response.json()["status"] == "Failed"
    assert response.json()["error_message"] is not None


def test_search_ollama_unavailable(api_client, monkeypatch):
    """Return HTTP 503 when query embedding generation fails."""

    def fail_embedding(query):
        raise EmbeddingError("Ollama is unavailable.")

    monkeypatch.setattr(
        "app.services.knowledge_search.generate_embedding",
        fail_embedding,
    )

    response = api_client.get(
        f"{DOCUMENTS_URL}/search",
        params={"query": "Return policy"},
    )

    assert response.status_code == 503


def test_document_not_found(api_client):
    """Return HTTP 404 for nonexistent documents."""

    document_id = 2_000_000_000

    assert api_client.get(
        f"{DOCUMENTS_URL}/{document_id}"
    ).status_code == 404

    assert api_client.get(
        f"{DOCUMENTS_URL}/{document_id}/chunks"
    ).status_code == 404

    assert api_client.delete(
        f"{DOCUMENTS_URL}/{document_id}"
    ).status_code == 404


@pytest.mark.parametrize(
    "filename, data",
    [
        ("unsupported.exe", b"Example"),
        ("empty.txt", b""),
        ("invalid.pdf", b"Not a real PDF"),
    ],
)
def test_invalid_upload(api_client, filename, data):
    """Reject unsupported and invalid documents."""

    response = upload_file(
        api_client,
        filename,
        data,
    )

    assert response.status_code == 400


def test_oversized_upload(api_client):
    """Reject uploads exceeding the configured file size limit."""

    response = upload_file(
        api_client,
        "large.txt",
        b"a" * (MAX_DOCUMENT_BYTES + 1),
    )

    assert response.status_code == 413


@pytest.mark.parametrize(
    "params",
    [
        {"query": "   "},
        {"query": "Return policy", "limit": 21},
        {"query": "Return policy", "min_similarity": 2},
    ],
)
def test_invalid_search_parameters(api_client, params):
    """Reject invalid semantic search requests."""

    response = api_client.get(
        f"{DOCUMENTS_URL}/search",
        params=params,
    )

    assert response.status_code == 422


def test_missing_upload_file(api_client):
    """Reject an upload request without an attached file."""

    response = api_client.post(DOCUMENTS_URL)

    assert response.status_code == 422