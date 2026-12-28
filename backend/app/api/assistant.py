"""
Defines REST API endpoints for the RetailAssist AI assistant.

- Accepts and validates employee messages.
- Calls the RAG service to generate grounded answers.
- Returns answers with supporting document citations.
- Converts AI service failures into appropriate HTTP responses.

The API layer handles communication between the frontend
and backend without implementing the underlying RAG logic.
"""

import logging

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    status,
)

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database import get_db

from app.schemas.assistant import (
    AssistantRequest,
    RAGResponse,
)

from app.services.embeddings import (
    EmbeddingError,
    EmbeddingUnavailableError,
)

from app.services.llm import (
    LLMError,
    LLMUnavailableError,
)

from app.services.rag import (
    RAGError,
    answer_question,
)


# Create a logger associated with this Python module.
# __name__ identifies the module as app.api.assistant.
logger = logging.getLogger(__name__)


router = APIRouter(
    prefix="/api/assistant",
    tags=["Assistant"],
)


@router.post(
    "/message",
    response_model=RAGResponse,
    status_code=status.HTTP_200_OK,
    responses={
        502: {"description": "Invalid AI service response"},
        503: {"description": "AI service unavailable"},
        500: {"description": "Internal server error"},
    },
)
def send_message(
    request: AssistantRequest,
    db: Session = Depends(get_db),
) -> RAGResponse:
    """
    Answer an employee question using retrieved company policies.
    """

    try:

        # FastAPI automatically validates the incoming JSON
        # against AssistantRequest before executing this function.
        #
        # Depends(get_db) provides a database session and
        # manages its lifecycle.
        return answer_question(
            db,
            request.message,
        )

    except (
        EmbeddingUnavailableError,
        LLMUnavailableError,
    ) as exc:

        # The backend is operational, but its AI dependency
        # is unavailable or has timed out.
        #
        # These exceptions contain user-friendly messages
        # defined by our embedding and LLM services.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    except (
        EmbeddingError,
        LLMError,
        RAGError,
    ) as exc:

        # Log technical details for developer troubleshooting.
        # logger.exception includes the exception traceback.
        logger.exception("AI response generation failed.")

        # Do not expose internal AI responses, validation
        # details or technical tracebacks to the employee.
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "The AI assistant could not generate a valid "
                "response. Please try again."
            ),
        ) from exc

    except SQLAlchemyError as exc:

        logger.exception("Knowledge base database operation failed.")

        # Avoid exposing database queries, connection details
        # or credentials in API responses.
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=(
                "The assistant could not access the knowledge "
                "base. Please try again."
            ),
        ) from exc