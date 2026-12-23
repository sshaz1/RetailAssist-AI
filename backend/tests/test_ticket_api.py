"""
Integration tests for the ticket REST API.

- Test HTTP requests against the FastAPI application.
- Perform real database operations using PostgreSQL.
- Verify ticket creation, retrieval, updates and filtering.
- Isolate and roll back database changes after each test.
"""

from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from fastapi.testclient import TestClient
from sqlalchemy import URL, create_engine
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app

# Reusable valid ticket data for our tests.
VALID_TICKET = {
    "title": "Barcode scanner failure",
    "description": "The scanner at checkout 3 is not working.",
    "category": "Hardware",
    "priority": "Medium",
}

@pytest.fixture
def api_client(test_db_session):
    """Provide a FastAPI test client using the isolated database."""

    def override_get_db():
        yield test_db_session

    app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(app) as client:
            yield client

    finally:
        app.dependency_overrides.pop(get_db, None)


def create_test_ticket(client, **overrides):
    """Create a ticket through the API and return its response data."""

    # Dictionary unpacking combines the default ticket data
    # with any fields supplied by an individual test.
    payload = {**VALID_TICKET, **overrides}

    response = client.post("/api/tickets", json=payload)

    assert response.status_code == 201

    return response.json()

def test_create_and_get_ticket(api_client):
    """Verify that a created ticket can be retrieved."""

    ticket = create_test_ticket(api_client)

    assert ticket["id"] > 0
    assert ticket["title"] == VALID_TICKET["title"]
    assert ticket["description"] == VALID_TICKET["description"]
    assert ticket["category"] == "Hardware"
    assert ticket["priority"] == "Medium"

    # Verify automatically assigned values.
    assert ticket["status"] == "Open"
    assert ticket["source"] == "Manual"
    assert ticket["created_at"] is not None
    assert ticket["updated_at"] is not None

    # Retrieve the ticket using its database-generated ID.
    response = api_client.get(f"/api/tickets/{ticket['id']}")

    assert response.status_code == 200
    assert response.json() == ticket


def test_duplicate_tickets_are_allowed(api_client):
    """Identical ticket details may represent separate incidents."""

    first = create_test_ticket(api_client)
    second = create_test_ticket(api_client)

    assert first["title"] == second["title"]
    assert first["description"] == second["description"]

    # Both tickets must have their own unique database identity.
    assert first["id"] != second["id"]

def test_update_ticket(api_client):
    """Verify partial updates preserve unchanged ticket fields."""

    ticket = create_test_ticket(api_client)

    response = api_client.patch(
        f"/api/tickets/{ticket['id']}",
        json={
            "status": "In Progress",
            "priority": "High",
        },
    )

    assert response.status_code == 200

    updated = response.json()

    assert updated["status"] == "In Progress"
    assert updated["priority"] == "High"

    # Fields omitted from a PATCH request should remain unchanged.
    assert updated["title"] == ticket["title"]
    assert updated["description"] == ticket["description"]
    assert updated["category"] == ticket["category"]
    assert updated["created_at"] == ticket["created_at"]

    # Retrieve the ticket again to verify the update.
    response = api_client.get(f"/api/tickets/{ticket['id']}")

    assert response.status_code == 200
    assert response.json()["status"] == "In Progress"
    assert response.json()["priority"] == "High"

def test_search_and_filter_tickets(api_client):
    """Verify that search and filters return matching tickets."""

    expected = create_test_ticket(api_client)

    create_test_ticket(
        api_client,
        title="Password reset",
        description="Employee cannot access their account.",
        category="Access",
        priority="Low",
    )

    create_test_ticket(
        api_client,
        title="Scanner application crash",
        description="Scanner software closes unexpectedly.",
        category="Software",
        priority="High",
    )

    # Search should be case-insensitive.
    response = api_client.get(
        "/api/tickets",
        params={"search": "SCANNER"},
    )

    assert response.status_code == 200
    assert len(response.json()) == 2

    # Multiple filters should work together.
    response = api_client.get(
        "/api/tickets",
        params={
            "search": "scanner",
            "category": "Hardware",
            "priority": "Medium",
            "status": "Open",
            "source": "Manual",
        },
    )

    assert response.status_code == 200

    tickets = response.json()

    assert len(tickets) == 1
    assert tickets[0]["id"] == expected["id"]

def test_ticket_pagination(api_client):
    """Verify result ordering and pagination."""

    first = create_test_ticket(api_client)
    second = create_test_ticket(api_client)
    third = create_test_ticket(api_client)

    response = api_client.get(
        "/api/tickets",
        params={"limit": 2, "offset": 0},
    )

    assert response.status_code == 200

    # Tickets should be returned newest first.
    assert [ticket["id"] for ticket in response.json()] == [
        third["id"],
        second["id"],
    ]

    # Skip the first two records to retrieve the next page.
    response = api_client.get(
        "/api/tickets",
        params={"limit": 2, "offset": 2},
    )

    assert response.status_code == 200
    assert [ticket["id"] for ticket in response.json()] == [
        first["id"],
    ]

def test_ticket_not_found(api_client):
    """Verify requests for nonexistent tickets return HTTP 404."""

    nonexistent_id = 2_000_000_000

    response = api_client.get(f"/api/tickets/{nonexistent_id}")

    assert response.status_code == 404

    response = api_client.patch(
        f"/api/tickets/{nonexistent_id}",
        json={"status": "Resolved"},
    )

    assert response.status_code == 404


@pytest.mark.parametrize(
    "invalid_fields",
    [
        {"title": "   "},
        {"priority": "Urgent"},
        {"source": "AI"},
    ],
)
def test_invalid_ticket_creation(api_client, invalid_fields):
    """Verify invalid or unauthorized fields are rejected."""

    response = api_client.post(
        "/api/tickets",
        json={**VALID_TICKET, **invalid_fields},
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"title": None},
    ],
)
def test_invalid_ticket_update(api_client, payload):
    """Verify empty updates and explicit null values are rejected."""

    ticket = create_test_ticket(api_client)

    response = api_client.patch(
        f"/api/tickets/{ticket['id']}",
        json=payload,
    )

    assert response.status_code == 422


def test_invalid_pagination(api_client):
    """Verify invalid pagination parameters are rejected."""

    response = api_client.get(
        "/api/tickets",
        params={"limit": 0, "offset": -1},
    )

    assert response.status_code == 422