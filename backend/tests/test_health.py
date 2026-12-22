"""
Tests the backend and database health endpoints using FastAPI TestClient.
Mocks database connections to verify successful and failed connection
scenarios without requiring a running PostgreSQL server.
"""

# MagicMock creates simulated objects whose behavior and method calls
# can be controlled and inspected during automated tests.
from unittest.mock import MagicMock

# TestClient sends requests directly to a FastAPI application
# without requiring a separate Uvicorn server.
from fastapi.testclient import TestClient

# SQLAlchemyError represents SQLAlchemy-related exceptions
# and is used to simulate a database connection failure.
from sqlalchemy.exc import SQLAlchemyError

# Import the backend application module to access the FastAPI
# instance, application settings and database engine.
from app import main


# Create a reusable test client using the existing FastAPI application.
# Requests are handled in-process without starting Uvicorn.
client = TestClient(main.app)


def test_health_endpoint():
    """Verify that the backend health endpoint returns a healthy response."""

    # ACT: Send an HTTP GET request to the health endpoint.
    response = client.get("/api/health")

    # ASSERT: Verify that the request completed successfully.
    assert response.status_code == 200

    # Parse the JSON response and compare it with the expected dictionary.
    assert response.json() == {
        "status": "healthy",
        "service": main.settings.app_name,
    }


def test_database_health_success(monkeypatch):
    """
    Verify that the database health endpoint reports a successful
    connection using a mocked database connection.
    """

    # ARRANGE: Create a simulated database connection.
    # MagicMock automatically provides mock attributes and methods,
    # allowing database operations to be simulated without PostgreSQL.
    mock_connection = MagicMock()

    # Simulate a context manager used by the endpoint's with statement.
    # __enter__ determines the object returned when entering the block.
    mock_context = MagicMock()
    mock_context.__enter__.return_value = mock_connection

    # monkeypatch is a built-in pytest fixture that temporarily
    # replaces an object's attribute or method during a test.
    #
    # Replace engine.connect() with a lambda function that returns
    # the mocked context manager instead of opening a real connection.
    # pytest automatically restores the original method afterward.
    monkeypatch.setattr(
        main.engine,
        "connect",
        lambda: mock_context,
    )

    # ACT: Request the database health endpoint.
    response = client.get("/api/health/db")

    # ASSERT: Verify that the endpoint reports successful connectivity.
    assert response.status_code == 200

    assert response.json() == {
        "status": "healthy",
        "database": "connected",
    }

    # Verify that the mocked connection's execute() method was called
    # exactly once, confirming that a SQL execution was attempted.
    mock_connection.execute.assert_called_once()


def test_database_health_failure(monkeypatch):
    """
    Verify that the database health endpoint handles a connection
    failure by returning HTTP 503 and a generic error message.
    """

    # ARRANGE: Define a replacement connection function that raises
    # an exception to simulate an unavailable database.
    def failed_connection():
        raise SQLAlchemyError("Simulated database connection failure")

    # Temporarily replace the engine's real connect() method
    # with the function that simulates a connection failure.
    monkeypatch.setattr(
        main.engine,
        "connect",
        failed_connection,
    )

    # ACT: Request the database health endpoint.
    response = client.get("/api/health/db")

    # ASSERT: Verify that the endpoint correctly handles the exception.
    # HTTP 503 indicates that a required service is unavailable.
    assert response.status_code == 503

    # Verify that the API returns a generic error message rather
    # than exposing internal database exception details.
    assert response.json() == {
        "detail": "Database connection unavailable.",
    }