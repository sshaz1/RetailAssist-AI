from logging.config import fileConfig

from alembic import context

from app.database import Base, database_url, engine

# Access Alembic's configuration.
config = context.config

# Configure logging using the generated alembic.ini file.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)


# Metadata describes our SQLAlchemy table definitions.
# Alembic uses it to detect differences between Python models
# and the existing database structure.
target_metadata = Base.metadata


def run_migrations_offline():
    # Offline mode generates SQL without connecting to PostgreSQL.
    context.configure(
        url=database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    # Group migration operations within a transaction.
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    # Online mode connects to PostgreSQL and applies migrations directly.
    # Reuse the database engine configured by our application.
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
        )

        # Execute migrations within a transaction.
        with context.begin_transaction():
            context.run_migrations()


# Select the appropriate migration mode.
if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()