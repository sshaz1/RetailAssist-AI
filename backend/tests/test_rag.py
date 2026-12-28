"""
Unit tests for the RAG orchestration service.

Verifies retrieval, prompt construction, answer generation,
citation resolution and insufficient-information handling
without requiring PostgreSQL or a running AI model.
"""

import json

from unittest.mock import Mock, patch

import pytest

from sqlalchemy.orm import Session

from app.schemas.assistant import RAGAnswer
from app.schemas.document import KnowledgeSearchResult

from app.services.embeddings import EmbeddingError
from app.services.llm import LLMError

from app.services.rag import (
    INSUFFICIENT_INFORMATION_MESSAGE,
    RAGError,
    answer_question,
)


@pytest.fixture
def search_results():
    """Create simulated document passages returned by semantic search."""

    return [
        KnowledgeSearchResult(
            chunk_id=37,
            document_id=12,
            filename="return-policy.txt",
            chunk_index=0,
            page_number=None,
            content="Customers can return products within 30 days.",
            similarity=0.83,
        ),
        KnowledgeSearchResult(
            chunk_id=15,
            document_id=8,
            filename="refund-procedure.pdf",
            chunk_index=1,
            page_number=2,
            content="Refunds use the original payment method.",
            similarity=0.78,
        ),
    ]


def test_answer_question(search_results):
    """Verify the complete RAG workflow and citation resolution."""

    db = Mock(spec=Session)

    question = "How are returns and refunds processed?"

    with (
        patch("app.services.rag.search_knowledge") as search,
        patch(
            "app.services.rag.generate_structured_response"
        ) as generate,
    ):

        search.return_value = search_results

        # Simulate an answer citing both retrieved passages.
        # The reversed citation order verifies that the mapping
        # uses source identifiers rather than citation positions.
        generate.return_value = RAGAnswer(
            status="answered",
            answer=(
                "Returns are allowed within 30 days. "
                "Refunds use the original payment method."
            ),
            citation_ids=[2, 1],
        )

        result = answer_question(
            db,
            question,
            limit=2,
            min_similarity=0.5,
        )

        # Verify that retrieval received the requested parameters.
        search.assert_called_once_with(
            db,
            question,
            limit=2,
            min_similarity=0.5,
        )

        # Inspect the actual prompt sent to the LLM service.
        messages = generate.call_args.args[0]

        prompt_data = json.loads(messages[1]["content"])

        assert prompt_data["question"] == question

        assert prompt_data["sources"] == [
            {
                "source_id": 1,
                "content": search_results[0].content,
            },
            {
                "source_id": 2,
                "content": search_results[1].content,
            },
        ]

        # Verify the expected structured response schema.
        assert generate.call_args.args[1] is RAGAnswer

        assert result.status == "answered"
        assert len(result.citations) == 2

        # Citation 2 must resolve to the refund document,
        # even though it is the first citation in the answer.
        assert result.citations[0].source_id == 2
        assert result.citations[0].chunk_id == 15
        assert result.citations[0].document_id == 8
        assert result.citations[0].page_number == 2

        assert result.citations[1].source_id == 1
        assert result.citations[1].chunk_id == 37
        assert result.citations[1].document_id == 12


def test_no_search_results():
    """Return insufficient information without calling the LLM."""

    with (
        patch("app.services.rag.search_knowledge") as search,
        patch(
            "app.services.rag.generate_structured_response"
        ) as generate,
    ):

        search.return_value = []

        result = answer_question(
            Mock(spec=Session),
            "What is the company return policy?",
        )

        assert result.status == "insufficient_information"
        assert result.answer == INSUFFICIENT_INFORMATION_MESSAGE
        assert result.citations == []

        # No documents means no generation request is needed.
        generate.assert_not_called()


def test_insufficient_information(search_results):
    """Handle retrieved passages that cannot answer the question."""

    with (
        patch("app.services.rag.search_knowledge") as search,
        patch(
            "app.services.rag.generate_structured_response"
        ) as generate,
    ):

        search.return_value = search_results

        generate.return_value = RAGAnswer(
            status="insufficient_information",
            answer="Vacation information is unavailable.",
            citation_ids=[],
        )

        result = answer_question(
            Mock(spec=Session),
            "How many vacation days do employees receive?",
        )

        assert result.status == "insufficient_information"
        assert result.answer == INSUFFICIENT_INFORMATION_MESSAGE
        assert result.citations == []


@pytest.mark.parametrize("source_id", [3, 999])
def test_unknown_citation(search_results, source_id):
    """Reject citation identifiers absent from the retrieved context."""

    with (
        patch("app.services.rag.search_knowledge") as search,
        patch(
            "app.services.rag.generate_structured_response"
        ) as generate,
    ):

        # Only sources 1 and 2 exist.
        search.return_value = search_results

        generate.return_value = RAGAnswer(
            status="answered",
            answer="Example answer.",
            citation_ids=[source_id],
        )

        with pytest.raises(RAGError, match="unknown source"):
            answer_question(
                Mock(spec=Session),
                "What is the return policy?",
            )


def test_blank_question():
    """Reject empty questions before attempting retrieval."""

    with patch("app.services.rag.search_knowledge") as search:

        with pytest.raises(ValueError, match="Question cannot be empty"):
            answer_question(
                Mock(spec=Session),
                "   ",
            )

        search.assert_not_called()


def test_retrieval_failure():
    """Ensure embedding failures are propagated to the caller."""

    with (
        patch("app.services.rag.search_knowledge") as search,
        patch(
            "app.services.rag.generate_structured_response"
        ) as generate,
    ):

        search.side_effect = EmbeddingError(
            "Embedding service unavailable."
        )

        with pytest.raises(EmbeddingError):
            answer_question(
                Mock(spec=Session),
                "What is the return policy?",
            )

        generate.assert_not_called()


def test_generation_failure(search_results):
    """Ensure LLM failures are propagated to the caller."""

    with (
        patch("app.services.rag.search_knowledge") as search,
        patch(
            "app.services.rag.generate_structured_response"
        ) as generate,
    ):

        search.return_value = search_results

        generate.side_effect = LLMError(
            "Language model unavailable."
        )

        with pytest.raises(LLMError):
            answer_question(
                Mock(spec=Session),
                "What is the return policy?",
            )