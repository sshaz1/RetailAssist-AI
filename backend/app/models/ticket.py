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

from datetime import datetime
from enum import StrEnum

from sqlalchemy import DateTime, Enum, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


# StrEnum defines enumeration members whose values are strings.
# This lets us restrict fields to approved values while keeping
# those values readable in JSON responses and the database.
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


# Create a reusable SQLAlchemy enum configuration.
# This avoids repeating the same configuration for every field.
def enum_type(enum_class: type[StrEnum], name: str) -> Enum:
    return Enum(
        enum_class,

        # Give the database constraint a descriptive name.
        name=name,

        # Store readable string values rather than creating
        # a PostgreSQL-specific ENUM data type.
        native_enum=False,

        # Generate a CHECK constraint that restricts allowed values
        # at the database level.
        create_constraint=True,

        # Validate plain strings passed into SQLAlchemy.
        validate_strings=True,

        # Store enum values such as "In Progress" rather than
        # Python member names such as "IN_PROGRESS".
        values_callable=lambda members: [
            member.value for member in members
        ],
    )


# Inheriting from Base registers this class as an ORM model.
# SQLAlchemy maps the class to a database table.
class Ticket(Base):

    # Specify the actual PostgreSQL table name.
    __tablename__ = "tickets"

    # Mapped describes the Python type of a database attribute.
    # mapped_column defines how that attribute is stored in SQL.
    #
    # The primary key uniquely identifies each ticket.
    # PostgreSQL generates its value automatically.
    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True,
    )

    # VARCHAR(150) stores a short string with a maximum length.
    # nullable=False prevents SQL NULL values.
    title: Mapped[str] = mapped_column(
        String(150),
        nullable=False,
    )

    # Text supports longer issue descriptions.
    description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    category: Mapped[TicketCategory] = mapped_column(
        enum_type(TicketCategory, "ticket_category"),
        nullable=False,
    )

    priority: Mapped[TicketPriority] = mapped_column(
        enum_type(TicketPriority, "ticket_priority"),
        nullable=False,
    )

    # New tickets start with an Open status.
    # server_default tells PostgreSQL to assign the default value
    # when a new record omits this column.
    status: Mapped[TicketStatus] = mapped_column(
        enum_type(TicketStatus, "ticket_status"),
        nullable=False,
        server_default=TicketStatus.OPEN.value,
    )

    # Tickets are initially assumed to be manually created.
    # The future AI workflow can explicitly assign the AI source.
    source: Mapped[TicketSource] = mapped_column(
        enum_type(TicketSource, "ticket_source"),
        nullable=False,
        server_default=TicketSource.MANUAL.value,
    )

    # PostgreSQL generates the creation timestamp automatically.
    # timezone=True enables timezone-aware timestamp storage.
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    # Set the initial timestamp when the record is created.
    # onupdate updates the timestamp when SQLAlchemy modifies it.
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )