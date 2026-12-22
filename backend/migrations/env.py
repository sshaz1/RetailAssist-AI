"""
Configures Alembic database migrations using the application's
database connection and SQLAlchemy model metadata.
Supports both offline SQL generation and online migration execution.
"""

# fileConfig configures Python logging using a configuration file,
# allowing Alembic to report migration progress and errors.
from logging.config import fileConfig

# context provides access to Alembic's migration configuration,
# execution environment and transaction management.
from alembic import context

# Base contains ORM model metadata.
# database_url provides connection details for offline migrations.
# engine manages database connections for online migrations.
from app.database import Base, database_url, engine

# Import ORM models so their table definitions are registered
# in Base.metadata before Alembic examines it.
# noqa: F401 suppresses the unused import lint warning because
# this import is intentionally performed for its registration effect.
import app.models  # noqa: F401


# Access the configuration associated with the current Alembic command.
config = context.config

# Configure logging from alembic.ini if a configuration file is available.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)


# Metadata describes the intended database structure, including
# tables, columns, data types and constraints defined by ORM models.
# Alembic uses this metadata during migration autogeneration to
# detect differences between the models and the existing database.
target_metadata = Base.metadata


def run_migrations_offline():
    """Generate migration SQL without connecting to PostgreSQL."""

    # Configure Alembic using the database URL rather than a live connection.
    context.configure(
        url=database_url,
        target_metadata=target_metadata,

        # Embed supported parameter values directly in generated SQL
        # instead of using separately bound query parameters.
        literal_binds=True,

        # Configure the SQL dialect to use named parameters.
        dialect_opts={"paramstyle": "named"},
    )

    # Generate migration SQL within Alembic's transaction context.
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection):
    """Apply database migrations using the supplied connection."""

    context.configure(
        connection=connection,
        target_metadata=target_metadata,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    """Run migrations against the application or test database."""

    # Check whether an external connection was provided.
    # Integration tests provide their own test database connection.
    connection = config.attributes.get("connection")

    if connection is not None:
        do_run_migrations(connection)
    else:
        # Normal Alembic commands continue using the application database.
        with engine.connect() as connection:
            do_run_migrations(connection)


# Select the migration execution mode based on the Alembic command.
# Offline mode generates SQL, while online mode communicates with PostgreSQL.
if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()