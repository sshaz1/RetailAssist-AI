# Phase 3 — Knowledge Base and Document Processing

## 1. Objective

Build a searchable knowledge base containing company policies
and operational procedures.

Documents are divided into smaller text passages and converted
into vector embeddings, allowing the AI assistant to retrieve
information based on meaning rather than keywords alone.

This phase establishes the retrieval foundation for
Retrieval-Augmented Generation (RAG).

## 2. Architecture

```mermaid
flowchart TD
    A[React Knowledge Base] <-->|REST API| B[FastAPI Document Router]
    B --> C[Document Ingestion Service]
    B --> D[Document Management Service]
    B --> E[Knowledge Search Service]
    C --> F[Validation and Text Extraction]
    F --> G[Document Chunking]
    G --> H[Embedding Service]
    E --> H
    H <-->|HTTP| I[Ollama]
    C <--> J[(PostgreSQL + pgvector)]
    D <--> J
    E <--> J
```

Each service has a separate responsibility, making the
application easier to maintain, test and extend.

## 3. Database Architecture

**File:** `backend/app/models/document.py`

Two SQLAlchemy models define how knowledge base information
is stored in PostgreSQL.

| Table | Responsibility |
| --- | --- |
| `documents` | Stores file metadata, content hashes and processing status. |
| `document_chunks` | Stores extracted text passages and their embeddings. |

```mermaid
erDiagram
    DOCUMENTS ||--o{ DOCUMENT_CHUNKS : contains

    DOCUMENTS {
        int id PK
        string filename
        string file_type
        int size_bytes
        string content_hash UK
        string status
        text error_message
        datetime created_at
    }

    DOCUMENT_CHUNKS {
        int id PK
        int document_id FK
        int chunk_index
        int page_number
        text content
        vector embedding
    }
```

Each document can contain multiple chunks, connected through
a foreign key.

Cascade deletion automatically removes associated chunks
and embeddings when a document is deleted.

SHA-256 content hashes identify files with identical contents,
even when their filenames differ.

Optional PDF page numbers support future source citations.

### Vector Storage

The pgvector extension was enabled in both the application
and automated testing databases.

The Python pgvector package provides SQLAlchemy integration
through the `VECTOR(1024)` column type.

An embedding is a numerical representation of text that
allows its semantic similarity to other text to be measured.

Alembic migrations successfully created both tables and
their associated constraints.

## 4. Document Validation and Text Extraction

**File:** `backend/app/services/document_processing.py`

Before generating embeddings, uploaded documents must be
validated and converted into readable text.

| Setting | Requirement |
| --- | --- |
| Supported formats | PDF, TXT, Markdown |
| Maximum file size | 10 MiB |
| Text encoding | UTF-8 |
| Duplicate detection | SHA-256 content hash |
| PDF extraction | pypdf |

TXT and Markdown files are decoded directly into strings.
PDF text is extracted using pypdf, preserving original
page numbers.

Empty files, unsupported formats and unreadable text are
rejected. Encrypted and image-only scanned PDFs are not supported.

The original uploaded files are not retained permanently.
Only document metadata, extracted passages and embeddings
are stored in PostgreSQL.

## 5. Document Chunking

**File:** `backend/app/services/chunking.py`

Chunking divides long documents into smaller passages so
individual sections can be retrieved independently.

| Setting | Value |
| --- | --- |
| Chunk size | 150 words |
| Overlap | 30 words (20%) |
| Indexing | Sequential, starting at zero |

```mermaid
flowchart TD
    A["Document: words 1–300"]
    A --> B["Chunk 0: words 1–150"]
    A --> C["Chunk 1: words 121–270"]
    A --> D["Chunk 2: words 241–300"]
```

Overlapping chunks preserve context that might otherwise
be lost at chunk boundaries.

PDF pages are processed independently to preserve accurate
page references.

Word-based chunking was selected for its simplicity.
Chunk size and overlap will be evaluated during RAG testing.

## 6. Local Embedding Service

**File:** `backend/app/services/embeddings.py`

The embedding service communicates with Ollama through
HTTP requests using httpx.

| Setting | Value |
| --- | --- |
| Provider | Ollama |
| Model | `qwen3-embedding:0.6b` |
| Endpoint | `http://127.0.0.1:11434/api/embed` |
| Embedding dimensions | 1024 |
| Batch size | 16 passages |
| Request timeout | 60 seconds |

