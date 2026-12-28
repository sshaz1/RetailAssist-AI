# Phase 2 — Ticket Management

## 1. Objective

Implement a full-stack ticket management system that allows
retail employees to create, view, search, filter and update
support tickets.

The ticket service will later be reused by the AI assistant
to retrieve ticket information and create tickets following
employee confirmation.

## 2. Architecture

```mermaid
flowchart TD
    A[React Frontend] <-->|HTTP and JSON| B[FastAPI Endpoints]
    B <--> C[Pydantic Schemas]
    B <--> D[Ticket Service]
    D <--> E[SQLAlchemy ORM]
    E <-->|psycopg| F[(PostgreSQL)]
```

| Layer | Responsibility |
| --- | --- |
| React | Displays tickets and handles user interactions. |
| FastAPI | Processes HTTP requests and returns responses. |
| Pydantic | Validates inputs and defines API response structures. |
| Ticket Service | Contains ticket management logic. |
| SQLAlchemy | Translates Python database operations into SQL. |
| psycopg | Communicates with PostgreSQL. |
| PostgreSQL | Stores ticket records. |
| Alembic | Tracks and applies database structure changes. |

Separating responsibilities makes the application easier
to maintain, test and extend.

## API Architecture and Routing

### What Is a Router?

A router (`APIRouter`) is a FastAPI component that groups related
API endpoints into separate modules.

RetailAssist AI organizes its endpoints by feature:

| Router | Responsibility |
| --- | --- |
| Ticket router | Ticket management |
| Documents router | Knowledge base management |
| Assistant router | AI assistant interactions |

All routers belong to the same FastAPI application and run on
the same backend server.

### Without Routers

Every endpoint would need to be registered directly with the
FastAPI application, typically inside `main.py`.

```python
app = FastAPI()

@app.get("/api/tickets")
def list_tickets():
    ...

@app.get("/api/documents")
def list_documents():
    ...

@app.post("/api/assistant/message")
def assistant_message():
    ...
```

Although this works, `main.py` becomes increasingly difficult
to maintain as more endpoints and features are introduced.

### With Routers

Related endpoints are defined in separate modules using
FastAPI's `APIRouter` class.

```python
router = APIRouter(
    prefix="/api/tickets",
    tags=["Tickets"],
)

@router.get("")
def list_tickets():
    ...

@router.get("/{ticket_id}")
def get_ticket(ticket_id: int):
    ...
```

- `prefix`: Adds a common URL prefix to all router endpoints.
- `tags`: Groups endpoints in Swagger UI.
- `@router.get()`: Registers a GET endpoint with the router.

The example creates the following endpoints:

- `GET /api/tickets`
- `GET /api/tickets/{ticket_id}`

The routers are imported and registered in `main.py`:

```python
app.include_router(ticket_router)
app.include_router(documents_router)
app.include_router(assistant_router)
```

`include_router()` registers the router's endpoints with the
main FastAPI application, making them accessible to clients.

### Application Architecture

```mermaid
flowchart TD
    A[React Frontend] <-->|HTTP and JSON| B[FastAPI - main.py]

    B --> C[Ticket Router]
    B --> D[Documents Router]
    B --> E[Assistant Router]

    C --> F[Ticket CRUD]
    D --> G[Document Services]
    E --> H[RAG and AI Services]
```

### Request Flow

When the frontend sends an HTTP request, FastAPI matches its
URL and HTTP method to the appropriate registered endpoint.

```mermaid
flowchart LR
    A[Frontend] --> B[FastAPI]
    B --> C[Matching Endpoint]
    C --> D[Business Logic]
    D --> E[HTTP Response]
    E --> A
```

For example, a request to `GET /api/tickets` executes the
ticket listing endpoint registered through the ticket router.

### Why Use Routers?

Routers are not mandatory, but they improve application
organization through:

- **Modularity:** Separates features into independent modules.
- **Separation of concerns:** Groups related responsibilities.
- **Maintainability:** Keeps `main.py` small and organized.
- **Scalability:** Allows new features without overcrowding
  existing modules.
- **Documentation:** Groups related endpoints in Swagger UI.

Routers organize API endpoints without requiring separate
applications or servers.

## 3. Database Model

**File:** `backend/app/models/ticket.py`

A SQLAlchemy model defines how a ticket is represented in
Python and stored in PostgreSQL.

SQLAlchemy is an Object-Relational Mapper (ORM), allowing
database records to be managed using Python objects instead
of manually writing SQL for every operation.

### Ticket Fields

| Field | Purpose |
| --- | --- |
| `id` | Unique, automatically generated ticket identifier. |
| `title` | Short summary of the issue. |
| `description` | Detailed explanation of the issue. |
| `category` | Type of issue. |
| `priority` | Urgency of the issue. |
| `status` | Current stage of the ticket. |
| `source` | Whether the ticket originated manually or through AI. |
| `created_at` | Ticket creation timestamp. |
| `updated_at` | Last modification timestamp. |

