"""
Defines how support tickets are structured and stored in PostgreSQL.

Responsibilities:
- Define the tickets table and its columns.
- Define permitted category, priority, status and source values.
- Enforce database constraints and default values.
- Manage ticket creation and modification timestamps.

SQLAlchemy maps the Ticket class to a PostgreSQL table,
allowing Python objects to represent and interact with database records.
"""

# datetime represents ticket creation and modification dates and times.
from datetime import datetime

# StrEnum defines enumerations whose members have string values,
# providing a consistent set of permitted field values.
from enum import StrEnum

# SQLAlchemy provides database column types and SQL functionality.
# DateTime stores timestamps, while Enum restricts permitted values.
# Integer, String and Text represent numeric and textual columns.
# func provides access to SQL functions such as NOW().
from sqlalchemy import DateTime, Enum, Integer, String, Text, func

# Mapped specifies the Python type of an ORM attribute.
# mapped_column defines how that attribute maps to a database column.
from sqlalchemy.orm import Mapped, mapped_column

# Import the shared parent class for all SQLAlchemy ORM models.
from app.database import Base


# String-based enumerations centralize permitted ticket values.
# These classes can be reused by both database models and Pydantic schemas.
class TicketCategory(StrEnum):
    SOFTWARE = "Software"
    HARDWARE = "Hardware"
    NETWORK = "Network"
    ACCESS = "Access"
    OTHER = "Other"


class TicketPriority(StrEnum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"


class TicketStatus(StrEnum):
    OPEN = "Open"
    IN_PROGRESS = "In Progress"
    RESOLVED = "Resolved"
    CLOSED = "Closed"


class TicketSource(StrEnum):
    MANUAL = "Manual"
    AI = "AI"


def enum_type(enum_class: type[StrEnum], name: str) -> Enum:
    """
    Create a reusable SQLAlchemy enum configuration.

    Args:
        enum_class: The string enum class containing permitted values.
        name: The name assigned to the database constraint.

    Returns:
        A configured SQLAlchemy Enum column type.
    """

    return Enum(
        enum_class,

        # Assign a descriptive name to the database constraint.
        name=name,

        # Store values as strings rather than using
        # PostgreSQL's native ENUM data type.
        native_enum=False,

        # Generate a database CHECK constraint to reject
        # values that are not defined in the enumeration.
        create_constraint=True,

        # Validate plain strings supplied to SQLAlchemy
        # against the permitted enum values.
        validate_strings=True,

        # Store enum values such as "In Progress" instead of
        # Python member names such as "IN_PROGRESS".
        # The lambda is an anonymous function that extracts
        # each enumeration member's string value.
        values_callable=lambda members: [
            member.value for member in members
        ],
    )


class Ticket(Base):
    """
    Represents an individual support ticket stored in PostgreSQL.

    Inheriting from Base registers the class as a SQLAlchemy ORM model,
    allowing Python objects to represent database records.
    """

    # Specify the corresponding PostgreSQL table name.
    __tablename__ = "tickets"

    # Mapped[int] identifies the attribute as a Python integer.
    # mapped_column defines its database column configuration.
    #
    # The primary key uniquely identifies each ticket.
    # Autoincrement allows PostgreSQL to generate new IDs automatically.
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    # VARCHAR(150) limits the title to 150 characters.
    # nullable=False prevents the column from containing SQL NULL.
    title: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    # Text supports longer issue descriptions without
    # a predefined character limit at the database level.
    description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    # Restrict the category to values defined in TicketCategory.
    category: Mapped[TicketCategory] = mapped_column(
        enum_type(TicketCategory, "ticket_category"),
        nullable=False,
    )

    # Restrict the priority to Low, Medium or High.
    priority: Mapped[TicketPriority] = mapped_column(
        enum_type(TicketPriority, "ticket_priority"),
        nullable=False,
    )

    # New tickets default to Open when no status is supplied.
    # server_default assigns the default at the database level,
    # rather than exclusively within the Python application.
    status: Mapped[TicketStatus] = mapped_column(
        enum_type(TicketStatus, "ticket_status"),
        nullable=False,
        server_default=TicketStatus.OPEN.value,
    )

    # Track whether a ticket was created manually or through AI.
    # New tickets default to Manual unless explicitly assigned AI.
    source: Mapped[TicketSource] = mapped_column(
        enum_type(TicketSource, "ticket_source"),
        nullable=False,
        server_default=TicketSource.MANUAL.value,
    )

    # Record the ticket's creation timestamp.
    # timezone=True uses PostgreSQL's timezone-aware timestamp type.
    # func.now() invokes the database's NOW() function.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # Record the most recent modification timestamp.
    # server_default sets the initial timestamp during insertion.
    # onupdate invokes NOW() during SQLAlchemy-managed updates
    # when no explicit updated_at value is supplied.
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )