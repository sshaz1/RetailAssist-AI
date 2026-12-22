"""
Establishes the database connection infrastructure for RetailAssist AI.
Manages database connections, sessions and the base class for ORM models.
"""

# URL constructs structured database connection URLs.
# create_engine creates the SQLAlchemy engine that manages connectivity.
from sqlalchemy import URL, create_engine

# DeclarativeBase provides the foundation for defining ORM models.
# sessionmaker creates a reusable factory for database sessions.
from sqlalchemy.orm import DeclarativeBase, sessionmaker

# Import the centralized configuration containing database credentials.
from app.config import settings


# Construct the PostgreSQL connection URL using application configuration.
# URL.create safely handles special characters in credentials.
database_url = URL.create(
    drivername="postgresql+psycopg",
    username=settings.db_user,
    password=settings.db_password.get_secret_value(),
    host=settings.db_host,
    port=settings.db_port,
    database=settings.db_name,
)


# The engine manages database connections and connection pooling.
# Connection pooling reuses existing connections instead of
# establishing a new physical connection for every operation.
engine = create_engine(
    database_url,
    pool_pre_ping=True,  # Verify pooled connections before reusing them.
)


# Create a factory that produces database sessions.
# Each session coordinates a unit of database work.
SessionLocal = sessionmaker(
    bind=engine,  # Associate sessions with the database engine.

    # Prevent automatic synchronization of pending changes before queries.
    # Changes can still be flushed explicitly or during a commit.
    autoflush=False,

    # Keep ORM object attributes accessible after committing,
    # without automatically reloading their values from the database.
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Common parent class for SQLAlchemy ORM models."""

    # SQLAlchemy collects table definitions and constraints from
    # models inheriting from Base into shared metadata.
    # Alembic uses this metadata to identify schema changes.
    pass


def get_db():
    """Provide a database session to FastAPI endpoints and ensure cleanup."""

    # Create an individual session using the session factory.
    db = SessionLocal()

    try:
        # Yield supplies the session and pauses execution until
        # FastAPI completes the dependency's lifecycle.
        yield db
    finally:
        # Close the session even if an exception occurs,
        # releasing resources and returning connections to the pool.
        db.close()