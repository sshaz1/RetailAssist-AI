"""
Unit tests for AI assistant response schemas.

Verifies that generated answers follow the required structure
and that their statuses and citations are consistent.
"""

import pytest

from pydantic import ValidationError

from app.schemas.assistant import RAGAnswer


def test_answered_response():
    """Accept a valid answer with supporting citations."""

    response = RAGAnswer(
        status="answered",
        answer="Eligible products can be returned within 30 days.",
        citation_ids=[1, 2],
    )

    assert response.status == "answered"
    assert response.citation_ids == [1, 2]


def test_insufficient_information_response():
    """Accept an unavailable-information response without citations."""

    response = RAGAnswer(
        status="insufficient_information",
        answer="The available policies do not contain this information.",
        citation_ids=[],
    )

    assert response.citation_ids == []


@pytest.mark.parametrize(
    "changes",
    [
        # Unsupported status.
        {"status": "unknown"},

        # Empty answer.
        {"answer": "   "},

        # Answered response without supporting citations.
        {"citation_ids": []},

        # Insufficient-information response with citations.
        {"status": "insufficient_information"},

        # Citation IDs must be positive integers.
        {"citation_ids": [0]},
        {"citation_ids": [-1]},

        # Strict validation rejects strings instead of integers.
        {"citation_ids": ["1"]},

        # Duplicate citations are not allowed.
        {"citation_ids": [1, 1]},

        # Unexpected fields are rejected.
        {"confidence": 0.95},
    ],
)
def test_invalid_responses(changes):
    """Reject invalid or inconsistent AI-generated responses."""

    # Begin with a valid response.
    data = {
        "status": "answered",
        "answer": "Eligible products can be returned within 30 days.",
        "citation_ids": [1],
    }

    # Replace selected fields with invalid values.
    data.update(changes)

    with pytest.raises(ValidationError):
        RAGAnswer.model_validate(data)


def test_missing_required_field():
    """Reject an answer without the required citation field."""

    with pytest.raises(ValidationError):
        RAGAnswer.model_validate({
            "status": "answered",
            "answer": "Example answer.",
        })