# Phase 1 — Application Foundation

## 1. Objective

Establish the application structure, backend, database connectivity
and development environment for RetailAssist AI.

## 2. Project Structure

The project uses a **monorepo**, meaning the frontend, backend
and documentation are maintained in a single Git repository.

```text
RetailAssist-AI/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── database.py
│   │   └── main.py
│   ├── migrations/
│   ├── tests/
│   ├── .venv/
│   ├── .env
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
├── frontend/
├── docs/
├── .gitignore
└── README.md
```

## 3. Python Virtual Environment

A virtual environment isolates project dependencies from other
Python projects and prevents package version conflicts.

Python 3.12 was selected for broad library compatibility.

```powershell
# Create the virtual environment.
py -3.12 -m venv .venv

# Activate the environment.
.\.venv\Scripts\Activate.ps1

# Verify the selected Python interpreter.
python --version
```

### Dependencies

```powershell
pip install fastapi uvicorn pydantic-settings sqlalchemy "psycopg[binary]" alembic

# Record installed dependencies and their versions.
python -m pip freeze | Set-Content -Encoding ascii requirements.txt
```

Other developers can recreate the environment using:

```powershell
pip install -r requirements.txt
```

## 4. Backend Initialization

FastAPI is a Python framework for building APIs.
Uvicorn runs the FastAPI application as an HTTP server.

An API allows the frontend and backend to communicate
through requests and responses.

The application is initialized in `app/main.py`.

```powershell
# Start the development server with automatic reloading.
python -m uvicorn app.main:app --reload
```

### Verification

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

Response:

```json
{
  "status": "healthy",
  "service": "RetailAssist AI API"
}
```

Swagger UI provides automatically generated, interactive API
documentation for testing endpoints.

Address: http://127.0.0.1:8000/docs

**Status:** Passed.

## 5. PostgreSQL Database

A separate application database was created to keep application
data isolated from Phase 0 experiments.

| Database | Purpose |
| --- | --- |
| retailassist_vector_test | Feasibility experiments |
| retailassist | Application data |

A dedicated database user was created so the application
does not require administrator privileges.

```sql
CREATE ROLE retailassist_app WITH LOGIN;

-- Set the user's password interactively.
\password retailassist_app

CREATE DATABASE retailassist OWNER retailassist_app;

-- Connect to the application database.
\c retailassist

-- Enable vector storage and similarity searches.
CREATE EXTENSION IF NOT EXISTS vector;
```

The application user's connection and pgvector installation
were successfully verified.

**Status:** Passed.

## 6. Environment Configuration

Environment variables separate application configuration
from source code, preventing credentials from being hardcoded.

| File | Purpose |
| --- | --- |
| `.env` | Private configuration and credentials |
| `.env.example` | Public configuration template |
| `config.py` | Loads and validates configuration |

Pydantic Settings reads values from `.env` and validates them
against their expected data types.

For example, the database port is converted to an integer,
while `SecretStr` masks the password when displayed.

```mermaid
flowchart LR
    A[.env] --> B[config.py]
    B --> C[Validated Settings]
    C --> D[FastAPI]
    C --> E[SQLAlchemy]
    C --> F[Future Ollama Integration]
```

The `.env` file and virtual environment are excluded from
Git through `.gitignore`.

**Status:** Passed.

## 7. Database Integration

SQLAlchemy is an **Object-Relational Mapper (ORM)** that allows
Python classes to represent database tables and Python objects
to represent database records.

Psycopg is the PostgreSQL driver responsible for communicating
with the database.

```mermaid
flowchart LR
    A[FastAPI] <--> B[SQLAlchemy]
    B <--> C[Psycopg]
    C <--> D[(PostgreSQL)]
```

The database connection is configured in `app/database.py`.

| Component | Purpose |
| --- | --- |
| `database_url` | Connection details loaded from configuration |
| `engine` | Manages database connections |
| `SessionLocal` | Creates database sessions |
| `Base` | Parent class for future database models |
| `get_db()` | Provides and closes database sessions |

A **connection pool** reuses existing database connections.

A **session** manages database operations within a unit of work.

### Verification

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health/db
```

Response:

```json
{
  "status": "healthy",
  "database": "connected"
}
```

The endpoint executes `SELECT 1` to verify that the backend
can communicate with PostgreSQL.

**Status:** Passed.

## 8. Database Migrations

A database schema defines its tables, columns and relationships.

Alembic manages changes to this schema through version-controlled
migration scripts, similar to how Git tracks source code changes.

### Initialization

```powershell
# Initialize the migration environment.
python -m alembic init migrations
```

Alembic was configured to reuse the SQLAlchemy engine,
application settings and ORM metadata.

| File | Purpose |
| --- | --- |
| `alembic.ini` | Migration configuration |
| `migrations/env.py` | Database and ORM integration |
| `script.py.mako` | Migration generation template |
| `migrations/versions/` | Version-controlled migration scripts |

### Initial Migration

```powershell
# Generate the initial migration.
python -m alembic revision -m "initialize database migrations"

