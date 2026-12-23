"""
Divides extracted document text into smaller, overlapping chunks.

- Splits text into word-based passages.
- Preserves original PDF page numbers.
- Assigns sequential chunk indexes.
- Maintains overlap between neighbouring chunks.

Chunks will later be converted into vector embeddings.
"""

from dataclasses import dataclass

from app.services.document_processing import ExtractedPage


# Default chunking settings measured in words.
DEFAULT_CHUNK_SIZE = 150
DEFAULT_CHUNK_OVERLAP = 30


@dataclass(frozen=True)
class TextChunk:
    """Represents a searchable passage ready for embedding."""

    content: str
    chunk_index: int
    page_number: int | None


def chunk_pages(
    pages: list[ExtractedPage],
    chunk_size: int = DEFAULT_CHUNK_SIZE,
    overlap: int = DEFAULT_CHUNK_OVERLAP,
) -> list[TextChunk]:
    """Divide extracted pages into overlapping text passages."""

    # Validate configuration to prevent invalid chunk sizes
    # or an infinite loop caused by excessive overlap.
    if chunk_size <= 0:
        raise ValueError("Chunk size must be greater than zero.")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError(
            "Overlap must be non-negative and smaller than chunk size."
        )

    chunks: list[TextChunk] = []

    # Process each page independently so a chunk never
    # contains text from multiple PDF pages.
    for page in pages:

        # split() separates the text into individual words.
        # It also handles repeated spaces, tabs and newlines.
        words = page.content.split()

        start = 0

        while start < len(words):

            # min() prevents the ending position from exceeding
            # the total number of words on the page.
            end = min(start + chunk_size, len(words))

            # List slicing retrieves words between start
            # and end, excluding the ending position.
            chunk_words = words[start:end]

            # Join the words back into a readable string.
            content = " ".join(chunk_words)

            chunks.append(
                TextChunk(
                    content=content,

                    # The number of previously created chunks
                    # becomes the next sequential chunk index.
                    chunk_index=len(chunks),

                    page_number=page.page_number,
                )
            )

            # Stop once all words on the page are included.
            # This prevents creating an unnecessary final chunk
            # containing only already processed overlap.
            if end == len(words):
                break

            # Move forward while retaining overlapping words.
            start = end - overlap

    return chunks