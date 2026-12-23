# Phase 3 — Knowledge Base and Document Processing

## 1. Objective

Build a searchable knowledge base containing company policies
and operational procedures.

Documents will be converted into smaller text passages and
vector embeddings, allowing the AI assistant to retrieve
relevant information based on meaning rather than keywords alone.

## 2. Database Architecture

Two SQLAlchemy models were introduced in
`backend/app/models/document.py`.

| Table | Responsibility |
| --- | --- |
| `documents` | Stores document metadata, content hashes and processing status. |
| `document_chunks` | Stores extracted text passages and their embeddings. |

```mermaid
erDiagram
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : contains
```

Each chunk belongs to a document through a foreign key.
Cascade deletion automatically removes associated chunks
when a document is deleted.

SHA-256 content hashes prevent duplicate file uploads,
even when identical files have different names.

Optional PDF page numbers support future source citations.

## 3. Vector Storage

The pgvector extension was enabled in both the application
and automated testing databases.

The Python pgvector package provides SQLAlchemy integration,
allowing embeddings to be stored using `VECTOR(1024)`.

The selected embedding model is `qwen3-embedding:0.6b`,
which produces 1024-dimensional embeddings.

## 4. Database Verification

- pgvector enabled in both databases.
- Alembic migration successfully applied.
- Document and document chunk tables created.
- `vector(1024)` column verified.
- All 41 existing backend tests passed.

**Status:** Passed.

## 5. Document Validation and Text Extraction

The document processing service
(`backend/app/services/document_processing.py`) prepares
uploaded files for embedding generation.

### File Validation

- Supports PDF, TXT and Markdown files.
- Enforces a 10 MiB file size limit.
- Rejects empty files and unsupported formats.
- Generates SHA-256 content hashes for duplicate detection.

### Text Extraction

TXT and Markdown files are decoded using UTF-8.
PDF documents are processed using pypdf, preserving their
original page numbers for future citations.

Scanned and encrypted PDFs are not supported.

Files are processed in memory without storing separate copies
of the original uploaded documents.

### API Schemas

Document and document chunk Pydantic schemas define the
information returned through the API.

Vector embeddings are excluded from responses because they
are not needed when displaying documents to employees.

### Verification

16 document processing unit tests passed, bringing the
total backend test count to 57.

**Status:** Passed.

## 6. Document Chunking

The chunking service (`backend/app/services/chunking.py`)
divides extracted text into smaller, overlapping passages.

| Setting | Value |
| --- | --- |
| Chunk size | 150 words |
| Overlap | 30 words (20%) |
| Chunk indexing | Sequential, starting at zero |

Overlapping passages help preserve context that might otherwise
be lost when text is divided.

PDF page numbers are preserved for future citations, and chunks
do not span multiple PDF pages.

Word-based chunking was selected for its simplicity.
Chunk size and overlap will be evaluated during RAG testing.

### Verification

10 chunking unit tests passed, bringing the total backend
test count to 67.

**Status:** Passed.

## 7. Local Embedding Service

The embedding service (`backend/app/services/embeddings.py`)
communicates with Ollama using HTTP requests through httpx.

| Setting | Value |
| --- | --- |
| Model | qwen3-embedding:0.6b |
| Endpoint | Local Ollama `/api/embed` |
| Dimensions | 1024 |
| Batch size | 16 passages |
| Request timeout | 60 seconds |

Batching allows multiple text passages to be embedded within
a single request.

The service validates embedding counts, dimensions and
numerical values before returning results. Connection failures
and invalid responses are handled through custom exceptions.

### Verification

- 13 embedding unit tests passed.
- Real embedding generation successfully verified.
- Returned embeddings contained 1024 dimensions each.
- Ollama confirmed 100% GPU model allocation.
- All 80 backend tests passed.

**Status:** Passed.

## 8. Document Ingestion Pipeline

The ingestion service
(`backend/app/services/document_ingestion.py`) connects the
individual document processing services into a complete workflow.

