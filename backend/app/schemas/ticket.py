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

# datetime represents ticket creation and modification timestamps.
from datetime import datetime

# Annotated attaches additional metadata to an existing Python type.
# Self represents the type of the current class instance.
from typing import Annotated, Self

# BaseModel provides Pydantic's data validation and serialization features.
# ConfigDict customizes the behavior of Pydantic schemas.
# StringConstraints defines validation rules for string values.
# model_validator enables custom validation of an entire schema object.
from pydantic import (
    BaseModel,
    ConfigDict,
    StringConstraints,
    model_validator,
)

# Import existing enum classes from the SQLAlchemy ticket model.
# Sharing these definitions keeps API validation consistent with
# database constraints without duplicating permitted values.
from app.models.ticket import (
    TicketCategory,
    TicketPriority,
    TicketSource,
    TicketStatus,
)


# Define a reusable string type with additional validation constraints.
# Annotated attaches StringConstraints to the existing str type,
# which Pydantic interprets when validating incoming data.
TicketTitle = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,  # Remove leading and trailing whitespace.
        min_length=1,          # Reject empty and whitespace-only values.
        max_length=150,        # Match the database's title length limit.
    ),
]

# Apply similar validation rules to ticket descriptions,
# allowing additional characters for detailed issue reports.
TicketDescription = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=5000,
    ),
]


class TicketCreate(BaseModel):
    """Define and validate the information required to create a ticket."""

    # Reject fields that are not explicitly defined in this schema.
    # Prevent clients from supplying backend-controlled fields
    # such as the ticket ID, initial status and creation timestamp.
    # forbid - Prevents the client from providing any additional, undeclared fields. 
    model_config = ConfigDict(extra="forbid")
    # Fields without default values are required.
    # Using : — Type annotation without assigning a value
    title: TicketTitle
    description: TicketDescription

    # Validate category and priority against the shared enum definitions.
    category: TicketCategory
    priority: TicketPriority


class TicketUpdate(BaseModel):
    """
    Define permitted changes to an existing ticket.

    Supports partial updates while rejecting empty requests,
    explicitly null values and unauthorized fields.
    """

    # Reject fields that employees are not permitted to update.
    model_config = ConfigDict(extra="forbid")

    # The union type (| None) and default value allow fields to be omitted.
    # This supports partial updates without requiring the client
    # to resubmit every existing ticket value.
    #
    # Explicitly supplied null values are rejected separately
    # by the custom model validator below.
    title: TicketTitle | None = None
    description: TicketDescription | None = None
    category: TicketCategory | None = None
    priority: TicketPriority | None = None
    status: TicketStatus | None = None

    # Run custom object-level validation after individual fields
    # have successfully passed their own validation rules.
    # Pydantic automatically calls validate_update() during validation.
    # mode="after" means the function runs after all individual fields have passed their validation checks.
    @model_validator(mode="after")
    def validate_update(self) -> Self:
        """
        Ensure that at least one update field is supplied and that
        no explicitly provided field contains a null value.

        Returns:
            The validated TicketUpdate instance.

        Raises:
            ValueError: If the update is empty or contains null values.
        """

        # model_fields_set contains the names of fields explicitly
        # provided by the client, excluding omitted fields that
        # received their default values.
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")

        # Distinguish omitted fields from explicitly supplied null values.
        # Omitted fields remain unchanged, while null values are rejected
        # because the corresponding database columns are not nullable.
        for field_name in self.model_fields_set:

            # getattr() retrieves an object's attribute using its name
            # as a string, allowing every supplied field to be checked
            # without repeating validation logic for each attribute.
            if getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null.")

        # Return the validated object so Pydantic can complete validation.
        # Self indicates that the returned value is a TicketUpdate instance.
        return self


class TicketRead(BaseModel):
    """
    Define the complete ticket representation returned by the API,
    including employee-provided and backend-generated information.
    """

    # Allow Pydantic to construct this schema directly from the
    # attributes of a SQLAlchemy ORM object rather than requiring
    # its attributes to be manually converted into a dictionary.
    model_config = ConfigDict(from_attributes=True)

    # Unique identifier generated by the database.
    id: int

    # Ticket information supplied by the employee or AI assistant.
    title: str
    description: str
    category: TicketCategory
    priority: TicketPriority

    # Current ticket status and original creation source.
    status: TicketStatus
    source: TicketSource

    # Record creation and modification timestamps.
    # Pydantic serializes datetime values into ISO-formatted strings
    # when generating JSON responses.
    created_at: datetime
    updated_at: datetime