"""
Orchestrates Retrieval-Augmented Generation (RAG).

- Retrieves relevant document passages from PostgreSQL.
- Constructs grounded prompts using retrieved content.
- Generates structured answers through the local LLM.
- Validates and resolves citation identifiers.
- Handles questions with insufficient supporting information.

This service connects retrieval, prompt engineering and text
generation into a complete question-answering workflow.
"""

from sqlalchemy.orm import Session

from app.schemas.assistant import (
    RAGAnswer,
    RAGCitation,
    RAGResponse,
)

from app.services.knowledge_search import (
    DEFAULT_SEARCH_LIMIT,
    search_knowledge,
)

from app.services.prompts import build_rag_messages
from app.services.llm import generate_structured_response


# A consistent fallback response when the knowledge base
# does not contain sufficient supporting information.
INSUFFICIENT_INFORMATION_MESSAGE = (
    "The available company policies do not contain enough "
    "information to answer this question."
)


class RAGError(RuntimeError):
    """Raised when a generated RAG response cannot be safely resolved."""


def answer_question(
    db: Session,
    question: str,
    *,
    limit: int = DEFAULT_SEARCH_LIMIT,
    min_similarity: float | None = None,
) -> RAGResponse:
    """
    Answer an employee question using relevant company documents.
    """

    question = question.strip()

    if not question:
        raise ValueError("Question cannot be empty.")

    # STEP 1: Retrieve relevant document chunks.
    #
    # search_knowledge internally generates the question embedding,
    # performs the pgvector search and returns ranked passages.
    results = search_knowledge(
        db,
        question,
        limit=limit,
        min_similarity=min_similarity,
    )

    # STEP 2: Handle cases where retrieval returns no sources.
    #
    # There is no reason to contact the generative model when
    # no supporting policy information is available.
    if not results:
        return insufficient_information()

    # STEP 3: Extract human-readable content from search results.
    #
    # The LLM needs the passage text, not its numerical embedding.
    passages = [
        result.content
        for result in results
    ]

    # The prompt builder assigns temporary source IDs starting
    # at 1 while preserving the order of the retrieved passages.
    messages = build_rag_messages(
        question,
        passages,
    )

    # STEP 4: Generate and validate the structured LLM response.
    #
    # RAGAnswer specifies the expected status, answer and
    # citation identifiers returned by the language model.
    generated = generate_structured_response(
        messages,
        RAGAnswer,
    )

    # If the model determines that the retrieved passages
    # do not support an answer, return our consistent fallback.
    if generated.status == "insufficient_information":
        return insufficient_information()

    # STEP 5: Reconstruct the mapping between temporary source
    # identifiers and the original database search results.
    #
    # Example:
    # {
    #     1: first KnowledgeSearchResult,
    #     2: second KnowledgeSearchResult,
    # }
    #
    # This numbering must match the numbering in prompts.py.
    source_map = {
        source_id: result
        for source_id, result in enumerate(results, start=1)
    }

    citations: list[RAGCitation] = []

    # STEP 6: Resolve every citation selected by the LLM.
    for source_id in generated.citation_ids:

        # Pydantic validates that citation IDs are positive
        # integers, but it cannot know which passages were
        # retrieved for this particular question.
        if source_id not in source_map:
            raise RAGError(
                f"LLM referenced an unknown source: {source_id}."
            )

        # Retrieve the actual database-backed source information.
        source = source_map[source_id]

        # model_dump() converts a Pydantic object to a dictionary.
        # ** unpacks that dictionary into keyword arguments.
        #
        # This copies trusted retrieval metadata into RAGCitation
        # and adds the temporary source identifier.
        citation = RAGCitation(
            source_id=source_id,
            **source.model_dump(),
        )

        citations.append(citation)

    # STEP 7: Return the answer together with its resolved sources.
    return RAGResponse(
        status=generated.status,
        answer=generated.answer,
        citations=citations,
    )


def insufficient_information() -> RAGResponse:
    """Return a consistent response when evidence is insufficient."""

    return RAGResponse(
        status="insufficient_information",
        answer=INSUFFICIENT_INFORMATION_MESSAGE,
        citations=[],
    )