1. Validate the uploaded file.
2. Check its SHA-256 hash for duplicates.
3. Create a document record with Processing status.
4. Extract and chunk the document text.
5. Generate embeddings through Ollama.
6. Store chunks and embeddings in PostgreSQL.
7. Update the document status to Ready.

Text extraction or embedding failures result in Failed status,
with an accompanying error message.

Document chunks and Ready status are committed together to
prevent partially processed documents from becoming searchable.

Shared PostgreSQL test fixtures were moved into `conftest.py`
for reuse across ticket and knowledge base integration tests.

### Verification

- Successful document and vector storage.
- Duplicate file detection.
- Failed document processing.
- Successful transaction rollback.
- All 86 backend tests passed.
- All three test database tables contained zero records.

**Status:** Passed.

## 9. Semantic Similarity Search

The knowledge search service
(`backend/app/services/knowledge_search.py`) retrieves relevant
document passages based on their meaning.

1. Generate an embedding for the employee's question.
2. Compare it with stored embeddings using cosine distance.
3. Convert distance into similarity.
4. Return the highest-ranking passages with source information.

Only documents with Ready status are searchable.

The service supports configurable result limits and an optional
minimum similarity threshold.

Retrieval instructions are included when embedding questions
to guide the Qwen3 embedding model toward relevant retail policies.

### Verification

10 integration tests verified similarity ranking, result limits,
threshold filtering and document status filtering using PostgreSQL.

All 96 backend tests passed.

Real-world retrieval quality will be evaluated during Phase 4.

**Status:** Passed.

## 10. Knowledge Base REST API

The document management service (`app/services/documents.py`)
handles document retrieval, pagination and deletion.

The API router (`app/api/documents.py`) exposes the knowledge
base functionality through REST endpoints.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/documents` | Upload and process a document. |
| GET | `/api/documents` | List documents. |
| GET | `/api/documents/search` | Perform semantic search. |
| GET | `/api/documents/{id}` | Retrieve document metadata. |
| GET | `/api/documents/{id}/chunks` | Preview extracted passages. |
| DELETE | `/api/documents/{id}` | Delete a document and its chunks. |

File uploads use multipart/form-data instead of JSON.
The python-multipart package enables FastAPI to process
these requests.

Fictional Northstar Retail policies are stored in
`sample_data/knowledge_base/` for reproducible demonstrations
and testing.

### Verification

- Successful document uploads through Swagger UI.
- Real embedding generation through Ollama.
- Document and vector persistence in PostgreSQL.
- Semantic retrieval, duplicate detection and document previews.
- All 96 existing backend tests passed.

**Status:** Passed.

## 11. Knowledge Base API Integration Testing

18 automated API integration tests were implemented to verify:

- Document upload, retrieval and pagination.
- Document previews and semantic search.
- Duplicate detection and upload validation.
- Failed document processing.
- Ollama connection failure handling.
- Document deletion and cascading chunk removal.

Tests use real PostgreSQL operations with mocked embeddings
for deterministic results.

The shared API client fixture was moved into `conftest.py`
for reuse across ticket and document tests.

### Verification

- All 114 backend tests passed with zero warnings.
- All three test database tables contained zero records
  after execution, confirming test isolation.

**Status:** Passed.

## 12. Knowledge Base Frontend

A dedicated React Knowledge Base screen was introduced with
navigation between Tickets and Knowledge Base.

The document API module communicates with FastAPI using fetch().
File uploads use FormData to construct multipart requests.

The interface supports:

- PDF, TXT and Markdown uploads.
- Document listing and pagination.
- Processing status and error messages.
- Duplicate upload error handling.
- Disabled submission controls during processing.

### Verification

A fictional Markdown price discrepancy policy was successfully
uploaded through React and processed through Ollama.

Two chunks were generated, each containing a 1024-dimensional
embedding stored in PostgreSQL.

The frontend build and ESLint checks passed.

**Status:** Passed.