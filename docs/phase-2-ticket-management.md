# Phase 2 — Ticket Management

## 1. Objective

Implement a ticket management system that allows retail employees to
create, retrieve, search, filter and update support tickets.

This phase establishes the functionality that the AI assistant will
later use to create tickets and retrieve their information.

## 2. Architecture

The application separates responsibilities into different layers.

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
| FastAPI | Receives HTTP requests and returns responses. |
| Pydantic | Validates incoming data and defines response structures. |
| Ticket Service | Contains ticket management logic. |
| SQLAlchemy | Translates Python database operations into SQL. |
| psycopg | Communicates with PostgreSQL. |
| PostgreSQL | Permanently stores ticket records. |
| Alembic | Tracks and applies database structure changes. |

Separating these responsibilities makes the application easier
to maintain, test and extend.

## 3. Database Model

**File:** `backend/app/models/ticket.py`

A SQLAlchemy model defines how a ticket is represented in Python
and how it is stored in PostgreSQL.

SQLAlchemy is an Object-Relational Mapper (ORM). It allows us to
interact with database records using Python objects instead of
manually writing SQL for every operation.

### Ticket Fields

| Field | Purpose |
| --- | --- |
| `id` | Unique, automatically generated ticket identifier. |
| `title` | Short summary of the issue. |
| `description` | Detailed explanation of the issue. |
| `category` | Type of issue. |
| `priority` | Urgency of the issue. |
| `status` | Current stage of the ticket. |
| `source` | Whether the ticket was created manually or through AI. |
| `created_at` | When the ticket was created. |
| `updated_at` | When the ticket was last updated. |

### Permitted Values

| Field | Values | Default |
| --- | --- | --- |
| Category | Software, Hardware, Network, Access, Other | — |
| Priority | Low, Medium, High | — |
| Status | Open, In Progress, Resolved, Closed | Open |
| Source | Manual, AI | Manual |

PostgreSQL CHECK constraints prevent invalid category, priority,
status and source values from being stored in the database.

## 4. Database Migrations

Alembic manages changes to the database structure over time.

Instead of manually creating the tickets table, a migration was
generated from the SQLAlchemy model and applied to PostgreSQL.

### Migration Commands

```powershell
alembic revision --autogenerate -m "create tickets table"
alembic upgrade head
```

- `revision --autogenerate` compares the models with the current
  database structure and generates a migration.
- `upgrade head` applies all outstanding migrations.

The migration was verified in PostgreSQL using:

```sql
\dt
\d tickets
```

The tickets table and its constraints were successfully created.

## 5. Pydantic Schemas

**File:** `backend/app/schemas/ticket.py`

Schemas define how ticket information is exchanged through the API.

Unlike database models, which define how data is stored, schemas
control what information users can provide and receive.

| Schema | Purpose |
| --- | --- |
| `TicketCreate` | Validates the information required to create a ticket. |
| `TicketUpdate` | Validates partial updates to an existing ticket. |
| `TicketRead` | Defines the ticket information returned by the API. |

Validation includes:

- Required fields.
- Permitted category, priority and status values.
- Title and description length limits.
- Removal of surrounding whitespace.
- Rejection of unknown fields.
- Rejection of empty updates and explicit null values.

Users cannot directly assign ticket IDs, timestamps or the
source of a manually created ticket.

## 6. Ticket Service Layer

**File:** `backend/app/services/ticket.py`

The service layer contains the application's ticket management logic.

It receives validated data from the API, interacts with the
database through SQLAlchemy and returns the results.

| Function | Purpose |
| --- | --- |
| `create_ticket()` | Create and store a new ticket. |
| `get_ticket()` | Retrieve a ticket by its ID. |
| `list_tickets()` | Retrieve tickets with optional search and filters. |
| `update_ticket()` | Modify an existing ticket. |

### Database Operations

| Operation | Purpose |
| --- | --- |
| `add()` | Register a new object with the database session. |
| `flush()` | Send pending changes to the database without committing them. |
| `refresh()` | Reload an object's values from the database. |
| `commit()` | Permanently save the transaction. |
| `rollback()` | Undo uncommitted changes when an operation fails. |

## 7. REST API Endpoints

**File:** `backend/app/api/tickets.py`