# Apply the latest migration.
python -m alembic upgrade head

# Verify the active migration revision.
python -m alembic current
```

Alembic stores the applied revision in the `alembic_version` table.

The initial migration establishes migration history without
creating feature-specific application tables.

**Status:** Passed.

## 9. Local Services

| Service | Port | Status |
| --- | --- | --- |
| FastAPI | 8000 | Verified |
| PostgreSQL | 5432 | Verified |
| Ollama | 11434 | Verified in Phase 0 |
| Vite | 5173 | Pending |

## 10. Frontend Initialization

The frontend was initialized using React, TypeScript, Vite
and Tailwind CSS.

| Technology | Purpose |
| --- | --- |
| React | Builds reusable and interactive UI components |
| TypeScript | Adds type safety to JavaScript |
| Vite | Development server and build tool |
| Tailwind CSS | Utility-based styling |
| ESLint | Detects code quality issues |
| npm | Manages JavaScript dependencies |

### Initialization

```powershell
# Initialize a React project with TypeScript.
npm create vite@latest . -- --template react-ts

# Install dependencies and Tailwind CSS.
npm install
npm install tailwindcss @tailwindcss/vite

# Start the development server.
npm run dev
```

ESLint was selected for linting. Vite DevTools was not enabled
to keep the initial setup minimal.

Tailwind CSS was configured through its Vite plugin.

A temporary React component was created to verify that
the frontend rendered and applied CSS styles correctly.

### Verification

```powershell
npm run build
npm run lint
```

Both the production build and lint checks passed.

Status: Complete.

## 11. Frontend-Backend Communication

The React frontend communicates with FastAPI through
HTTP requests and JSON responses.

A Vite development proxy forwards requests beginning
with `/api` to the backend running on port 8000.

```mermaid
flowchart LR
    A[React Frontend :5173] <-->|HTTP and JSON| B[Vite Proxy]
    B <-->|HTTP and JSON| C[FastAPI :8000]
    C <--> D[(PostgreSQL :5432)]
```

### API Client

The `src/api/health.ts` module uses the browser's Fetch API
to request the backend health endpoint.

API requests are separated from React components to improve
maintainability and allow request logic to be reused.

### React Concepts

- **Component:** A reusable piece of the user interface.
- **JSX:** HTML-like syntax used inside React components.
- **State:** Information maintained by a component that can change.
- **useState:** A React Hook for storing and updating state.
- **useEffect:** A Hook for synchronizing with external systems.
- **Conditional rendering:** Displaying different content based on state.

The application checks the backend when the page loads and
updates its interface according to the response.

### Verification

| Test | Status |
| --- | --- |
| Frontend rendering | Passed |
| Backend health request | Passed |
| Database health request through proxy | Passed |
| Connection failure handling | Passed |
| TypeScript compilation | Passed |
| Production build | Passed |
| ESLint checks | Passed |

The proxy currently operates through Vite's development server.
The health check runs when the page loads rather than continuously.

Status: Complete.

## 12. Progress

| Milestone | Status |
| --- | --- |
| Repository structure | Complete |
| Python virtual environment | Complete |
| FastAPI initialization | Complete |
| Application configuration | Complete |
| PostgreSQL application database | Complete |
| SQLAlchemy integration | Complete |
| Alembic migration infrastructure | Complete |
| Frontend initialization | Complete |
| Frontend-backend integration | Complete |
| Automated testing | Pending |

The backend foundation is operational. FastAPI can receive
requests, load validated configuration and communicate with
PostgreSQL.

The next step is initializing the frontend using React,
TypeScript, Vite and Tailwind CSS.

## References

- [FastAPI](https://fastapi.tiangolo.com/)
- [Python Virtual Environments](https://docs.python.org/3.12/library/venv.html)
- [Pydantic Settings](https://docs.pydantic.dev/latest/concepts/pydantic_settings/)
- [PostgreSQL](https://www.postgresql.org/docs/17/)
- [SQLAlchemy](https://docs.sqlalchemy.org/)
- [Psycopg](https://www.psycopg.org/)
- [Alembic](https://alembic.sqlalchemy.org/)