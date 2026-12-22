# RetailAssist AI

RetailAssist AI is a full-stack, AI-powered retail employee support assistant designed to help employees find internal policies, understand operational procedures and manage support tickets.

The project uses a fictional Canadian retailer, Northstar Retail, to demonstrate how modern software engineering, Retrieval-Augmented Generation (RAG) and AI agents can address common retail workplace challenges.

## Problem Statement

Retail employees often need to search multiple documents, contact management or request technical assistance when encountering unfamiliar situations.

RetailAssist AI aims to centralize these activities through:

- Document-grounded answers to employee questions.
- Accessible company policies and operational procedures.
- Structured support ticket management.
- AI-assisted ticket creation with human confirmation.

## Application Features

### Tickets — Implemented

- Create, view and edit support tickets.
- Search tickets by title or description.
- Filter by category, priority, status and source.
- Paginated ticket retrieval.
- Input validation and error handling.
- Persistent PostgreSQL storage.

### Knowledge Base — Planned

- Upload PDF, TXT and Markdown documents.
- Extract and divide document text into searchable passages.
- Generate and store vector embeddings.
- Perform semantic similarity searches.
- Prevent duplicate document uploads.
- View and manage uploaded documents.

### AI Assistant — Planned

- Answer employee questions using company documents.
- Provide citations to supporting document passages.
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
| Local AI Runtime | Ollama |
| Language Model | Qwen3.5 9B |
| AI Architecture | RAG, LangGraph, tool calling |
| Testing | pytest, API integration tests, TypeScript, ESLint |
| Version Control | Git, GitHub |

## Application Architecture

```mermaid
flowchart TD
    A[React Frontend] <-->|REST API and JSON| B[FastAPI Backend]
    B <--> C[Service Layer]
    C <-->|SQLAlchemy and psycopg| D[(PostgreSQL + pgvector)]
    C -.-> E[LangGraph Agent]
    E -.-> F[Ollama Local AI Models]
    E -.-> D
```

The frontend communicates with the backend using HTTP requests.

The backend validates incoming data, executes business logic and
interacts with PostgreSQL through SQLAlchemy.

Dashed connections represent planned AI integration.

## Local AI Infrastructure

AI feasibility testing was completed before application development
to verify that the required models could run locally.

| Component | Specification |
| --- | --- |
| GPU | AMD Radeon RX 9070 XT |
| VRAM | 16 GB |
| GPU Backend | AMD ROCm |
| Language Model | Qwen3.5 9B |
| Embedding Dimensions | 1024 |
| Average Generation Speed | 90.94 tokens/second |
| GPU Model Offloading | 100% |

Feasibility testing successfully verified:

- Local language model inference.
- Structured JSON generation.
- Embedding generation.
- Vector storage and cosine similarity searches.
- Document-grounded answers with citations.
- Responses acknowledging insufficient information.

All AI processing is intended to run locally through Ollama,
without paid API services or cloud infrastructure.

## Development Roadmap

| Phase | Description | Status |
| --- | --- | --- |
| 0 | Planning and Technical Feasibility | Complete |
| 1 | Application Foundation | Complete |
| 2 | Ticket Management | Complete |
| 3 | Knowledge Base and Document Processing | Next |
| 4 | Generative AI and RAG | Planned |
| 5 | AI Agent and Intelligent Automation | Planned |
| 6 | Testing and Refinement | Planned |
| 7 | Local Release and Portfolio Preparation | Planned |

## Testing

The backend currently has 41 passing automated tests.

| Test Suite | Tests Passed |
| --- | ---: |
| Health endpoints | 3 |
| Ticket schema validation | 18 |
| Ticket service unit tests | 8 |
| Ticket API integration tests | 12 |
| **Total** | **41** |

Integration tests use an isolated PostgreSQL database.
Database changes are rolled back after each test to prevent
test data from affecting the application.

The frontend is verified through TypeScript compilation,
ESLint and manual functional testing.

## Getting Started

### Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- pgvector
- Git
- Ollama (for AI functionality)

Refer to the environment setup documentation for installation
and configuration instructions.

### Backend

From the project root:

```powershell
cd backend

python -m venv .venv
.venv\Scripts\Activate.ps1

python -m pip install -r requirements.txt
```

For a new installation, create a `.env` file using
`.env.example` and configure the PostgreSQL connection.

Apply database migrations and start the backend:

```powershell
alembic upgrade head
python -m uvicorn app.main:app --reload
```

### Frontend

Open a separate terminal from the project root:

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

### Running Tests

From the backend directory with the virtual environment activated:

```powershell
python -m pytest -v
```

The integration test database and `.env.test` must be configured
before running the complete backend test suite.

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
| [AI Model Feasibility](docs/ai-model-feasibility.md) | Model selection, local inference, benchmarking and RAG experiments. |
| [Phase 1 — Application Foundation](docs/phase-1-application-foundation.md) | Backend, frontend, database connectivity and testing infrastructure. |
| [Phase 2 — Ticket Management](docs/phase-2-ticket-management.md) | Full-stack ticket management and integration testing. |

## Project Scope

RetailAssist AI is a local, single-user portfolio and learning project.

The application uses fictional business information and focuses on:

- Modern full-stack software development.
- REST API design and database management.
- Retrieval-Augmented Generation.
- Local language models and embeddings.
- AI agents and intelligent automation.
- Software testing and technical documentation.

Cloud deployment, enterprise integrations, complex authentication
and multi-agent orchestration are outside the current project scope.

The project is not intended to represent a production-ready
enterprise system.