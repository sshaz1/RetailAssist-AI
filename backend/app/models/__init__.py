"""
What does __init__.py do?
It explicitly identifies a directory as a Python package.
A collection of Python modules that can be imported together.

For example:
backend/
└── models/
    ├── __init__.py
    └── main.py

This allows imports such as:
from models.main import models
"""

# Import the Ticket model when the models package is loaded.
# This registers its table definition in SQLAlchemy's Base.metadata.
from app.models.ticket import Ticket

from app.models.document import Document, DocumentChunk

# Define the public exports of this package.
__all__ = ["Ticket"]