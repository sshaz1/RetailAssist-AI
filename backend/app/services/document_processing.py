"""
Handles file validation and text extraction for the knowledge base.

- Verifies supported file types and acceptable file sizes.
- Generates SHA-256 hashes for duplicate detection.
- Extracts text from PDF, TXT and Markdown files.
- Preserves PDF page numbers for future citations.

This module does not communicate with the database or AI models.
"""

import hashlib

from dataclasses import dataclass
from io import BytesIO
from pathlib import PurePosixPath

from pypdf import PdfReader
from pypdf.errors import PdfReadError


SUPPORTED_FILE_TYPES = {"pdf", "txt", "md"}

# Limit individual uploads to 10 MiB.
# 1024 bytes = 1 KiB.
MAX_DOCUMENT_BYTES = 10 * 1024 * 1024


class DocumentValidationError(ValueError):
    """Raised when an uploaded file fails validation."""


class DocumentExtractionError(ValueError):
    """Raised when readable text cannot be extracted."""


# A dataclass automatically generates methods such as __init__().
# It is useful for classes that primarily organize related data.
#
# frozen=True prevents the object's fields from being reassigned
# after it has been created.
@dataclass(frozen=True)
class ValidatedDocument:
    """Metadata generated from a validated file."""

    filename: str
    file_type: str
    size_bytes: int
    content_hash: str


@dataclass(frozen=True)
class ExtractedPage:
    """Extracted text and its optional original page number."""

    content: str
    page_number: int | None


def validate_document(
    filename: str | None,
    data: bytes,
) -> ValidatedDocument:
    """Validate a file and generate its metadata."""

    if not filename or not filename.strip():
        raise DocumentValidationError("A filename is required.")

    # Remove directory information from the supplied filename.
    # Normalize Windows backslashes before extracting the name.
    filename = PurePosixPath(
        filename.replace("\\", "/")
    ).name.strip()

    if not filename or len(filename) > 255 or "\x00" in filename:
        raise DocumentValidationError("Invalid filename.")

    # suffix retrieves the file extension, such as ".PDF".
    # lower() makes extension checking case-insensitive.
    file_type = PurePosixPath(filename).suffix.lower().lstrip(".")

    if file_type not in SUPPORTED_FILE_TYPES:
        raise DocumentValidationError(
            "Only PDF, TXT and Markdown files are supported."
        )

    # File contents are received as bytes rather than a string.
    # len(data) therefore returns the file size in bytes.
    size_bytes = len(data)

    if size_bytes == 0:
        raise DocumentValidationError("The file is empty.")

    if size_bytes > MAX_DOCUMENT_BYTES:
        raise DocumentValidationError(
            "The file exceeds the 10 MiB size limit."
        )

    # PDF files begin with a recognizable header.
    # This catches non-PDF files renamed to use a .pdf extension.
    if file_type == "pdf" and not data.startswith(b"%PDF-"):
        raise DocumentValidationError("Invalid PDF file.")

    # Generate a fingerprint from the actual file contents.
    # Identical contents produce identical hashes regardless
    # of the filenames.
    content_hash = hashlib.sha256(data).hexdigest()

    return ValidatedDocument(
        filename=filename,
        file_type=file_type,
        size_bytes=size_bytes,
        content_hash=content_hash,
    )


def extract_document_text(
    data: bytes,
    file_type: str,
) -> list[ExtractedPage]:
    """Extract readable text from a supported document."""

    if file_type == "pdf":
        return extract_pdf_text(data)

    if file_type in {"txt", "md"}:
        return extract_plain_text(data)

    raise DocumentExtractionError("Unsupported document type.")


def extract_plain_text(data: bytes) -> list[ExtractedPage]:
    """Decode TXT or Markdown file contents."""

    try:
        # Decode converts raw bytes into a human-readable string.
        # utf-8-sig supports UTF-8 files with or without a
        # Byte Order Mark (BOM), commonly found in Windows files.
        content = data.decode("utf-8-sig").strip()

    except UnicodeDecodeError as exc:
        raise DocumentExtractionError(
            "The file must use UTF-8 text encoding."
        ) from exc

    # PostgreSQL text columns cannot contain null characters.
    if "\x00" in content:
        raise DocumentExtractionError(
            "The file contains invalid text characters."
        )

    if not content:
        raise DocumentExtractionError(
            "The document contains no readable text."
        )

    # Plain text files do not have physical page numbers.
    return [
        ExtractedPage(
            content=content,
            page_number=None,
        )
    ]


def extract_pdf_text(data: bytes) -> list[ExtractedPage]:
    """Extract text while preserving original PDF page numbers."""

    pages: list[ExtractedPage] = []

    try:
        # BytesIO wraps raw bytes in an in-memory file object.
        # This allows PdfReader to read the uploaded file
        # without saving it to disk.
        reader = PdfReader(BytesIO(data))

        if reader.is_encrypted:
            raise DocumentExtractionError(
                "Encrypted PDF files are not supported."
            )

        # enumerate() returns both an item's position and its value.
        # start=1 preserves human-readable PDF page numbers.
        for page_number, page in enumerate(reader.pages, start=1):

            content = (
                (page.extract_text() or "")
                .replace("\x00", "")
                .strip()
            )

            # Skip blank pages without changing later page numbers.
            if content:
                pages.append(
                    ExtractedPage(
                        content=content,
                        page_number=page_number,
                    )
                )

    except DocumentExtractionError:
        # Preserve our own specific validation messages.
        raise

    except (PdfReadError, ValueError, OSError) as exc:
        raise DocumentExtractionError(
            "Unable to read the PDF document."
        ) from exc

    if not pages:
        raise DocumentExtractionError(
            "The PDF contains no readable text. "
            "Scanned PDFs are not supported."
        )

    return pages