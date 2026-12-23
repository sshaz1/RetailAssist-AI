"""
Coordinates the complete knowledge base ingestion workflow.

- Validates uploaded documents.
- Prevents duplicate uploads.
- Extracts and chunks document text.
- Generates local embeddings.
- Stores documents and chunks in PostgreSQL.
- Tracks document processing status.

This service connects the independent processing modules
into a single document ingestion operation.
"""

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.document import Document, DocumentChunk

from app.services.document_processing import (
    DocumentExtractionError,
    validate_document,
    extract_document_text,
)

from app.services.chunking import chunk_pages

from app.services.embeddings import (
    EmbeddingError,
    generate_embeddings,
)


class DuplicateDocumentError(ValueError):
    """Raised when a document with identical contents already exists."""


def ingest_document(
    db: Session,
    filename: str | None,
    data: bytes,
) -> Document:
    """Process and store an uploaded document."""

    metadata = validate_document(filename, data)

    # Search for an existing document with the same SHA-256 hash.
    existing_id = db.scalar(
        select(Document.id).where(
            Document.content_hash == metadata.content_hash
        )
    )

    if existing_id is not None:
        raise DuplicateDocumentError(
            "An identical document already exists."
        )

    # Create the document metadata before processing its contents.
    document = Document(
        filename=metadata.filename,
        file_type=metadata.file_type,
        size_bytes=metadata.size_bytes,
        content_hash=metadata.content_hash,
        status="Processing",
    )

    try:
        db.add(document)

        # Obtain the database-generated ID and timestamp.
        db.flush()
        db.refresh(document)

        # Persist the Processing status before contacting Ollama.
        db.commit()

    except IntegrityError as exc:

        db.rollback()

        # PostgreSQL's unique constraint also protects against
        # duplicate uploads occurring at nearly the same time.
        #
        # psycopg exposes database error information through diag.
        diagnostic = getattr(exc.orig, "diag", None)

        if getattr(diagnostic, "constraint_name", None) == (
            "uq_documents_content_hash"
        ):
            raise DuplicateDocumentError(
                "An identical document already exists."
            ) from exc

        raise

    except SQLAlchemyError:
        db.rollback()
        raise

    try:

        pages = extract_document_text(
            data,
            metadata.file_type,
        )

        chunks = chunk_pages(pages)

        if not chunks:
            raise DocumentExtractionError(
                "No searchable text passages were generated."
            )

        # List comprehension extracts the text from every chunk.
        texts = [chunk.content for chunk in chunks]

        embeddings = generate_embeddings(texts)

    except (DocumentExtractionError, EmbeddingError) as exc:

        # The document exists, but its contents could not
        # be successfully processed.
        document.status = "Failed"
        document.error_message = str(exc)

        try:
            db.commit()

        except SQLAlchemyError:
            db.rollback()
            raise

        return document

    try:

        # zip() pairs each chunk with its corresponding embedding.
        #
        # strict=True prevents mismatched lists from silently
        # dropping chunks or embeddings.
        for chunk, embedding in zip(
            chunks,
            embeddings,
            strict=True,
        ):

            record = DocumentChunk(
                document_id=document.id,
                chunk_index=chunk.chunk_index,
                page_number=chunk.page_number,
                content=chunk.content,
                embedding=embedding,
            )

            db.add(record)

        document.status = "Ready"
        document.error_message = None

        # Save all chunks and the Ready status together.
        # If a database operation fails, the transaction
        # can be rolled back without storing partial chunks.
        db.commit()

    except (SQLAlchemyError, ValueError):
        db.rollback()
        raise

    return document