### Permitted Values

| Field | Values | Default |
| --- | --- | --- |
| Category | Software, Hardware, Network, Access, Other | — |
| Priority | Low, Medium, High | — |
| Status | Open, In Progress, Resolved, Closed | Open |
| Source | Manual, AI | Manual |

PostgreSQL CHECK constraints prevent invalid category,
priority, status and source values from being stored.

## 4. Database Migrations

Alembic manages database structure changes through
version-controlled migration files.

The tickets table was generated from the SQLAlchemy model
and applied to PostgreSQL.

```powershell
alembic revision --autogenerate -m "create tickets table"
alembic upgrade head
```

- `revision --autogenerate` generates a migration by comparing
  the models with the current database structure.
- `upgrade head` applies outstanding migrations.

The existing migration is stored in `backend/migrations/versions/`.
New installations only need to apply existing migrations
rather than generate them again.

The table and its constraints were verified in psql:

```sql
\dt
\d tickets
```

## 5. Pydantic Schemas

**File:** `backend/app/schemas/ticket.py`

Unlike database models, which define how data is stored,
Pydantic schemas control what information can be exchanged
through the API.

| Schema | Purpose |
| --- | --- |
| `TicketCreate` | Validates information required to create a ticket. |
| `TicketUpdate` | Validates partial updates to existing tickets. |
| `TicketRead` | Defines information returned by the API. |

Validation includes:

- Required fields and permitted values.
- Title and description length limits.
- Removal of surrounding whitespace.
- Rejection of unknown fields.
- Rejection of empty updates and explicit null values.

Ticket IDs, source and timestamps cannot be assigned
directly through manual ticket creation or editing.

## 6. Ticket Service Layer

**File:** `backend/app/services/ticket.py`

The service layer receives validated data, performs database
operations through SQLAlchemy and returns the results.

| Function | Purpose |
| --- | --- |
| `create_ticket()` | Create and store a ticket. |
| `get_ticket()` | Retrieve a ticket by its ID. |
| `list_tickets()` | Retrieve tickets with optional search and filters. |
| `update_ticket()` | Modify an existing ticket. |

### Database Operations

| Operation | Purpose |
| --- | --- |
| `add()` | Register a new object with the database session. |
| `flush()` | Send pending changes to PostgreSQL without committing. |
| `refresh()` | Reload an object's values from the database. |
| `commit()` | Permanently save a transaction. |
| `rollback()` | Undo uncommitted changes when an operation fails. |

A database session manages communication with PostgreSQL
and groups related operations into transactions.

## 7. REST API Endpoints

**File:** `backend/app/api/tickets.py`

FastAPI exposes the ticket service through REST endpoints.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/tickets` | Create a ticket. |
| GET | `/api/tickets` | List tickets. |
| GET | `/api/tickets/{id}` | Retrieve an individual ticket. |
| PATCH | `/api/tickets/{id}` | Partially update a ticket. |

### HTTP Status Codes

| Code | Meaning |
| --- | --- |
| 200 | Successful retrieval or update. |
| 201 | Ticket successfully created. |
| 404 | Requested ticket was not found. |
| 422 | Invalid request data or parameters. |

Endpoints were manually verified through Swagger UI:

`http://localhost:8000/docs`

### Search, Filtering and Pagination

The list endpoint supports:

- Case-insensitive search across titles and descriptions.
- Filtering by category, priority, status and source.
- Combining multiple filters.
- Ordering tickets from newest to oldest.
- Pagination using `limit` and `offset`.

Example:

```http
GET /api/tickets?category=Hardware&status=Open&limit=10
```

Pagination limits the number of records returned rather
than retrieving every ticket from the database.

## 8. Ticket Management Frontend

The frontend uses React, TypeScript and Tailwind CSS to
provide an interactive ticket management interface.

### Component Architecture

| File | Responsibility |
| --- | --- |
| `App.tsx` | Root application component and navigation. |
| `pages/TicketsPage.tsx` | Coordinates ticket data, state and user interactions. |
| `components/tickets/TicketFilters.tsx` | Provides search and filtering controls. |
| `components/tickets/TicketTable.tsx` | Displays tickets and priority and status badges. |
| `components/tickets/TicketForm.tsx` | Reusable ticket creation and editing form. |
| `api/tickets.ts` | Handles HTTP communication with FastAPI. |
| `types/ticket.ts` | Defines TypeScript types corresponding to backend schemas. |

```mermaid
flowchart TD
    A[App.tsx] --> B[TicketsPage.tsx]
    B --> C[TicketFilters.tsx]
    B --> D[TicketTable.tsx]
    B --> E[TicketForm.tsx]
    B --> F[api/tickets.ts]
    E --> F
    F <-->|HTTP and JSON| G[FastAPI]
    G <--> H[(PostgreSQL)]
```

React components divide the interface into reusable pieces.

State stores information that changes while the application
runs. Props allow parent components to pass data and
callback functions to child components.

### API Communication

The browser's native `fetch()` function sends HTTP requests
and receives JSON responses.

During development, the Vite proxy forwards `/api` requests
to the FastAPI server on port 8000.

### Search and Pagination

Search and filtering are performed by the backend instead
of downloading every ticket and filtering them in the browser.

The frontend requests 11 records but displays only 10.
The additional record determines whether another page exists.

Draft filters are stored separately from applied filters,
preventing unnecessary requests while employees enter values.

### Ticket Creation and Editing

A single reusable `TicketForm` component supports both
creation and editing.

| Behaviour | Creation | Editing |
| --- | --- | --- |
| HTTP method | POST | PATCH |
| Initial values | Default values | Existing ticket data |
| Status | Open by default | Editable |
| Metadata | Assigned by backend | Read-only |

Submission controls are disabled while API requests are
processing to reduce accidental repeated submissions.

Successful operations refresh the ticket list.
Invalid inputs and API failures display error messages.

## 9. Ticket Creation Workflow

The following sequence demonstrates how the frontend,
backend and database work together.

```mermaid
sequenceDiagram
    participant U as Employee
    participant R as React
    participant F as FastAPI
    participant P as Pydantic
    participant S as Ticket Service
    participant O as SQLAlchemy
    participant D as PostgreSQL

    U->>R: Enter ticket details
    R->>F: POST /api/tickets
    F->>P: Validate request data
    P-->>F: Validated data
    F->>S: Create ticket
    S->>O: Create ORM object
    O->>D: Execute SQL INSERT through psycopg
    D-->>O: Return stored ticket information
    O->>D: Commit transaction
    O-->>S: Ticket object
    S-->>F: Created ticket
    F-->>R: HTTP 201 and ticket JSON
    R->>F: GET /api/tickets
    F-->>R: Updated ticket list
    R-->>U: Display created ticket
```

The same architecture handles ticket updates, retrieval,
search and filtering.

## 10. Testing and Verification

Three levels of backend testing were implemented.

| Test Type | Purpose |
| --- | --- |
| Schema tests | Verify input validation. |
| Service unit tests | Verify individual functions using mocked database operations. |
| API integration tests | Verify the API and service layer using real PostgreSQL operations. |

Mocking replaces a real dependency with a controlled
substitute, allowing individual functions to be tested independently.

### Test Database

| Setting | Value |
| --- | --- |
| Database | `retailassist_test` |
| Database user | `retailassist_test_app` |
| Credentials | `backend/.env.test` |

Test credentials are excluded from Git.

Alembic automatically applies existing migrations to the
test database. FastAPI dependency overrides redirect
requests away from the application database.

Each integration test runs inside an isolated transaction.
SQLAlchemy savepoints allow application code to commit
changes while the test fixture retains the ability to
roll back those changes afterward.

### Backend Test Results

```powershell
python -m pytest -v
```

| Test Suite | Passed |
| --- | ---: |
| Health endpoints | 3 |
| Ticket schemas | 18 |
| Ticket service unit tests | 8 |
| Ticket API integration tests | 12 |
| **Total at Phase 2 completion** | **41** |

The test database contained zero tickets after execution,
confirming successful transaction rollback and test isolation.

The database and API client fixtures were later moved into
`conftest.py` during Phase 3 for reuse across integration tests.

### Frontend Verification

```powershell
npm run build
npm run lint
```

The build and ESLint checks passed.

Manual verification confirmed:

- Ticket creation, viewing and editing.
- PostgreSQL data persistence.
- Search and combined filters.
- Pagination and status badges.
- Input validation and API error handling.

## 11. Design Decisions and Limitations

### Duplicate Tickets

Tickets with identical details are intentionally permitted
because separate employees or devices may experience the
same issue.

Each ticket receives a unique ID.

Frontend submission controls reduce accidental repeated
submissions while allowing legitimate duplicate tickets.

### Ticket Deletion

Permanent ticket deletion is not exposed through the API.

Tickets can instead be marked as Closed, preserving their
information for future reference.

### Partial Updates

Editing sends a PATCH request containing only modified fields.

For example:

```json
{
    "status": "In Progress"
}
```

Unspecified editable fields remain unchanged.

### Pagination

Offset-based pagination provides a simple solution for the
current single-user application without requiring an additional
total-record-count query.

### Scope

Ticket management is currently manual. AI-generated ticket
drafts, tool calling and employee confirmation will be
implemented during the AI agent development phase.

## 12. Conclusion

Phase 2 establishes a functional full-stack ticket management
system with persistent PostgreSQL storage, a tested REST API
and an interactive React frontend.

The ticket service provides reusable functionality for
future AI-assisted ticket creation and retrieval.

**Status: Complete.**