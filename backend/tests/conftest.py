import os

# Provide a dummy password if no database password exists
# in the environment running the tests.
#
# This allows the application's configuration to load even
# when a developer has not created a private .env file.
#
# Our database health tests use mocked connections, so this
# password will never be used to connect to PostgreSQL.
os.environ.setdefault("DB_PASSWORD", "test-only-password")