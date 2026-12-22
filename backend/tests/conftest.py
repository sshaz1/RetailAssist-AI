"""
Provides shared pytest configuration and test environment setup,
allowing automated tests to run without private database credentials.
"""

# os provides access to operating system functionality,
# including reading and modifying environment variables.
import os


# Provide a placeholder database password for the test environment.
# setdefault() assigns the value only if DB_PASSWORD does not
# already exist as an operating system environment variable.
#
# This allows Pydantic Settings to load successfully even when
# a developer has not created a private .env file.
#
# The database health tests use mocked connections, so this
# placeholder is not used to authenticate with PostgreSQL.
os.environ.setdefault("DB_PASSWORD", "test-only-password")