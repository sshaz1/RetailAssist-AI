"""
Shared pytest configuration and database fixtures.

Provides an isolated PostgreSQL test database and reusable
transactional database sessions for integration testing.
"""

import os
from pathlib import Path

import pytest

from alembic import command
from alembic.config import Config

from dotenv import dotenv_values

from sqlalchemy import URL, create_engine
from sqlalchemy.orm import Session


# Provide a placeholder for application configuration during tests.
# The integration test database uses separate credentials.
os.environ.setdefault("DB_PASSWORD", "test-only-password")


BACKEND_DIR = Path(__file__).resolve().parents[1]

@pytest.fixture
def api_client(test_db_session):
    """Provide a FastAPI test client using the isolated database."""

    from fastapi.testclient import TestClient

    from app.database import get_db
    from app.main import app

    def override_get_db():
        yield test_db_session

    app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(app) as client:
            yield client

    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.fixture(scope="session")
def test_engine():
    """Prepare the test database once per pytest session."""

    config = dotenv_values(
        BACKEND_DIR / ".env.test",
        interpolate=False,
    )

    password = config.get("TEST_DB_PASSWORD")

    if not password:
        pytest.fail("TEST_DB_PASSWORD is missing from .env.test")

    database_url = URL.create(
        drivername="postgresql+psycopg",
        username="retailassist_test_app",
        password=password,
        host="localhost",
        port=5432,
        database="retailassist_test",
    )

    engine = create_engine(database_url, pool_pre_ping=True)

    try:

        with engine.begin() as connection:

            alembic_config = Config(
                str(BACKEND_DIR / "alembic.ini")
            )

            alembic_config.set_main_option(
                "script_location",
                (BACKEND_DIR / "migrations").as_posix(),
            )

            alembic_config.attributes["connection"] = connection

            command.upgrade(alembic_config, "head")

        yield engine

    finally:
        engine.dispose()


@pytest.fixture
def test_db_session(test_engine):
    """Provide a database session that rolls back after each test."""

    with test_engine.connect() as connection:

        transaction = connection.begin()

        session = Session(
            bind=connection,
            autoflush=False,
            expire_on_commit=False,
            join_transaction_mode="create_savepoint",
        )

        try:
            yield session

        finally:
            session.close()
            transaction.rollback()