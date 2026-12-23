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