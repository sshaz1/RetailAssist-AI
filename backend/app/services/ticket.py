"""
Defines the database operations for ticket management.

Responsibilities:
- Create new tickets.
- Retrieve individual tickets or lists of tickets.
- Search and filter ticket records.
- Update existing tickets.
- Manage database transactions during write operations.

The service layer keeps database operations separate from
HTTP endpoints so they can be reused by the API and future AI agent.
"""

# Import SQLAlchemy's query-building functions.
from sqlalchemy import or_, select

# Import exceptions raised during database operations.
from sqlalchemy.exc import SQLAlchemyError

# Session represents an active unit of database work.
from sqlalchemy.orm import Session

# Import the database model and its permitted enum values.
from app.models.ticket import (
    Ticket,
    TicketCategory,
    TicketPriority,
    TicketSource,
    TicketStatus,
)

# Import schemas containing validated ticket data.
from app.schemas.ticket import TicketCreate, TicketUpdate

# -> symbol is a return type annotation. specifies the expected type of value a function returns.
def create_ticket(db: Session, data: TicketCreate) -> Ticket:
    """Create and persist a new support ticket."""

    # model_dump() converts the Pydantic object into a dictionary.
    # ** unpacks that dictionary into keyword arguments.
    #
    # For example:
    # Ticket(title="Scanner failure", category="Hardware", ...)
    ticket = Ticket(**data.model_dump())

    try:
        # Register the new object with the database session.
        db.add(ticket)

        # Send pending changes to PostgreSQL without committing
        # the transaction yet.
        db.flush()

        # Reload database-generated values, such as the ticket ID,
        # default status, source and timestamps.
        db.refresh(ticket)

        # Permanently save the transaction.
        db.commit()

    except SQLAlchemyError:
        # Undo uncommitted changes if a database operation fails.
        db.rollback()

        # Re-raise the exception so the calling layer can handle it.
        raise

    return ticket


def get_ticket(db: Session, ticket_id: int) -> Ticket | None:
    """Retrieve a ticket by its primary key."""

    # Session.get() retrieves an ORM object using its primary key.
    # Returns None if no matching ticket exists.
    return db.get(Ticket, ticket_id)


def list_tickets(
    db: Session,
    *,
    search: str | None = None,
    category: TicketCategory | None = None,
    priority: TicketPriority | None = None,
    status: TicketStatus | None = None,
    source: TicketSource | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[Ticket]:
    """Retrieve tickets with optional search, filters and pagination."""

    # The * makes every parameter after db keyword-only.
    # This makes calls clearer and prevents accidental argument ordering.

    # Construct a SQL SELECT statement targeting the tickets table.
    # The query is not executed until db.scalars() is called.
    statement = select(Ticket)

    # Add search conditions when a non-empty search term is provided.
    if search and search.strip():
        search = search.strip()

        # icontains performs case-insensitive substring matching.
        # or_ means the search can match either the title or description.
        # autoescape treats special wildcard characters literally.
        statement = statement.where(
            or_(
                Ticket.title.icontains(search, autoescape=True),
                Ticket.description.icontains(search, autoescape=True),
            )
        )

    # Each additional where() condition is combined using SQL AND.
    if category is not None:
        statement = statement.where(Ticket.category == category)

    if priority is not None:
        statement = statement.where(Ticket.priority == priority)

    if status is not None:
        statement = statement.where(Ticket.status == status)

    if source is not None:
        statement = statement.where(Ticket.source == source)

    # Display the newest tickets first.
    # ID provides consistent ordering when timestamps are identical.
    statement = statement.order_by(
        Ticket.created_at.desc(),
        Ticket.id.desc(),
    )

    # Pagination limits how many records are retrieved at once.
    # offset skips records, while limit controls the result size.
    statement = statement.offset(offset).limit(limit)

    # Execute the query and extract the Ticket ORM objects.
    return list(db.scalars(statement).all())


def update_ticket(
    db: Session,
    ticket_id: int,
    data: TicketUpdate,
) -> Ticket | None:
    """Update the supplied fields of an existing ticket."""

    ticket = get_ticket(db, ticket_id)

    # Return None when the requested ticket does not exist.
    if ticket is None:
        return None

    # Include only fields explicitly provided by the client.
    # Omitted fields retain their existing database values.
    changes = data.model_dump(exclude_unset=True)

    try:
        # setattr() dynamically assigns a value to an object's attribute.
        #
        # For example, if field = "status" and value = "Resolved":
        # setattr(ticket, field, value)
        # is equivalent to ticket.status = "Resolved".
        for field, value in changes.items():
            setattr(ticket, field, value)

        # Save changes and retrieve updated database values.
        db.flush()
        db.refresh(ticket)
        db.commit()

    except SQLAlchemyError:
        db.rollback()
        raise

    return ticket