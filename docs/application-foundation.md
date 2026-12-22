# Phase 1 — Application Foundation

## 1. Objective

Establish a working local application foundation for RetailAssist AI,
including the frontend, backend, database, configuration and automated
testing infrastructure.

## 2. Architecture

RetailAssist AI uses a **monorepo**, meaning the frontend, backend
and documentation are maintained in a single Git repository.

```mermaid
flowchart TD
    A[React Frontend] <-->|HTTP and JSON| B[Vite Development Proxy]
    B <--> C[FastAPI Backend]
    D[Pydantic Settings] --> C
    C <--> E[SQLAlchemy and Psycopg]
    E <--> F[(PostgreSQL + pgvector)]
    G[Alembic Migrations] --> F
    C -.->|Future AI Integration| H[Ollama]
```

| Service | Port | Status |
| --- | --- | --- |
| React / Vite | 5173 | Verified |
| FastAPI | 8000 | Verified |
| PostgreSQL | 5432 | Verified |
| Ollama | 11434 | Verified in Phase 0 |

All services run locally without paid APIs or cloud infrastructure.

### Project Structure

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
│   │   ├── conftest.py
│   │   └── test_health.py
│   ├── .venv/
│   ├── .env
│   ├── .env.example
│   ├── alembic.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── health.ts
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts
├── docs/
├── .gitignore
└── README.md
```

## 3. Python Environment

A **virtual environment** isolates a project's Python dependencies,
preventing conflicts with other projects.

Python 3.12 was selected for broad library compatibility.

```powershell
# Run from the backend directory.
py -3.12 -m venv .venv

# Activate and verify the environment.
.\.venv\Scripts\Activate.ps1
python --version
```

### Backend Dependencies

| Technology | Purpose |
| --- | --- |
| FastAPI | Builds REST APIs |
| Uvicorn | Runs the backend HTTP server |
| Pydantic | Validates structured data |
| Pydantic Settings | Loads application configuration |
| SQLAlchemy | Manages database operations |
| Psycopg | Communicates with PostgreSQL |
| Alembic | Manages database migrations |
| pytest | Executes automated tests |
| httpx2 | Supports Starlette's TestClient |

```powershell
# Install the primary backend and testing dependencies.
python -m pip install fastapi uvicorn pydantic-settings sqlalchemy "psycopg[binary]" alembic pytest httpx2

# Record installed dependencies and versions.
python -m pip freeze | Set-Content -Encoding ascii requirements.txt

# Recreate the environment from recorded dependencies.
python -m pip install -r requirements.txt
```

## 4. Backend Initialization

An **API** allows software components to communicate through
defined requests and responses.

FastAPI defines the application endpoints, while Uvicorn runs
the application as an HTTP server.

```powershell
# Start FastAPI with automatic development reloading.
python -m uvicorn app.main:app --reload
```

### Health Endpoint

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
documentation for inspecting and testing endpoints.

Address: http://127.0.0.1:8000/docs

**Status:** Passed.

## 5. PostgreSQL Database

A separate application database keeps production-intended
application records isolated from feasibility experiments.

| Database | Purpose |
| --- | --- |
| retailassist_vector_test | Phase 0 experiments |
| retailassist | Application data |

A dedicated database user allows the application to connect
without PostgreSQL superuser privileges.

```powershell
# Connect as the PostgreSQL administrator.
psql -h localhost -p 5432 -U postgres -d postgres
```

```sql
-- Create the application user and set its password.
CREATE ROLE retailassist_app WITH LOGIN;
\password retailassist_app

-- Create and connect to the application database.
CREATE DATABASE retailassist OWNER retailassist_app;
\c retailassist

-- Enable pgvector for vector storage and similarity searches.
CREATE EXTENSION IF NOT EXISTS vector;
```

The application database, dedicated user and pgvector
installation were successfully verified.

**Status:** Passed.

## 6. Application Configuration

Environment variables separate configuration from source code
and prevent credentials from being hardcoded.

| File | Purpose |
| --- | --- |
| `.env` | Private configuration and credentials |
| `.env.example` | Public configuration template |
| `config.py` | Loads and validates configuration |

Pydantic Settings loads environment variables and `.env` values
into a centralized settings object.

Values are converted to their expected types. For example,
the database port becomes an integer, while `SecretStr` masks
the password when displayed.

`SecretStr` does not encrypt the underlying password.

Configuration includes database connection details, the Ollama
server URL and the selected AI models.

Private configuration, virtual environments, caches, frontend
dependencies and build outputs are excluded through `.gitignore`.

**Status:** Passed.

## 7. Database Integration

SQLAlchemy is an **Object-Relational Mapper (ORM)** that allows
Python classes to represent database tables and objects to
represent individual records.

Psycopg is the database driver that communicates with PostgreSQL.

The connection infrastructure is defined in `app/database.py`.

| Component | Purpose |
| --- | --- |
| `database_url` | Connection details loaded from configuration |
| `engine` | Manages database connections and pooling |
| `SessionLocal` | Creates database sessions |
| `Base` | Parent class for future ORM models |
| `get_db()` | Provides and closes database sessions |

A **connection pool** reuses existing database connections.

A **session** manages a unit of database work, such as retrieving
or updating records.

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

If the database connection fails, the endpoint returns
HTTP 503 (Service Unavailable).

**Status:** Passed.

## 8. Database Migrations

A database **schema** defines its tables, columns, relationships
and constraints.

Alembic tracks and applies schema changes through version-controlled
migration scripts.

```powershell
# Initialize Alembic.
python -m alembic init migrations

# Generate and apply the initial migration.
python -m alembic revision -m "initialize database migrations"
python -m alembic upgrade head

