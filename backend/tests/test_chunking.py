"""
Unit tests for the document chunking service.

- Verify chunk boundaries and overlap.
- Verify sequential chunk indexes.
- Preserve original PDF page numbers.
- Reject invalid chunking configurations.
- Prevent unnecessary or empty chunks.
"""

import pytest

from app.services.document_processing import ExtractedPage
from app.services.chunking import chunk_pages


def test_short_document():
    """A small document should produce a single chunk."""

    pages = [
        ExtractedPage(
            content="Employees must follow company policies.",
            page_number=None,
        )
    ]

    chunks = chunk_pages(pages)

    assert len(chunks) == 1
    assert chunks[0].content == pages[0].content
    assert chunks[0].chunk_index == 0
    assert chunks[0].page_number is None


def test_chunk_overlap():
    """Verify neighbouring chunks share the expected words."""

    pages = [
        ExtractedPage(
            content="one two three four five six seven eight",
            page_number=None,
        )
    ]

    chunks = chunk_pages(
        pages,
        chunk_size=4,
        overlap=2,
    )

    assert len(chunks) == 3

    assert chunks[0].content == "one two three four"
    assert chunks[1].content == "three four five six"
    assert chunks[2].content == "five six seven eight"

    assert [chunk.chunk_index for chunk in chunks] == [0, 1, 2]


def test_exact_chunk_size():
    """Avoid generating an unnecessary overlapping final chunk."""

    pages = [
        ExtractedPage(
            content="one two three four",
            page_number=None,
        )
    ]

    chunks = chunk_pages(
        pages,
        chunk_size=4,
        overlap=2,
    )

    assert len(chunks) == 1


def test_zero_overlap():
    """Chunks should not share words when overlap is disabled."""

    pages = [
        ExtractedPage(
            content="one two three four five",
            page_number=None,
        )
    ]

    chunks = chunk_pages(
        pages,
        chunk_size=2,
        overlap=0,
    )

    assert len(chunks) == 3

    assert chunks[0].content == "one two"
    assert chunks[1].content == "three four"
    assert chunks[2].content == "five"


def test_pdf_page_numbers():
    """Preserve page numbers and indexes across multiple pages."""

    pages = [
        ExtractedPage(
            content="Employee return policy details.",
            page_number=1,
        ),
        ExtractedPage(
            content="Refund payment method details.",
            page_number=3,
        ),
    ]

    chunks = chunk_pages(
        pages,
        chunk_size=3,
        overlap=1,
    )

    assert len(chunks) == 4

    # The first two chunks belong to page 1.
    # The remaining chunks belong to page 3.
    assert [chunk.page_number for chunk in chunks] == [1, 1, 3, 3]

    # Chunk indexes continue across page boundaries.
    assert [chunk.chunk_index for chunk in chunks] == [0, 1, 2, 3]


def test_empty_text():
    """Whitespace-only pages should not generate empty chunks."""

    pages = [
        ExtractedPage(
            content="   \n\t  ",
            page_number=None,
        )
    ]

    assert chunk_pages(pages) == []


@pytest.mark.parametrize(
    "chunk_size, overlap",
    [
        (0, 0),
        (-1, 0),
        (5, -1),
        (5, 5),
    ],
)
def test_invalid_chunking_configuration(chunk_size, overlap):
    """Reject settings that prevent valid chunk generation."""

    with pytest.raises(ValueError):
        chunk_pages(
            [],
            chunk_size=chunk_size,
            overlap=overlap,
        )