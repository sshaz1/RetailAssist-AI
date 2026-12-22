# Import FastAPI, the framework used to build our backend API.
from fastapi import FastAPI

# Import our validated application configuration.
from app.config import settings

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