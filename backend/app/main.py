"""
Initializes the RetailAssist AI backend application.

Responsibilities:
- Configure the FastAPI application.
- Register feature-specific API routers.
- Provide application and database health endpoints.
"""

# FastAPI creates the backend API and registers endpoints.
# HTTPException returns HTTP error responses with custom status codes.
from fastapi import FastAPI, HTTPException

# text converts raw SQL strings into executable SQLAlchemy statements.
from sqlalchemy import text

# SQLAlchemyError is the base exception for SQLAlchemy-related errors,
# including database connection and query execution failures.
from sqlalchemy.exc import SQLAlchemyError

# Import the centralized, validated application configuration.
from app.config import settings

# Import the SQLAlchemy engine responsible for database connectivity.
from app.database import engine

# Import the ticket router containing our ticket REST endpoints.
from app.api.tickets import router as ticket_router

from app.api.documents import router as documents_router
from app.api.assistant import router as assistant_router

# Initialize FastAPI with application metadata.
# These details also appear in the automatically generated API documentation.
app = FastAPI(
    title=settings.app_name,
    description="Backend API for the RetailAssist AI application.",
    version="0.1.0",
)

# Register all ticket endpoints with the main FastAPI application.
app.include_router(ticket_router)
app.include_router(documents_router)
app.include_router(assistant_router)

# Register an HTTP GET endpoint under the Health documentation category.
@app.get("/api/health", tags=["Health"])
def health_check():
    """Verify that the backend is running and responding to requests."""

    # FastAPI automatically serializes the Python dictionary into JSON.
    return {
        "status": "healthy",
        "service": settings.app_name,
    }


@app.get("/api/health/db", tags=["Health"])
def database_health_check():
    """
    Verify PostgreSQL connectivity.

    Returns a healthy response when the database is accessible,
    or raises HTTP 503 when the database operation fails.
    """

    try:
        # Obtain a database connection from the engine.
        # The with statement automatically releases the connection
        # when the block completes, even if an exception occurs.
        with engine.connect() as connection:

            # SELECT 1 verifies that PostgreSQL can receive and execute
            # a SQL query without accessing or modifying application tables.
            connection.execute(text("SELECT 1"))

        # Confirm successful database connectivity.
        return {
            "status": "healthy",
            "database": "connected",
        }

    except SQLAlchemyError:
        # Return HTTP 503 (Service Unavailable) when a database error occurs.
        # Use a generic error message to avoid exposing internal database
        # details or sensitive connection information.
        raise HTTPException(
            status_code=503,
            detail="Database connection unavailable.",
        )