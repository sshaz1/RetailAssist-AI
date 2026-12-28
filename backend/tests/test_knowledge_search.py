"""
Integration tests for semantic knowledge base retrieval.

Uses real pgvector database operations and controlled embeddings
to verify result ranking, filtering, limits and source information.

Ollama is mocked to keep tests deterministic.
"""

import hashlib

from unittest.mock import Mock

import pytest

from app.models.document import (
    Document,
    DocumentChunk,
    EMBEDDING_DIMENSIONS,
)

from app.services.knowledge_search import search_knowledge
from app.schemas.assistant import RAGAnswer
from app.services.rag import answer_question


def make_vector(
    first: float,
    second: float = 0.0,
) -> list[float]:
    """Create a controlled 1024-dimensional test vector."""

    return [
        first,
        second,
        *([0.0] * (EMBEDDING_DIMENSIONS - 2)),
    ]


@pytest.fixture
def mock_query_embedding(monkeypatch):
    """Replace Ollama with a predictable question embedding."""

    model = Mock(return_value=make_vector(1.0))

    monkeypatch.setattr(
        "app.services.knowledge_search.generate_embedding",
        model,
    )

    return model


def create_search_document(
    db,
    filename,
    content,
    embedding,
    status="Ready",
):
    """Insert a document and passage for retrieval testing."""

    data = content.encode("utf-8")

    document = Document(
        filename=filename,
        file_type="txt",
        size_bytes=len(data),
        content_hash=hashlib.sha256(data).hexdigest(),
        status=status,
    )

    db.add(document)
    db.flush()

    chunk = DocumentChunk(
        document_id=document.id,
        chunk_index=0,
        page_number=None,
        content=content,
        embedding=embedding,
    )

    db.add(chunk)

    # Send the INSERT statement to PostgreSQL so the
    # search query can access the newly created records.
    db.flush()

    return document


def test_similarity_ranking(
    test_db_session,
    mock_query_embedding,
):
    """Verify passages are ranked by cosine similarity."""

    create_search_document(
        test_db_session,
        "returns.txt",
        "Customers can return items within 30 days.",
        make_vector(1.0),
    )

    create_search_document(
        test_db_session,
        "refunds.txt",
        "Refunds use the original payment method.",
        make_vector(0.8, 0.6),
    )

    create_search_document(
        test_db_session,
        "passwords.txt",
        "Contact support to reset passwords.",
        make_vector(0.0, 1.0),
    )

    results = search_knowledge(
        test_db_session,
        "How can I return a product?",
    )

    assert len(results) == 3

    assert [result.filename for result in results] == [
        "returns.txt",
        "refunds.txt",
        "passwords.txt",
    ]

    assert results[0].similarity == pytest.approx(1.0)
    assert results[1].similarity == pytest.approx(0.8)
    assert results[2].similarity == pytest.approx(0.0)

    # Verify the source information used for future citations.
    assert results[0].document_id > 0
    assert results[0].chunk_id > 0
    assert results[0].chunk_index == 0

    # Verify that the retrieval instruction was included.
    submitted_query = mock_query_embedding.call_args.args[0]

    assert submitted_query.startswith("Instruct:")
    assert "Query: How can I return a product?" in submitted_query


def test_search_limit(
    test_db_session,
    mock_query_embedding,
):
    """Return only the requested number of passages."""

    create_search_document(
        test_db_session,
        "returns.txt",
        "Return policy.",
        make_vector(1.0),
    )

    create_search_document(
        test_db_session,
        "refunds.txt",
        "Refund policy.",
        make_vector(0.8, 0.6),
    )

    results = search_knowledge(
        test_db_session,
        "Return policy",
        limit=1,
    )

    assert len(results) == 1
    assert results[0].filename == "returns.txt"


def test_similarity_threshold(
    test_db_session,
    mock_query_embedding,
):
    """Exclude passages below the requested similarity."""

    create_search_document(
        test_db_session,
        "returns.txt",
        "Return policy.",
        make_vector(1.0),
    )

    create_search_document(
        test_db_session,
        "refunds.txt",
        "Refund policy.",
        make_vector(0.8, 0.6),
    )

    results = search_knowledge(
        test_db_session,
        "Return policy",
        min_similarity=0.9,
    )

    assert len(results) == 1
    assert results[0].filename == "returns.txt"


def test_only_ready_documents(
    test_db_session,
    mock_query_embedding,
):
    """Exclude documents that have not completed processing."""

    create_search_document(
        test_db_session,
        "ready.txt",
        "Available policy.",
        make_vector(1.0),
        status="Ready",
    )

    create_search_document(
        test_db_session,
        "processing.txt",
        "Unfinished policy.",
        make_vector(1.0),
        status="Processing",
    )

    create_search_document(
        test_db_session,
        "failed.txt",
        "Unavailable policy.",
        make_vector(1.0),
        status="Failed",
    )

    results = search_knowledge(
        test_db_session,
        "Company policy",
    )

    assert len(results) == 1
    assert results[0].filename == "ready.txt"


def test_empty_knowledge_base(
    test_db_session,
    mock_query_embedding,
):
    """Return an empty list when no documents are available."""

    results = search_knowledge(
        test_db_session,
        "Company return policy",
    )

    assert results == []


@pytest.mark.parametrize(
    "query, limit, min_similarity",
    [
        ("   ", 5, None),
        ("Return policy", 0, None),
        ("Return policy", 21, None),
        ("Return policy", 5, 2.0),
        ("Return policy", 5, float("nan")),
    ],
)
def test_invalid_search_parameters(
    test_db_session,
    mock_query_embedding,
    query,
    limit,
    min_similarity,
):
    """Reject invalid search requests before contacting Ollama."""

    with pytest.raises(ValueError):

        search_knowledge(
            test_db_session,
            query,
            limit=limit,
            min_similarity=min_similarity,
        )

    mock_query_embedding.assert_not_called()

def test_rag_database_integration(
    test_db_session,
    mock_query_embedding,
    monkeypatch,
):
    """
    Verify RAG integration with actual PostgreSQL retrieval
    while mocking AI model responses.
    """

    document = create_search_document(
        test_db_session,
        "returns.txt",
        "Customers can return eligible products within 30 days.",
        make_vector(1.0),
    )

    # Insert a less relevant policy to verify that retrieval
    # ordering is preserved during citation resolution.
    create_search_document(
        test_db_session,
        "passwords.txt",
        "Employees should contact support to reset passwords.",
        make_vector(0.0, 1.0),
    )

    # Replace only the generative LLM call.
    # PostgreSQL and pgvector still perform the real retrieval.
    model = Mock(
        return_value=RAGAnswer(
            status="answered",
            answer="Eligible products can be returned within 30 days.",
            citation_ids=[1],
        )
    )

    monkeypatch.setattr(
        "app.services.rag.generate_structured_response",
        model,
    )

    result = answer_question(
        test_db_session,
        "How long do customers have to return products?",
    )

    assert result.status == "answered"
    assert len(result.citations) == 1

    citation = result.citations[0]

    # Verify that the citation references the actual database record.
    assert citation.document_id == document.id
    assert citation.filename == "returns.txt"
    assert citation.source_id == 1
    assert citation.similarity == pytest.approx(1.0)

    mock_query_embedding.assert_called_once()
    model.assert_called_once()