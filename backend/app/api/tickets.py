"""
Defines the REST API endpoints for ticket management.

Responsibilities:
- Receive and validate incoming HTTP requests.
- Expose ticket creation, retrieval, search and update operations.
- Delegate database operations to the ticket service.
- Return structured API responses and appropriate HTTP status codes.

This module connects external API requests to the application's
ticket management functionality.
"""

# Annotated attaches metadata to Python type annotations.
from typing import Annotated

# FastAPI utilities for routing, dependency injection,
# exception handling and request parameter validation.
from fastapi import APIRouter, Depends, HTTPException, Path, Query

from sqlalchemy.orm import Session

# Import the function responsible for providing database sessions.
from app.database import get_db

from app.models.ticket import (
    TicketCategory,
    TicketPriority,
    TicketSource,
    TicketStatus,
)

# Import the schemas defining accepted inputs and returned outputs.
from app.schemas.ticket import TicketCreate, TicketRead, TicketUpdate

# Import the service module under a descriptive alias.
from app.services import ticket as ticket_service

# Group all ticket endpoints under the same URL prefix.
# tags organizes these endpoints into a Tickets section in Swagger UI.
router = APIRouter(
    prefix="/api/tickets",
    tags=["Tickets"],
)


# Define a reusable database session dependency.
#
# Depends(get_db) tells FastAPI to call get_db() automatically,
# provide its yielded database session to the endpoint,
# and execute its cleanup logic when the dependency finishes.
DbSession = Annotated[Session, Depends(get_db)]


@router.post(
    "",
    response_model=TicketRead,
    status_code=201,
)
def create_ticket(data: TicketCreate, db: DbSession):
    """Create a new support ticket."""

    # FastAPI validates the incoming JSON using TicketCreate
    # before executing this function.
    #
    # The service performs the actual database operation.
    return ticket_service.create_ticket(db, data)


@router.get("", response_model=list[TicketRead])
def list_tickets(
    db: DbSession,

    # Query parameters are supplied through the request URL.
    # For example: /api/tickets?search=scanner
    search: Annotated[str | None, Query(max_length=150)] = None,

    # Enum types automatically restrict filters to valid values.
    category: TicketCategory | None = None,
    priority: TicketPriority | None = None,
    status: TicketStatus | None = None,
    source: TicketSource | None = None,

    # ge means greater than or equal to.
    # le means less than or equal to.
    # Restrict the number of returned records to between 1 and 100.
    limit: Annotated[int, Query(ge=1, le=100)] = 50,

    # Prevent negative pagination offsets.
    offset: Annotated[int, Query(ge=0)] = 0,
):
    """List tickets with optional search, filters and pagination."""

    return ticket_service.list_tickets(
        db,
        search=search,
        category=category,
        priority=priority,
        status=status,
        source=source,
        limit=limit,
        offset=offset,
    )


@router.get("/{ticket_id}", response_model=TicketRead)
def get_ticket(
    # Path identifies a parameter contained within the URL itself.
    # gt=0 requires the ticket ID to be a positive integer.
    ticket_id: Annotated[int, Path(gt=0)],
    db: DbSession,
):
    """Retrieve an existing support ticket."""

    ticket = ticket_service.get_ticket(db, ticket_id)

    # Raise an HTTP exception when a valid ID has no matching record.
    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found.",
        )

    return ticket


@router.patch("/{ticket_id}", response_model=TicketRead)
def update_ticket(
    ticket_id: Annotated[int, Path(gt=0)],
    data: TicketUpdate,
    db: DbSession,
):
    """Update selected fields of an existing ticket."""

    ticket = ticket_service.update_ticket(
        db,
        ticket_id,
        data,
    )

    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found.",
        )

    return ticket