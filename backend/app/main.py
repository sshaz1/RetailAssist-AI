# Import FastAPI, the framework used to build our backend API.
from fastapi import FastAPI, HTTPException
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

# Import our validated application configuration.
from app.config import settings
from app.database import engine

# Create the FastAPI application instance.
# These details also appear in the automatically generated API documentation.
# Initialize the API using the configured application name.
app = FastAPI(
    title=settings.app_name,
    description="Backend API for the RetailAssist AI application.",
    version="0.1.0",
)

# Register an endpoint that accepts HTTP GET requests at /api/health.
# FastAPI executes the function below whenever this endpoint is requested.
@app.get("/api/health", tags=["Health"])
def health_check():
    # Return a Python dictionary that FastAPI automatically converts to JSON.
    # This confirms that the backend is running and responding to requests.
    return {
        "status": "healthy",
        "service": settings.app_name,
    }

# Verify that the backend can successfully communicate with PostgreSQL.
@app.get("/api/health/db", tags=["Health"])
def database_health_check():
    try:
        # Open a database connection.
        # The with statement releases the connection automatically.
        with engine.connect() as connection:

            # Execute a simple SQL statement to verify connectivity.
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "connected",
        }

    except SQLAlchemyError:
        # Return HTTP 503 (Service Unavailable) if the database is unreachable.
        # Avoid exposing internal database errors or sensitive information.
        raise HTTPException(
            status_code=503,
            detail="Database connection unavailable.",
        )