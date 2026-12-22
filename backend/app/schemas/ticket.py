"""
Defines how ticket data is exchanged through the API.

Responsibilities:
- Validate incoming ticket data.
- Define required and permitted fields.
- Control which fields employees can update.
- Define the API response structure.

Pydantic schemas ensure that ticket data meets application
requirements before it reaches the database.
"""

from datetime import datetime

# Annotated	Attaches additional information to an existing type.
# Self	Represents the type of the current class instance.
from typing import Annotated, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    StringConstraints,
    model_validator,
)

from app.models.ticket import (
    TicketCategory,
    TicketPriority,
    TicketSource,
    TicketStatus,
)


# Annotated attaches additional information to a Python type.
# Pydantic uses StringConstraints to validate these strings.
#
# strip_whitespace removes spaces from the beginning and end.
# min_length prevents empty values, including whitespace-only input.
# max_length restricts the maximum number of characters.
TicketTitle = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=150,
    ),
]

TicketDescription = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=5000,
    ),
]


# BaseModel is Pydantic's parent class for validation schemas.
class TicketCreate(BaseModel):

    # Reject any fields that are not explicitly defined.
    # For example, a client cannot submit its own ticket ID or status.
    model_config = ConfigDict(extra="forbid")

    # Fields without default values are required.
    title: TicketTitle
    description: TicketDescription

    # Reuse the enum classes from our database model.
    # This keeps API validation consistent with database constraints.
    category: TicketCategory
    priority: TicketPriority


class TicketUpdate(BaseModel):

    model_config = ConfigDict(extra="forbid")

    # Each field can be omitted, allowing partial updates.
    # For example, an employee could update only the ticket's status.
    title: TicketTitle | None = None
    description: TicketDescription | None = None
    category: TicketCategory | None = None
    priority: TicketPriority | None = None
    status: TicketStatus | None = None

    # A model validator checks the entire object after its
    # individual fields have been validated.
    @model_validator(mode="after")
    def validate_update(self) -> Self:

        # model_fields_set contains only the fields explicitly
        # provided by the client, excluding defaulted fields.
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")

        # Fields may be omitted, but clients cannot explicitly
        # set them to null because the database requires values.
        for field_name in self.model_fields_set:
            if getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null.")

        # Self indicates that this method returns an instance
        # of its own class, which is required here by Pydantic.
        return self


class TicketRead(BaseModel):

    # Normally, Pydantic reads data from dictionaries.
    # from_attributes allows it to read attributes directly
    # from a SQLAlchemy ORM object.
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    category: TicketCategory
    priority: TicketPriority
    status: TicketStatus
    source: TicketSource
    created_at: datetime
    updated_at: datetime