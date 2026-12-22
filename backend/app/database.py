from sqlalchemy import URL, create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings


# Construct the database connection URL using our environment configuration.
# URL.create safely handles special characters in passwords.
database_url = URL.create(
    drivername="postgresql+psycopg",
    username=settings.db_user,
    password=settings.db_password.get_secret_value(),
    host=settings.db_host,
    port=settings.db_port,
    database=settings.db_name,
)


# The engine manages database connections and connection pooling.
# Connection pooling allows existing connections to be reused
# instead of opening a new connection for every operation.
engine = create_engine(
    database_url,
    pool_pre_ping=True,  # Check that pooled connections are still usable.
)


# Create a factory for database sessions.
# A session represents a unit of work involving database operations.
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    expire_on_commit=False,
)


# Base is the parent class for our future database models.
# SQLAlchemy collects table definitions from classes inheriting from Base.
class Base(DeclarativeBase):
    pass


# Provide a database session to FastAPI endpoints when requested.
# The finally block ensures the session is closed even if an error occurs.
def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()