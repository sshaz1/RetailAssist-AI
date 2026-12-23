# RetailAssist AI

RetailAssist AI is a full-stack, AI-powered retail employee support assistant designed to help employees find internal policies, understand operational procedures and manage support tickets.

The project uses a fictional Canadian retailer, Northstar Retail, to demonstrate how modern software engineering, Retrieval-Augmented Generation (RAG) and AI agents can address common retail workplace challenges.

## Problem Statement

Retail employees often need to search multiple documents, contact management or request technical assistance when encountering unfamiliar situations.

RetailAssist AI aims to centralize these activities through document-grounded answers, accessible company policies, structured ticket management and AI-assisted workflows.

## Application Features

### Tickets — Implemented

- Create, view and edit support tickets.
- Search tickets by title or description.
- Filter by category, priority, status and source.
- Paginated ticket retrieval.
- Input validation and error handling.
- Persistent PostgreSQL storage.

### Knowledge Base — Implemented

- Upload PDF, TXT and Markdown documents.
- Extract text and generate overlapping document chunks.
- Generate embeddings locally through Ollama.
- Store and search vectors using PostgreSQL and pgvector.
- Prevent duplicate document uploads.
- Preview extracted passages and processing statuses.
- Perform semantic searches with similarity scores.
- Delete documents and associated embeddings.

### AI Assistant — Planned

- Answer employee questions using company documents.
- Provide source citations.
- Retrieve existing ticket information.
- Generate structured ticket drafts.
- Require employee confirmation before creating AI-generated tickets.
- Coordinate tools using a single LangGraph agent.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, Pydantic |
| Database | PostgreSQL, pgvector |
| Database Access | SQLAlchemy, psycopg |
| Database Migrations | Alembic |
| Document Processing | pypdf, python-multipart |
| Local AI Runtime | Ollama |
| Language Model | Qwen3.5 9B |
| Embedding Model | Qwen3 Embedding 0.6B |
| AI Architecture | Semantic retrieval implemented; RAG, LangGraph and tool calling planned |
| Testing | pytest, API integration tests, TypeScript, ESLint |
| Version Control | Git, GitHub |

## Application Architecture

```mermaid
flowchart TD
    A[React Frontend] <-->|REST API| B[FastAPI Backend]
    B --> C[Ticket Service]
    B --> D[Knowledge Base Services]
    C <-->|SQLAlchemy and psycopg| E[(PostgreSQL + pgvector)]
    D <--> E
    D <-->|Embedding API| F[Ollama - Qwen3 Embedding]
    B -.-> G[LangGraph AI Agent]
    G -.-> C
    G -.-> D
    G -.-> H[Ollama - Qwen3.5]
```

The frontend communicates with FastAPI, which validates
requests and executes business logic through service modules.

PostgreSQL stores ticket records, document metadata, extracted
passages and vector embeddings.

Dashed connections represent planned AI integration.

## Knowledge Retrieval Pipeline

```mermaid
flowchart LR
    A[Document] --> B[Text Extraction]
    B --> C[Chunking]
    C --> D[Embedding Model]
    D --> E[(Vector Storage)]
    F[Search Query] --> G[Query Embedding]
    G --> H[Similarity Search]
    E --> H
    H --> I[Relevant Passages]
```

Retrieved passages will be provided to the language model
during Phase 4 to generate grounded answers with citations.

## Local AI Infrastructure

| Component | Specification |
| --- | --- |
| GPU | AMD Radeon RX 9070 XT |
| VRAM | 16 GB |
| GPU Backend | AMD ROCm |
| Language Model | `qwen3.5:9b` |
| Embedding Model | `qwen3-embedding:0.6b` |
| Embedding Dimensions | 1024 |
| Average LLM Generation Speed (Phase 0 benchmark) | 90.94 tokens/second |
| Verified GPU Model Allocation | 100% |

Feasibility testing verified local inference, structured JSON
generation, embeddings, similarity searches and document-grounded
answers with citations.

Embedding generation and semantic retrieval are now integrated
into the application.

