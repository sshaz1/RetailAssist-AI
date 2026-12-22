"""
Tests the validation and behavior of ticket Pydantic schemas.

Responsibilities:
- Verify that valid ticket creation data is accepted.
- Reject invalid fields, values and text lengths.
- Verify whitespace removal and partial ticket updates.
- Reject empty updates and explicitly provided null values.
- Verify conversion of SQLAlchemy ticket objects into API responses.

These unit tests use pytest to verify schema behavior independently
of PostgreSQL, ensuring invalid data is rejected before reaching
the database.
"""

from datetime import datetime, timezone

import pytest
from pydantic import ValidationError

from app.models.ticket import Ticket
from app.schemas.ticket import (
    TicketCreate,
    TicketRead,
    TicketUpdate,
)


# Shared sample data for our validation tests.
VALID_TICKET = {
    "title": "Barcode scanner failure",
    "description": "The scanner at checkout 3 is not working.",
    "category": "Hardware",
    "priority": "Medium",
}


def test_valid_ticket_creation():
    # Verify that valid input is accepted.
    ticket = TicketCreate(**VALID_TICKET)

    assert ticket.title == "Barcode scanner failure"
    assert ticket.category == "Hardware"
    assert ticket.priority == "Medium"


def test_ticket_title_whitespace_removed():
    ticket = TicketCreate(
        **{
            **VALID_TICKET,
            "title": "  Barcode scanner failure  ",
        }
    )

    assert ticket.title == "Barcode scanner failure"


# Parametrization runs the same test with multiple inputs.
# This avoids writing nearly identical tests for each invalid value.
# We can therefore test blank titles, excessive lengths, 
# invalid categories and invalid priorities using one reusable test function.
@pytest.mark.parametrize(
    "field, value",
    [
        ("title", ""),
        ("title", "   "),
        ("title", "x" * 151),
        ("description", ""),
        ("description", "x" * 5001),
        ("category", "Invalid Category"),
        ("priority", "Very Urgent"),
        ("source", "AI"),
    ],
)
def test_invalid_ticket_creation(field, value):

    # Dictionary unpacking copies the valid ticket and overrides
    # one field with the invalid test value.
    data = {
        **VALID_TICKET,
        field: value,
    }

    # pytest.raises verifies that the expected exception occurs.
    with pytest.raises(ValidationError):
        TicketCreate(**data)


def test_partial_ticket_update():
    ticket = TicketUpdate(status="Resolved")

    # Verify that omitted fields are excluded from the update.
    assert ticket.model_dump(exclude_unset=True) == {
        "status": "Resolved",
    }


@pytest.mark.parametrize(
    "data",
    [
        {},
        {"title": None},
        {"status": None},
        {"status": "Almost Fixed"},
        {"source": "AI"},
        {"id": 999},
    ],
)
def test_invalid_ticket_update(data):

    with pytest.raises(ValidationError):
        TicketUpdate(**data)


def test_ticket_read_from_orm():

    # Create a timezone-aware timestamp for the test record.
    now = datetime.now(timezone.utc)

    # Construct a SQLAlchemy object in memory.
    # It is not inserted into PostgreSQL during this test.
    ticket = Ticket(
        id=1,
        **VALID_TICKET,
        status="Open",
        source="Manual",
        created_at=now,
        updated_at=now,
    )

    # Convert the ORM object into a Pydantic response model.
    response = TicketRead.model_validate(ticket)

    assert response.id == 1
    assert response.status == "Open"
    assert response.source == "Manual"