FastAPI endpoints allow the frontend to communicate with the
ticket service using HTTP requests.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/tickets` | Create a ticket. |
| GET | `/api/tickets` | List tickets. |
| GET | `/api/tickets/{id}` | Retrieve a specific ticket. |
| PATCH | `/api/tickets/{id}` | Partially update a ticket. |

### HTTP Response Codes

| Code | Meaning |
| --- | --- |
| 200 | Request completed successfully. |
| 201 | Ticket successfully created. |
| 404 | Requested ticket was not found. |
| 422 | Request data failed validation. |

All endpoints were manually verified using Swagger UI:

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

Pagination limits how many records are returned at once, rather
than retrieving every ticket in the database.

## 8. Design Decisions

### Duplicate Tickets

Tickets with identical titles and descriptions are permitted.

Multiple employees or devices may experience the same issue,
so identical ticket details do not necessarily represent the
same incident.

Each ticket receives its own unique ID.

Accidental repeated submissions can later be reduced through
frontend submission controls without preventing legitimate tickets.

### Ticket Deletion

Permanent ticket deletion is not exposed through the API.

Tickets can instead be marked as Closed, preserving their
information for future reference.

### Partial Updates

The PATCH method allows individual fields to be updated without
requiring the entire ticket to be submitted again.

For example:

```json
{
    "status": "In Progress"
}
```

All other ticket fields remain unchanged.

## 9. Automated Testing

Three levels of backend testing have been implemented.

### Schema Tests

Verify that Pydantic accepts valid inputs and rejects invalid
or incomplete ticket data.

### Service Unit Tests

Verify individual ticket management functions using mocked
database operations.

Mocking replaces a real dependency with a controlled substitute,
allowing individual functions to be tested independently.

### API Integration Tests

Verify that FastAPI, Pydantic, SQLAlchemy and PostgreSQL
work together correctly using a real database.

A separate test database was created:

- Database: `retailassist_test`
- User: `retailassist_test_app`
- Credentials: `backend/.env.test` (ignored by Git)

Alembic automatically applies migrations to the test database,
ensuring its structure matches the application database.

FastAPI dependency overrides redirect requests to the test
database instead of the application database.

Each test runs inside a database transaction. SQLAlchemy
savepoints allow application code to perform commits while
still allowing the test fixture to roll back all test changes.

### Test Results

```powershell
python -m pytest -v
```

| Test Suite | Passed |
| --- | ---: |
| Health endpoints | 3 |
| Ticket schemas | 18 |
| Ticket services | 8 |
| Ticket API integration | 12 |
| **Total** | **41** |

The test database contained zero tickets after execution,
confirming successful transaction rollback and test isolation.

**Status:** Passed.

## 10. Frontend API Integration

The frontend uses React, TypeScript and Tailwind CSS to display
ticket information retrieved from the backend.

| File | Responsibility |
| --- | --- |
| `src/types/ticket.ts` | Defines the structure of ticket data in TypeScript. |
| `src/api/tickets.ts` | Handles HTTP requests to the ticket API. |
| `src/App.tsx` | Retrieves ticket data and renders the interface. |
| `vite.config.ts` | Configures request forwarding to FastAPI during development. |

TypeScript interfaces correspond to the backend Pydantic schemas,
helping maintain consistency between frontend and backend data.

The browser's native `fetch()` function sends HTTP requests.
React uses state to store retrieved tickets and automatically
updates the interface when that state changes.

The initial interface handles loading, successful responses,
empty results and API errors.

### Vite Proxy

During development, Vite forwards requests beginning with `/api`
to the FastAPI server on port 8000.

```mermaid
flowchart LR
    A[React - Port 5173] -->|API Request| B[Vite Proxy]
    B --> C[FastAPI - Port 8000]
```

This allows the frontend to use relative API URLs without
encountering cross-origin issues during development.

**Status:** In progress.

## 11. Example: Ticket Creation Workflow

The complete ticket creation process demonstrates how the
different application layers work together.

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
    D-->>O: Stored ticket
    O-->>S: Ticket object
    S-->>F: Created ticket
    F-->>R: HTTP 201 and ticket JSON
    R-->>U: Display created ticket
```

The backend ticket creation workflow has been implemented and
verified. The React creation interface will be added during
the remaining frontend development.

## 12. Progress

- [x] SQLAlchemy ticket model.
- [x] Alembic database migration.
- [x] Pydantic schemas and validation.
- [x] Ticket service layer.
- [x] REST API endpoints.
- [x] Manual API verification.
- [x] Automated unit tests.
- [x] Automated API integration tests.
- [ ] Frontend API integration verification.
- [ ] Ticket list, search, filtering and pagination interface.
- [ ] Ticket creation and editing forms.
- [ ] Final Phase 2 verification.