All AI processing runs locally through Ollama without paid API
services or cloud infrastructure.

## Development Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| 0 | Planning and Technical Feasibility | Complete |
| 1 | Application Foundation | Complete |
| 2 | Ticket Management | Complete |
| 3 | Knowledge Base and Document Processing | Complete |
| 4 | Generative AI and RAG | Next |
| 5 | AI Agent and Intelligent Automation | Planned |
| 6 | Testing and Refinement | Planned |
| 7 | Local Release and Portfolio Preparation | Planned |

## Testing

The backend currently has 114 passing automated tests
with zero warnings.

| Test Suite | Tests Passed |
| --- | ---: |
| Health endpoints | 3 |
| Ticket schema validation | 18 |
| Ticket service unit tests | 8 |
| Ticket API integration | 12 |
| Document validation and extraction | 16 |
| Document chunking | 10 |
| Embedding service | 13 |
| Document ingestion | 6 |
| Semantic similarity search | 10 |
| Knowledge Base API integration | 18 |
| **Total** | **114** |

Integration tests use an isolated PostgreSQL database.
Database changes are rolled back after each test.

Automated tests mock AI responses for deterministic results.
Real embedding generation has also been verified manually.

The frontend is verified through TypeScript compilation,
ESLint and manual functional testing.

## Sample Data

Fictional Northstar Retail policies are stored in:

`sample_data/knowledge_base/`

These documents support demonstrations, semantic search
testing and reproducible AI evaluation.

Evaluation questions and expected answers are maintained
separately from the knowledge base documents.

## Getting Started

### Prerequisites

- Python
- Node.js and npm
- PostgreSQL and pgvector
- Git
- Ollama

Refer to the environment setup documentation for installation
and configuration instructions.

### Local AI Models

Install the required models through Ollama:

```powershell
ollama pull qwen3-embedding:0.6b
ollama pull qwen3.5:9b
```

The embedding model is required for document ingestion
and semantic search. The language model will be used for
the AI assistant.

### Backend

From the project root:

```powershell
cd backend

python -m venv .venv
.venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt
```

For a new installation, configure `.env` using `.env.example`
and create the required PostgreSQL databases.

Ensure pgvector is enabled in both the application and
integration test databases before applying migrations.

```powershell
alembic upgrade head
python -m uvicorn app.main:app --reload
```

### Frontend

Open another terminal from the project root:

```powershell
cd frontend

npm install
npm run dev
```

### Application URLs

| Service | URL |
| --- | --- |
| React Frontend | http://localhost:5173 |
| FastAPI Backend | http://localhost:8000 |
| Swagger API Documentation | http://localhost:8000/docs |
| Ollama API | http://localhost:11434 |

### Running Tests

From the backend directory with the virtual environment activated:

```powershell
python -m pytest -v
```

The integration test database and `.env.test` must be
configured before running the complete test suite.

From the frontend directory:

```powershell
npm run build
npm run lint
```

## Documentation

| Document | Description |
| --- | --- |
| [Environment Setup](docs/environment-setup.md) | Development environment and system configuration. |
| [pgvector Feasibility](docs/pgvector-feasibility.md) | Vector storage and similarity search experiments. |
| [AI Model Feasibility](docs/ai-model-feasibility.md) | Model selection, benchmarking and RAG experiments. |
| [Phase 1 — Application Foundation](docs/phase-1-application-foundation.md) | Backend, frontend and testing infrastructure. |
| [Phase 2 — Ticket Management](docs/phase-2-ticket-management.md) | Full-stack ticket management and API integration. |
| [Phase 3 — Knowledge Base](docs/phase-3-knowledge-base.md) | Document processing, embeddings and semantic retrieval. |

## Project Scope

RetailAssist AI is a local, single-user portfolio and learning project.

The application uses fictional business information and
demonstrates full-stack engineering, database management,
local AI integration, RAG, intelligent automation and
software testing.

Cloud deployment, enterprise integrations, complex authentication
and multi-agent orchestration are outside the current scope.

The project is not intended to represent a production-ready
enterprise system.