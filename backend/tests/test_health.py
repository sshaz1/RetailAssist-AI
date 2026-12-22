from unittest.mock import MagicMock

from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

from app import main


# Create a test client using our existing FastAPI application.
# Requests are handled in-process without starting Uvicorn.
client = TestClient(main.app)


def test_health_endpoint():

    # ACT: Send an HTTP GET request to our health endpoint.
    response = client.get("/api/health")

    # ASSERT: Verify that the response matches our expectations.
    assert response.status_code == 200

    assert response.json() == {
        "status": "healthy",
        "service": main.settings.app_name,
    }


def test_database_health_success(monkeypatch):

    # ARRANGE: Create a mock database connection.
    # MagicMock simulates an object's behavior without requiring
    # the real object or an external service.
    mock_connection = MagicMock()

    # Simulate the connection returned by the with statement.
    mock_context = MagicMock()
    mock_context.__enter__.return_value = mock_connection

    # Temporarily replace the engine's connect() method.
    # pytest restores the original method after the test.
    monkeypatch.setattr(
        main.engine,
        "connect",
        lambda: mock_context,
    )

    # ACT: Request the database health endpoint.
    response = client.get("/api/health/db")

    # ASSERT: Verify that the endpoint reports success.
    assert response.status_code == 200

    assert response.json() == {
        "status": "healthy",
        "database": "connected",
    }

    # Verify that the endpoint attempted to execute a SQL statement.
    mock_connection.execute.assert_called_once()


def test_database_health_failure(monkeypatch):

    # ARRANGE: Define a function that simulates a database failure.
    def failed_connection():
        raise SQLAlchemyError("Simulated database connection failure")

    # Replace the real connection method with our failing function.
    monkeypatch.setattr(
        main.engine,
        "connect",
        failed_connection,
    )

    # ACT: Request the database health endpoint.
    response = client.get("/api/health/db")

    # ASSERT: Verify that the endpoint handles the failure correctly.
    # HTTP 503 means Service Unavailable.
    assert response.status_code == 503

    assert response.json() == {
        "detail": "Database connection unavailable.",
    }