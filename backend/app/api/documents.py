"""
Defines REST API endpoints for the knowledge base.

- Accepts document uploads.
- Lists documents and extracted passages.
- Performs semantic similarity searches.
- Deletes documents and associated chunks.
- Converts expected service errors into HTTP responses.
"""

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Path,
    Query,
    Response,
    UploadFile,
    status,
)

from sqlalchemy.orm import Session

from app.database import get_db

from app.schemas.document import (
    DocumentRead,
    DocumentChunkRead,
    KnowledgeSearchResult,
)

from app.services.documents import (
    list_documents,
    get_document,
    list_document_chunks,
    delete_document,
)

from app.services.document_ingestion import (
    DuplicateDocumentError,
    ingest_document,
)

from app.services.document_processing import (
    DocumentValidationError,
    MAX_DOCUMENT_BYTES,
)

from app.services.embeddings import EmbeddingError

from app.services.knowledge_search import search_knowledge


router = APIRouter(
    prefix="/api/documents",
    tags=["Documents"],
)


@router.post(
    "",
    response_model=DocumentRead,
    status_code=status.HTTP_201_CREATED,
)
def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Upload and process a knowledge base document."""

    # UploadFile contains the filename and uploaded file contents.
    #
    # Read at most one byte beyond our allowed file size.
    # This prevents loading an arbitrarily large file into memory
    # during document processing.
    data = file.file.read(MAX_DOCUMENT_BYTES + 1)

    if len(data) > MAX_DOCUMENT_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="The file exceeds the 10 MiB size limit.",
        )

    try:

        return ingest_document(
            db,
            file.filename,
            data,
        )

    except DuplicateDocumentError as exc:

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    except DocumentValidationError as exc:

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc


@router.get(
    "",
    response_model=list[DocumentRead],
)
def read_documents(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    """List knowledge base documents."""

    return list_documents(
        db,
        limit=limit,
        offset=offset,
    )


# Define this static route before /{document_id}.
# Otherwise FastAPI may interpret "search" as a document ID.
@router.get(
    "/search",
    response_model=list[KnowledgeSearchResult],
)
def search_documents(
    query: str = Query(min_length=1, max_length=500),
    limit: int = Query(default=5, ge=1, le=20),

    min_similarity: float | None = Query(
        default=None,
        ge=-1,
        le=1,
    ),

    db: Session = Depends(get_db),
):
    """Retrieve passages relevant to an employee's question."""

    try:

        return search_knowledge(
            db,
            query,
            limit=limit,
            min_similarity=min_similarity,
        )

    except ValueError as exc:

        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    except EmbeddingError as exc:

        # The API is available, but a required dependency
        # (Ollama) cannot successfully process the request.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get(
    "/{document_id}",
    response_model=DocumentRead,
)
def read_document(
    document_id: int = Path(gt=0),
    db: Session = Depends(get_db),
):
    """Retrieve information about a specific document."""

    document = get_document(db, document_id)

    if document is None:

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    return document


@router.get(
    "/{document_id}/chunks",
    response_model=list[DocumentChunkRead],
)
def read_document_chunks(
    document_id: int = Path(gt=0),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    """Preview a document's extracted text passages."""

    if get_document(db, document_id) is None:

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    return list_document_chunks(
        db,
        document_id,
        limit=limit,
        offset=offset,
    )


@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def remove_document(
    document_id: int = Path(gt=0),
    db: Session = Depends(get_db),
):
    """Permanently delete a knowledge base document."""

    if not delete_document(db, document_id):

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    # HTTP 204 indicates successful completion without a response body.
    return Response(status_code=status.HTTP_204_NO_CONTENT)