Batching allows multiple passages to be embedded within
one request.

The service validates embedding counts, dimensions and
numerical values before returning results. Connection
failures and invalid responses are handled through
custom exceptions.

Input truncation is disabled to prevent incomplete text
from being embedded silently.

Real embedding generation was successfully verified on
the AMD Radeon RX 9070 XT with 100% GPU model allocation.

## 7. Document Ingestion Pipeline

**File:** `backend/app/services/document_ingestion.py`

The ingestion service coordinates the individual document
processing services into one complete workflow.

```mermaid
flowchart TD
    A[Upload Document] --> B[Validate File and Generate Hash]
    B --> C{Duplicate Content?}
    C -->|Yes| D[Reject Upload]
    C -->|No| E[Create Document Record]
    E --> F[Extract Text]
    F --> G[Generate Chunks]
    G --> H[Generate Embeddings]
    H --> I[Store Chunks and Embeddings]
    I --> J[Ready]
    F -->|Extraction Failure| K[Failed]
    H -->|Embedding Failure| K
```

### Document Status

| Status | Meaning |
| --- | --- |
| Processing | Document ingestion is in progress. |
| Ready | Chunks and embeddings have been successfully stored. |
| Failed | Document extraction or embedding generation failed. |

Document metadata is committed before processing.
Chunks and Ready status are then committed together in
a separate transaction.

This prevents partially processed documents from becoming
searchable.

The database also enforces a unique content hash constraint
to prevent duplicate file records.

## 8. Semantic Similarity Search

**File:** `backend/app/services/knowledge_search.py`

Semantic search retrieves passages based on their meaning
rather than exact keyword matches.

```mermaid
flowchart TD
    A[Employee Question] --> B[Generate Query Embedding]
    B --> C[Compare with Stored Embeddings]
    D[(PostgreSQL + pgvector)] --> C
    C --> E[Rank by Cosine Similarity]
    E --> F[Relevant Passages and Sources]
```

Cosine similarity is calculated from cosine distance:

$$
\text{similarity} = 1 - \text{cosine distance}
$$

Higher similarity indicates that vectors are more closely
aligned, but does not guarantee that a passage contains
the correct answer.

| Setting | Value |
| --- | --- |
| Similarity metric | Cosine similarity |
| Default result limit | 5 passages |
| Maximum result limit | 20 passages |
| Searchable documents | Ready only |
| Minimum similarity | Optional, no default threshold |
| Search strategy | Exact vector search |

Retrieval instructions are included when embedding questions
to guide Qwen3 toward relevant company policies.

Document embeddings and query embeddings use the same model
to ensure compatibility.

Retrieved results include text, document filenames, chunk
indexes, optional page numbers and similarity scores.

## 9. Knowledge Base REST API

The document management service
(`backend/app/services/documents.py`) handles document
retrieval, pagination and deletion.

The API router (`backend/app/api/documents.py`) exposes
the knowledge base functionality through FastAPI.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/documents` | Upload and process a document. |
| GET | `/api/documents` | List documents. |
| GET | `/api/documents/search` | Perform semantic search. |
| GET | `/api/documents/{id}` | Retrieve document metadata. |
| GET | `/api/documents/{id}/chunks` | Preview extracted passages. |
| DELETE | `/api/documents/{id}` | Delete a document and its chunks. |

File uploads use `multipart/form-data` instead of JSON.
The python-multipart package enables FastAPI to process
these requests.

### API Schemas

**File:** `backend/app/schemas/document.py`

| Schema | Purpose |
| --- | --- |
| `DocumentRead` | Document metadata and processing status. |
| `DocumentChunkRead` | Extracted passages and source information. |
| `KnowledgeSearchResult` | Retrieved passages and similarity scores. |

Embeddings are excluded from API responses because the
frontend only requires human-readable information.

### HTTP Status Codes

| Code | Meaning |
| --- | --- |
| 200 | Successful retrieval. |
| 201 | Document record created. |
| 204 | Document successfully deleted. |
| 400 | Invalid document. |
| 404 | Document not found. |
| 409 | Duplicate document. |
| 413 | File exceeds the size limit. |
| 422 | Invalid request parameters. |
| 503 | Embedding service unavailable or unable to complete the request. |

A document may return HTTP 201 with Failed status if its
record was created but extraction or embedding generation
was unsuccessful.

## 10. Knowledge Base Frontend

The React frontend provides navigation between the Tickets
and Knowledge Base screens.

### Component Architecture

| File | Responsibility |
| --- | --- |
| `App.tsx` | Application navigation. |
| `pages/KnowledgeBasePage.tsx` | Coordinates document data and user interactions. |
| `components/documents/DocumentUploadForm.tsx` | Handles file selection and uploads. |
| `components/documents/DocumentPreview.tsx` | Displays extracted document passages. |
| `components/documents/KnowledgeSearch.tsx` | Displays semantic search results. |
| `api/documents.ts` | Communicates with FastAPI. |
| `types/document.ts` | Defines TypeScript types corresponding to backend schemas. |

```mermaid
flowchart TD
    A[App.tsx] --> B[KnowledgeBasePage.tsx]
    B --> C[DocumentUploadForm.tsx]
    B --> D[DocumentPreview.tsx]
    B --> E[KnowledgeSearch.tsx]
    B --> F[api/documents.ts]
    C --> F
    D --> F
    E --> F
    F <-->|HTTP and JSON| G[FastAPI]
    G <--> H[(PostgreSQL + pgvector)]
    G <--> I[Ollama]
