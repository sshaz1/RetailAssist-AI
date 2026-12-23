"""
Defines how knowledge base information is returned through the API.

- DocumentRead describes uploaded document metadata.
- DocumentChunkRead describes individual extracted passages.

Embeddings are excluded from API responses because employees
only need to see human-readable information.
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


# Literal restricts a value to the explicitly listed alternatives.
# Similar to our ticket enums, but without defining a separate class.
DocumentFileType = Literal["pdf", "txt", "md"]

DocumentStatus = Literal["Processing", "Ready", "Failed"]


class DocumentRead(BaseModel):
    """Information returned about an uploaded document."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    file_type: DocumentFileType
    size_bytes: int
    content_hash: str
    status: DocumentStatus
    error_message: str | None
    created_at: datetime


class DocumentChunkRead(BaseModel):
    """Human-readable information about a document chunk."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    document_id: int
    chunk_index: int
    page_number: int | None
    content: str

class KnowledgeSearchResult(BaseModel):
    """Represents a relevant passage retrieved from the knowledge base."""

    chunk_id: int
    document_id: int
    filename: str
    chunk_index: int
    page_number: int | None
    content: str
    similarity: float