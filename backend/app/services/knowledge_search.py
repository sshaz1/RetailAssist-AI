"""
Retrieves relevant document passages using semantic similarity.

- Converts employee questions into vector embeddings.
- Performs cosine similarity searches using pgvector.
- Ranks and limits matching passages.
- Excludes documents that are not Ready.
- Returns source information for future AI citations.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import Document, DocumentChunk

from app.schemas.document import KnowledgeSearchResult

from app.services.embeddings import generate_embedding


DEFAULT_SEARCH_LIMIT = 5
MAX_SEARCH_LIMIT = 20


# Describe the retrieval task to our instruction-aware
# Qwen3 embedding model.
QUERY_INSTRUCTION = (
    "Given a retail employee question, retrieve relevant "
    "company policy passages that answer the question."
)


def search_knowledge(
    db: Session,
    query: str,
    limit: int = DEFAULT_SEARCH_LIMIT,
    min_similarity: float | None = None,
) -> list[KnowledgeSearchResult]:
    """Retrieve the document passages most relevant to a question."""

    query = query.strip()

    if not query:
        raise ValueError("A search query is required.")

    if not 1 <= limit <= MAX_SEARCH_LIMIT:
        raise ValueError(
            f"Search limit must be between 1 and {MAX_SEARCH_LIMIT}."
        )

    if (
        min_similarity is not None
        and not -1 <= min_similarity <= 1
    ):
        raise ValueError(
            "Minimum similarity must be between -1 and 1."
        )

    # Give the embedding model context about what we are
    # attempting to retrieve.
    formatted_query = (
        f"Instruct: {QUERY_INSTRUCTION}\n"
        f"Query: {query}"
    )

    query_embedding = generate_embedding(formatted_query)

    # pgvector calculates the cosine distance between
    # the question embedding and each stored chunk embedding.
    distance = DocumentChunk.embedding.cosine_distance(
        query_embedding
    )

    # Convert distance into similarity for easier interpretation.
    similarity = (1.0 - distance).label("similarity")

    statement = (
        select(
            DocumentChunk.id.label("chunk_id"),
            Document.id.label("document_id"),
            Document.filename,
            DocumentChunk.chunk_index,
            DocumentChunk.page_number,
            DocumentChunk.content,
            similarity,
        )

        # JOIN combines information from the documents
        # and document_chunks tables using their relationship.
        .join(
            Document,
            DocumentChunk.document_id == Document.id,
        )

        # Only successfully processed documents are searchable.
        .where(Document.status == "Ready")

        # Smaller cosine distance means higher cosine similarity.
        # Use chunk ID as a consistent tie-breaker.
        .order_by(distance.asc(), DocumentChunk.id.asc())

        .limit(limit)
    )

    # Optionally exclude passages below a similarity threshold.
    if min_similarity is not None:

        statement = statement.where(
            distance <= 1.0 - min_similarity
        )

    # mappings() returns rows using dictionary-like column names
    # rather than relying on numerical column positions.
    rows = db.execute(statement).mappings().all()

    # Convert database results into our Pydantic response schema.
    return [
        KnowledgeSearchResult.model_validate(row)
        for row in rows
    ]