```

React state manages displayed data and user interactions.
Props allow parent and child components to communicate.

The document API module separates HTTP requests from
interface components.

File uploads use `FormData` to construct multipart requests.

### Implemented Features

- Document uploads with processing feedback.
- Document listing and pagination.
- Processing status badges and error messages.
- Duplicate upload prevention.
- Extracted passage previews.
- Semantic search with source information and similarity scores.
- Document deletion with user confirmation.
- Automatic refresh after successful uploads and deletions.

Document listing and previews display 10 records per page.
An additional record is requested to determine whether
another page exists.

Search results are cleared when the knowledge base changes
through uploads or deletions in the interface.

## 11. Sample Knowledge Base

Fictional Northstar Retail policies are stored in:

`sample_data/knowledge_base/`

The initial dataset includes return policies, password
reset procedures, barcode scanner troubleshooting and
price discrepancy procedures.

These documents provide reproducible examples for development,
demonstrations and future AI evaluation without using
confidential corporate information.

## 12. Testing and Verification

Unit tests verify individual processing functions, while
integration tests verify API and PostgreSQL operations.

Ollama responses are mocked during automated tests to
provide predictable results without requiring GPU inference.

Shared fixtures in `conftest.py` provide isolated PostgreSQL
sessions and FastAPI test clients.

### Backend Test Results

```powershell
python -m pytest -v
```

| Test Suite | Passed |
| --- | ---: |
| Phase 1 and Phase 2 | 41 |
| Document validation and extraction | 16 |
| Document chunking | 10 |
| Embedding service | 13 |
| Document ingestion | 6 |
| Semantic similarity search | 10 |
| Knowledge Base API integration | 18 |
| **Total** | **114** |

All 114 tests passed with zero warnings.

The test database contained zero tickets, documents and
document chunks after execution, confirming test isolation.

### Manual Verification

- Local embedding generation with 100% GPU model allocation.
- Document uploads through Swagger UI and React.
- Duplicate detection and invalid file rejection.
- A Markdown policy generating two stored chunks with
  1024-dimensional embeddings.
- Passage previews and semantic search.
- Document deletion and cascading chunk removal.
- Existing ticket management functionality.

### Frontend Verification

```powershell
npm run build
npm run lint
```

Both checks passed.

## 13. Limitations and Design Decisions

- Processing is synchronous to avoid introducing background
  workers and task queues.
- Unexpected application interruptions may leave documents
  marked as Processing. They can be deleted and re-uploaded.
- Word-based chunking does not directly measure model token
  counts or preserve every sentence boundary.
- PDF extraction does not support OCR or encrypted files.
- Exact vector search is used without specialized vector indexes.
- Retrieval thresholds have not yet been optimized.
- Automated tests verify retrieval logic, not real-world
  semantic accuracy.

Retrieval quality, similarity thresholds and AI-generated
answers will be evaluated during Phase 4.

## 14. Conclusion

Phase 3 establishes a functional knowledge base with document
ingestion, local embedding generation, persistent vector
storage and semantic retrieval.

Employees can manage and search documents directly through
the React interface.

The retrieved passages will be provided to the language
model during Phase 4 to generate document-grounded answers
with source citations.

**Status: Complete.**