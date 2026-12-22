"""
Tests the ticket service's database operation logic.

Responsibilities:
- Verify ticket creation and transaction handling.
- Verify retrieval of existing and missing tickets.
- Verify partial ticket updates.
- Verify rollback behavior when database operations fail.

Mocked SQLAlchemy sessions allow these tests to run without
connecting to or modifying PostgreSQL.
"""

from unittest.mock import MagicMock

import pytest
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.ticket import Ticket
from app.schemas.ticket import TicketCreate, TicketUpdate
from app.services.ticket import (
    create_ticket,
    get_ticket,
    list_tickets,
    update_ticket,
)


VALID_TICKET = {
    "title": "Barcode scanner failure",
    "description": "The scanner at checkout 3 is not working.",
    "category": "Hardware",
    "priority": "Medium",
}


def test_create_ticket():

    # spec=Session restricts the mock to attributes and methods
    # available on a real SQLAlchemy Session.
    db = MagicMock(spec=Session)

    data = TicketCreate(**VALID_TICKET)

    ticket = create_ticket(db, data)

    assert isinstance(ticket, Ticket)
    assert ticket.title == VALID_TICKET["title"]
    assert ticket.category == "Hardware"

    # Verify that the required database operations were performed.
    db.add.assert_called_once_with(ticket)
    db.flush.assert_called_once()
    db.refresh.assert_called_once_with(ticket)
    db.commit.assert_called_once()


def test_get_existing_ticket():

    db = MagicMock(spec=Session)

    ticket = Ticket(id=1, **VALID_TICKET)

    # Configure the mock to return our sample ticket.
    db.get.return_value = ticket

    result = get_ticket(db, 1)

    assert result is ticket
    db.get.assert_called_once_with(Ticket, 1)


def test_get_missing_ticket():

    db = MagicMock(spec=Session)

    # Simulate a ticket that does not exist.
    db.get.return_value = None

    assert get_ticket(db, 999) is None


def test_list_tickets():

    db = MagicMock(spec=Session)

    ticket = Ticket(id=1, **VALID_TICKET)

    # Simulate the result returned by a SQLAlchemy SELECT query.
    db.scalars.return_value.all.return_value = [ticket]

    result = list_tickets(db, search="scanner")

    assert result == [ticket]
    db.scalars.assert_called_once()


def test_update_ticket():

    db = MagicMock(spec=Session)

    ticket = Ticket(
        id=1,
        **VALID_TICKET,
        status="Open",
    )

    db.get.return_value = ticket

    data = TicketUpdate(status="Resolved")

    result = update_ticket(db, 1, data)

    assert result is not None
    assert result.status == "Resolved"

    # Verify that omitted fields remain unchanged.
    assert result.title == VALID_TICKET["title"]
    assert result.description == VALID_TICKET["description"]

    db.commit.assert_called_once()


def test_update_missing_ticket():

    db = MagicMock(spec=Session)
    db.get.return_value = None

    data = TicketUpdate(status="Resolved")

    result = update_ticket(db, 999, data)

    assert result is None

    # No changes should be committed for a nonexistent ticket.
    db.commit.assert_not_called()


def test_create_ticket_database_failure():

    db = MagicMock(spec=Session)

    # side_effect simulates an exception when flush() is called.
    db.flush.side_effect = SQLAlchemyError("Simulated database failure")

    data = TicketCreate(**VALID_TICKET)

    with pytest.raises(SQLAlchemyError):
        create_ticket(db, data)

    # Verify that the transaction was rolled back.
    db.rollback.assert_called_once()
    db.commit.assert_not_called()


def test_update_ticket_database_failure():

    db = MagicMock(spec=Session)

    db.get.return_value = Ticket(
        id=1,
        **VALID_TICKET,
        status="Open",
    )

    db.flush.side_effect = SQLAlchemyError("Simulated database failure")

    data = TicketUpdate(status="Resolved")

    with pytest.raises(SQLAlchemyError):
        update_ticket(db, 1, data)

    db.rollback.assert_called_once()
    db.commit.assert_not_called()