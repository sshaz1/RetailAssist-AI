"""
Integration tests for the document ingestion workflow.

Uses a real PostgreSQL test database with mocked embedding
generation to verify document storage, duplicate detection,
vector persistence and failed processing states.
"""

import pytest

from sqlalchemy import select

from app.models.document import (
    Document,
    DocumentChunk,
    EMBEDDING_DIMENSIONS,
)

from app.services.embeddings import EmbeddingError

from app.services.document_processing import (
    DocumentValidationError,
)

from app.services.document_ingestion import (
    DuplicateDocumentError,
    ingest_document,
)


@pytest.fixture
def mock_embeddings(monkeypatch):
    """Replace Ollama with predictable test embeddings."""

    def fake_generate_embeddings(texts):

        # Generate a valid vector for every supplied passage.
        return [
            [0.01] * EMBEDDING_DIMENSIONS
            for _ in texts
        ]

    monkeypatch.setattr(
        "app.services.document_ingestion.generate_embeddings",
        fake_generate_embeddings,
    )


def test_successful_document_ingestion(
    test_db_session,
    mock_embeddings,
):
    """Verify documents, chunks and vectors are stored."""

    # 181 words should produce two overlapping chunks.
    data = ("policy " * 181).encode("utf-8")

    document = ingest_document(
        test_db_session,
        "employee-policy.txt",
        data,
    )

    assert document.id > 0
    assert document.filename == "employee-policy.txt"
    assert document.status == "Ready"
    assert document.size_bytes == len(data)
    assert document.error_message is None

    # Expire cached ORM objects so subsequent queries
    # retrieve database values again.
    test_db_session.expire_all()

    stored_document = test_db_session.get(
        Document,
        document.id,
    )

    assert stored_document.status == "Ready"

    chunks = test_db_session.scalars(
        select(DocumentChunk)
        .where(DocumentChunk.document_id == document.id)
        .order_by(DocumentChunk.chunk_index)
    ).all()

    assert len(chunks) == 2

    assert chunks[0].chunk_index == 0
    assert chunks[1].chunk_index == 1

    assert len(chunks[0].content.split()) == 150
    assert len(chunks[1].content.split()) == 61

    # Confirm real PostgreSQL vector storage.
    for chunk in chunks:

        assert len(chunk.embedding) == EMBEDDING_DIMENSIONS

        assert float(chunk.embedding[0]) == pytest.approx(0.01)


def test_duplicate_document(
    test_db_session,
    mock_embeddings,
):
    """Reject identical content even with a different filename."""

    data = b"Customers can return eligible items."

    ingest_document(
        test_db_session,
        "policy.txt",
        data,
    )

    with pytest.raises(DuplicateDocumentError):

        ingest_document(
            test_db_session,
            "policy-copy.txt",
            data,
        )

    documents = test_db_session.scalars(
        select(Document)
    ).all()

    assert len(documents) == 1


def test_same_filename_different_content(
    test_db_session,
    mock_embeddings,
):
    """Different file contents should not be considered duplicates."""

    first = ingest_document(
        test_db_session,
        "policy.txt",
        b"First policy.",
    )

    second = ingest_document(
        test_db_session,
        "policy.txt",
        b"Updated policy.",
    )

    assert first.id != second.id
    assert first.content_hash != second.content_hash


def test_invalid_document(test_db_session):
    """Invalid files should not create document records."""

    with pytest.raises(DocumentValidationError):

        ingest_document(
            test_db_session,
            "unsupported.exe",
            b"Example contents.",
        )

    documents = test_db_session.scalars(
        select(Document)
    ).all()

    assert len(documents) == 0


def test_failed_text_extraction(test_db_session):
    """Store Failed status when readable text cannot be extracted."""

    document = ingest_document(
        test_db_session,
        "blank.txt",
        b"   \n  ",
    )

    assert document.status == "Failed"
    assert document.error_message is not None

    chunks = test_db_session.scalars(
        select(DocumentChunk).where(
            DocumentChunk.document_id == document.id
        )
    ).all()

    assert len(chunks) == 0


def test_failed_embedding_generation(
    test_db_session,
    monkeypatch,
):
    """Store Failed status when Ollama cannot generate embeddings."""

    def fail_embeddings(texts):
        raise EmbeddingError("Ollama is unavailable.")

    monkeypatch.setattr(
        "app.services.document_ingestion.generate_embeddings",
        fail_embeddings,
    )

    document = ingest_document(
        test_db_session,
        "policy.txt",
        b"Employees must follow company policies.",
    )

    assert document.status == "Failed"
    assert document.error_message == "Ollama is unavailable."

    chunks = test_db_session.scalars(
        select(DocumentChunk).where(
            DocumentChunk.document_id == document.id
        )
    ).all()

    assert len(chunks) == 0