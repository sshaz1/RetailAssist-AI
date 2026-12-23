"""
Handles knowledge base document management operations.

- Lists uploaded documents.
- Retrieves individual documents and their chunks.
- Permanently deletes documents and associated embeddings.
"""

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.document import Document, DocumentChunk


def list_documents(
    db: Session,
    limit: int = 50,
    offset: int = 0,
) -> list[Document]:
    """Retrieve uploaded documents, newest first."""

    statement = (
        select(Document)
        .order_by(Document.created_at.desc(), Document.id.desc())
        .offset(offset)
        .limit(limit)
    )

    return list(db.scalars(statement).all())


def get_document(
    db: Session,
    document_id: int,
) -> Document | None:
    """Retrieve a document by its primary key."""

    return db.get(Document, document_id)


def list_document_chunks(
    db: Session,
    document_id: int,
    limit: int = 50,
    offset: int = 0,
) -> list[DocumentChunk]:
    """Retrieve a document's passages in their original order."""

    statement = (
        select(DocumentChunk)
        .where(DocumentChunk.document_id == document_id)
        .order_by(DocumentChunk.chunk_index.asc())
        .offset(offset)
        .limit(limit)
    )

    return list(db.scalars(statement).all())


def delete_document(
    db: Session,
    document_id: int,
) -> bool:
    """Delete an existing document."""

    document = get_document(db, document_id)

    if document is None:
        return False

    try:

        # PostgreSQL's ON DELETE CASCADE constraint automatically
        # removes every chunk belonging to this document.
        db.delete(document)
        db.commit()

    except SQLAlchemyError:
        db.rollback()
        raise

    return True