# Verify the active migration revision.
python -m alembic current
```

| File | Purpose |
| --- | --- |
| `alembic.ini` | Migration configuration |
| `migrations/env.py` | Database and ORM integration |
| `script.py.mako` | Migration generation template |
| `migrations/versions/` | Individual migration scripts |

Alembic reuses the application's database configuration,
SQLAlchemy engine and ORM metadata.

The `alembic_version` table records the applied migration revision.

The initial migration establishes migration history without
creating feature-specific application tables. pgvector was
enabled separately as a database prerequisite.

**Status:** Passed.

## 9. Frontend Initialization

| Technology | Purpose |
| --- | --- |
| React | Builds reusable, interactive UI components |
| TypeScript | Adds type safety to JavaScript |
| Vite | Development server and build tool |
| Tailwind CSS | Styles components using utility classes |
| ESLint | Detects code quality issues |
| npm | Manages JavaScript dependencies |

```powershell
# Run from the frontend directory.
npm create vite@latest . -- --template react-ts
npm install

# Install Tailwind CSS and its Vite plugin.
npm install tailwindcss @tailwindcss/vite

# Start the development server.
npm run dev
```

ESLint was selected for linting. Vite DevTools was not enabled
to keep the initial development setup minimal.

Tailwind CSS v4 was configured through its Vite plugin.

### Dependency Management

- `package.json` defines dependencies and available commands.
- `package-lock.json` records exact dependency versions.
- `node_modules/` contains installed dependencies and is excluded
  from Git.

### Verification

```powershell
npm run build
npm run lint
```

The frontend rendered successfully, and the production build
and lint checks passed.

**Status:** Passed.

## 10. Frontend-Backend Communication

The frontend sends HTTP requests to FastAPI and receives JSON responses.

A Vite **development proxy** forwards requests beginning with `/api`
to the backend running on port 8000.

```text
Browser (5173) → Vite Proxy → FastAPI (8000)
Browser        ← JSON       ← FastAPI
```

The `src/api/health.ts` module uses the browser's Fetch API
to request the backend health endpoint.

Separating API requests from UI components improves maintainability
and allows request logic to be reused.

### React Concepts

| Concept | Description |
| --- | --- |
| Component | Reusable piece of the user interface |
| JSX | HTML-like syntax used inside React components |
| State | Information that changes during application execution |
| useState | Hook for storing and updating component state |
| useEffect | Hook for synchronizing with external systems |
| Conditional rendering | Displays different content based on state |

The application checks the backend when the page loads and
displays one of three connection states: checking, connected
or disconnected.

An `AbortController` cancels pending requests during component cleanup.

### Verification

- Successful backend health request.
- Database health endpoint accessible through the Vite proxy.
- Backend connection failures handled gracefully.
- Frontend build and lint checks passed.

The health check runs on page load rather than continuously.
The proxy is currently limited to Vite's development server.

**Status:** Passed.

## 11. Automated Testing

Automated tests verify application behavior without requiring
repeated manual checks.

### Testing Concepts

- **Arrange, Act, Assert:** Prepare conditions, execute functionality
  and compare results against expectations.
- **Mocking:** Replace real dependencies with simulated versions.
- **Monkeypatching:** Temporarily replace functions or attributes
  during a test.
- **Regression testing:** Verify existing functionality continues
  working after code changes.

pytest and FastAPI's TestClient were used to test API endpoints
without starting Uvicorn.

Database connections were mocked to simulate successful and
failed connections without requiring a live database.

### Verification

```powershell
# Execute all backend tests.
python -m pytest -v

# Verify dependency compatibility.
python -m pip check
```

| Test | Expected Result | Status |
| --- | --- | --- |
| API health endpoint | HTTP 200 | Passed |
| Database connection success (mocked) | HTTP 200 | Passed |
| Database connection failure (mocked) | HTTP 503 | Passed |

The initial test run completed with three passing tests in
0.84 seconds.

A Starlette deprecation warning was resolved by migrating
TestClient's HTTP client dependency from httpx to httpx2.

Actual database connectivity was verified separately.

**Status:** Passed.

## 12. Final Verification

| Milestone | Status |
| --- | --- |
| Repository structure | Complete |
| Python virtual environment | Complete |
| FastAPI backend | Complete |
| Application configuration | Complete |
| PostgreSQL application database | Complete |
| SQLAlchemy and Alembic | Complete |
| Frontend initialization | Complete |
| Frontend-backend communication | Complete |
| Automated testing foundation | Complete |
| Final verification | Complete |

## 13. Conclusion

Phase 1 has successfully established the application foundation.

The React frontend communicates with FastAPI, which connects
to PostgreSQL using SQLAlchemy. Application configuration,
database migrations and automated testing are operational.

The application remains entirely local and requires no paid
services.

Feature-specific database tables, ticket functionality,
document management and AI integration will be implemented
in subsequent phases.

**Phase 1 Status: Complete.**

**Next Phase: Ticket Management.**

## References

- [Python Virtual Environments](https://docs.python.org/3.12/library/venv.html)
- [FastAPI](https://fastapi.tiangolo.com/)
- [Pydantic Settings](https://docs.pydantic.dev/latest/concepts/pydantic_settings/)
- [PostgreSQL](https://www.postgresql.org/docs/17/)
- [SQLAlchemy](https://docs.sqlalchemy.org/)
- [Psycopg](https://www.psycopg.org/)
- [Alembic](https://alembic.sqlalchemy.org/)
- [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [pytest](https://docs.pytest.org/)
- [Starlette TestClient](https://starlette.dev/testclient/)