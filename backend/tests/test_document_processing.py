"""
Unit tests for knowledge base file validation and text extraction.

Verifies supported formats, duplicate detection, file size limits,
UTF-8 decoding, PDF page numbering and invalid document handling.
"""

from io import BytesIO
from unittest.mock import Mock

import pytest

from pypdf import PdfWriter

from app.services.document_processing import (
    MAX_DOCUMENT_BYTES,
    DocumentValidationError,
    DocumentExtractionError,
    validate_document,
    extract_document_text,
)


def test_validate_document():
    """Verify metadata is generated correctly."""

    data = b"Customers can return items within 30 days."

    document = validate_document("returns.TXT", data)

    assert document.filename == "returns.TXT"
    assert document.file_type == "txt"
    assert document.size_bytes == len(data)
    assert len(document.content_hash) == 64


def test_identical_files_produce_identical_hashes():
    """Renaming a file should not change its content hash."""

    data = b"Employee return policy."

    first = validate_document("policy.txt", data)
    second = validate_document("policy-copy.txt", data)

    assert first.content_hash == second.content_hash


@pytest.mark.parametrize(
    "filename, data",
    [
        (None, b"Example"),
        ("", b"Example"),
        ("policy.exe", b"Example"),
        ("policy.txt", b""),
        ("policy.pdf", b"Not actually a PDF"),
        ("a" * 256 + ".txt", b"Example"),
    ],
)
def test_invalid_documents(filename, data):
    """Verify unsupported or invalid files are rejected."""

    with pytest.raises(DocumentValidationError):
        validate_document(filename, data)


def test_oversized_document():
    """Verify files exceeding the size limit are rejected."""

    # Repeating a bytes value generates a file of the required size.
    data = b"a" * (MAX_DOCUMENT_BYTES + 1)

    with pytest.raises(
        DocumentValidationError,
        match="size limit",
    ):
        validate_document("large.txt", data)


@pytest.mark.parametrize("file_type", ["txt", "md"])
def test_extract_plain_text(file_type):
    """Verify text and Markdown extraction."""

    data = b"Customers can return eligible items."

    pages = extract_document_text(data, file_type)

    assert len(pages) == 1
    assert pages[0].content == data.decode("utf-8")
    assert pages[0].page_number is None


def test_invalid_text_encoding():
    """Verify invalid UTF-8 data is rejected."""

    with pytest.raises(
        DocumentExtractionError,
        match="UTF-8",
    ):
        extract_document_text(b"\xff\xfe\xff", "txt")


def test_empty_extracted_text():
    """Verify whitespace-only documents are rejected."""

    with pytest.raises(DocumentExtractionError):
        extract_document_text(b"   \n  ", "txt")


def test_pdf_page_numbers(monkeypatch):
    """Verify blank pages do not affect original page numbers."""

    # Mock three PDF pages to control their extracted content.
    first_page = Mock()
    first_page.extract_text.return_value = "Return policy."

    second_page = Mock()
    second_page.extract_text.return_value = ""

    third_page = Mock()
    third_page.extract_text.return_value = "Refund policy."

    reader = Mock()
    reader.is_encrypted = False
    reader.pages = [first_page, second_page, third_page]

    # Replace PdfReader with our controlled test reader.
    monkeypatch.setattr(
        "app.services.document_processing.PdfReader",
        lambda _: reader,
    )

    pages = extract_document_text(b"%PDF-1.7", "pdf")

    assert len(pages) == 2

    assert pages[0].content == "Return policy."
    assert pages[0].page_number == 1

    assert pages[1].content == "Refund policy."
    assert pages[1].page_number == 3


def test_blank_pdf():
    """Verify a real PDF without text is rejected."""

    # Generate an actual one-page PDF entirely in memory.
    writer = PdfWriter()
    writer.add_blank_page(width=612, height=792)

    buffer = BytesIO()
    writer.write(buffer)

    # getvalue() returns all bytes stored in the buffer.
    data = buffer.getvalue()

    with pytest.raises(
        DocumentExtractionError,
        match="no readable text",
    ):
        extract_document_text(data, "pdf")


def test_corrupted_pdf():
    """Verify unreadable PDFs are rejected."""

    with pytest.raises(DocumentExtractionError):
        extract_document_text(
            b"%PDF-1.7\nInvalid PDF contents.",
            "pdf",
        )