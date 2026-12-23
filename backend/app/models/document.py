"""
Defines the database models for the knowledge base.

- Document stores uploaded file information and processing status.
- DocumentChunk stores individual text passages and their embeddings.

A single document can contain many searchable chunks.
"""

from datetime import datetime

from pgvector.sqlalchemy import VECTOR

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)

from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# Must match the number of dimensions produced by
# the embedding model verified during Phase 0.
EMBEDDING_DIMENSIONS = 1024


class Document(Base):
    """Represents an uploaded knowledge base document."""

    __tablename__ = "documents"

    __table_args__ = (
        # Prevent uploading identical file contents more than once.
        UniqueConstraint(
            "content_hash",
            name="uq_documents_content_hash",
        ),

        CheckConstraint(
            "file_type IN ('pdf', 'txt', 'md')",
            name="document_file_type",
        ),

        CheckConstraint(
            "status IN ('Processing', 'Ready', 'Failed')",
            name="document_status",
        ),

        CheckConstraint(
            "size_bytes > 0",
            name="document_size",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    filename: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    # Store the supported file extension without the dot.
    file_type: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
    )

    # Original file size measured in bytes.
    size_bytes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    # SHA-256 produces a 64-character hexadecimal fingerprint
    # representing the contents of a file.
    content_hash: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
        server_default="Processing",
    )

    # Optional explanation when document processing fails.
    error_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


class DocumentChunk(Base):
    """Represents a searchable text passage from a document."""

    __tablename__ = "document_chunks"

    __table_args__ = (
        # A document cannot contain two chunks
        # with the same position.
        UniqueConstraint(
            "document_id",
            "chunk_index",
            name="uq_document_chunks_position",
        ),

        CheckConstraint(
            "chunk_index >= 0",
            name="document_chunk_index",
        ),

        CheckConstraint(
            "page_number IS NULL OR page_number >= 1",
            name="document_chunk_page_number",
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
    )

    # A foreign key connects this chunk to its parent document.
    #
    # CASCADE automatically deletes associated chunks when
    # their parent document is deleted.
    document_id: Mapped[int] = mapped_column(
        ForeignKey(
            "documents.id",
            ondelete="CASCADE",
        ),
        nullable=False,
    )

    # Original position of the chunk within the document.
    # Starts at zero.
    chunk_index: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    # Optional page number for PDF documents.
    # TXT and Markdown documents do not have page numbers.
    page_number: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    # Human-readable text extracted from the document.
    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    # Numerical representation of the meaning of the text.
    # PostgreSQL enforces the specified vector dimensions.
    embedding: Mapped[list[float]] = mapped_column(
        VECTOR(EMBEDDING_DIMENSIONS),
        nullable=False,
    )