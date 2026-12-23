/**
 * Handles HTTP communication between the frontend and
 * the Knowledge Base REST API.
 *
 * Responsibilities:
 * - Retrieve paginated document records.
 * - Upload new documents using multipart/form-data.
 * - Retrieve extracted document chunks.
 * - Delete documents and their associated passages.
 * - Perform semantic search requests.
 * - Extract meaningful error messages from backend responses.
 *
 * This module separates HTTP request logic from React components.
 * Each component calls the appropriate API function without
 * needing to know how the HTTP request is constructed.
 *
 * Component relationships:
 *
 * KnowledgeBasePage  → getDocuments(), deleteDocument()
 * DocumentUploadForm → uploadDocument()
 * DocumentPreview    → getDocumentChunks()
 * KnowledgeSearch    → searchDocuments()
 *
 * All requests are forwarded through the Vite development proxy
 * to FastAPI, which handles validation, document processing,
 * Ollama integration and PostgreSQL operations.
 */


// Import shared TypeScript types describing the expected
// data structures returned by the backend.
//
// import type is used because these definitions are needed
// for compile-time type checking, not runtime execution.
import type {
  KnowledgeDocument,
  DocumentChunk,
  KnowledgeSearchResult,
} from "../types/document"


// Base URL for all document-related API endpoints.
//
// The Vite development proxy forwards requests beginning
// with /api to FastAPI running on port 8000.
const DOCUMENTS_URL = "/api/documents"


/**
 * Check whether an HTTP response was successful.
 *
 * If unsuccessful, attempt to extract the backend's error message.
 * Otherwise, use the supplied fallback message and HTTP status code.
 *
 * All API functions below reuse this helper to avoid duplicating
 * error-handling logic.
 */
async function checkResponse(
  response: Response,
  fallback: string,
): Promise<void> {

  // response.ok is true for HTTP status codes between 200 and 299.
  // Return immediately if the request succeeded.
  if (response.ok) {
    return
  }

  // Prepare a default error message containing the HTTP status code.
  // let allows this variable to be reassigned if a more useful
  // error message is returned by the backend.
  let message = `${fallback} (${response.status})`

  try {

    // FastAPI typically includes error information in a detail property.
    // Parse the response body from JSON into JavaScript data.
    const data = await response.json()

    // Use the backend's message when detail contains a string.
    // For example: "A document with identical content already exists."
    //
    // typeof checks the runtime type of a JavaScript value.
    if (typeof data.detail === "string") {
      message = data.detail
    }

  } catch {
    // Keep the fallback message if the response cannot be parsed.
  }

  // Throw an Error so the calling React component can catch it
  // and display the message through its error state.
  throw new Error(message)
}


/**
 * Retrieve a paginated list of uploaded documents.
 *
 * Called by KnowledgeBasePage when it mounts, refreshes
 * or changes pages.
 *
 * limit: Number of records to retrieve.
 * offset: Number of records to skip.
 * signal: Optional signal for cancelling the request.
 *
 * Returns an array of KnowledgeDocument objects.
 */
export async function getDocuments(
  limit: number,
  offset: number,
  signal?: AbortSignal,
): Promise<KnowledgeDocument[]> {

  // URLSearchParams constructs and encodes URL query parameters.
  // Convert numeric values into strings for transmission in the URL.
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  })

  // Send a GET request to the document listing endpoint.
  //
  // Example:
  // /api/documents?limit=11&offset=0
  //
  // The optional AbortSignal allows KnowledgeBasePage to cancel
  // obsolete requests when changing pages or unmounting.
  const response = await fetch(
    `${DOCUMENTS_URL}?${query.toString()}`,
    { signal },
  )

  // Check for unsuccessful HTTP responses before parsing the data.
  await checkResponse(response, "Failed to retrieve documents")

  // Parse and return the JSON document records to KnowledgeBasePage.
  return response.json()
}


/**
 * Upload a new document to the Knowledge Base.
 *
 * Called by DocumentUploadForm after the employee selects
 * and submits a file.
 *
 * The backend validates the file, extracts its text, creates
 * chunks, generates embeddings and stores the resulting records.
 *
 * Returns the uploaded document's metadata.
 */
export async function uploadDocument(
  file: File,
): Promise<KnowledgeDocument> {

  // File represents a file selected through the browser.
  //
  // FormData constructs a multipart/form-data request body,
  // which supports sending files and other form fields over HTTP.
  //
  // Unlike JSON.stringify(), FormData can transmit the actual
  // file contents without manually converting them to text.
  const formData = new FormData()

  // Append the selected file using the field name "file".
  // This must match the upload parameter expected by FastAPI.
  formData.append("file", file)

  // Send a POST request containing the selected file.
  const response = await fetch(DOCUMENTS_URL, {
    method: "POST",
    body: formData,
  })

  // Do not manually set Content-Type for FormData.
  // The browser generates the multipart Content-Type header,
  // including the boundary used to separate parts of the request body.

  // Handle failures such as duplicate documents, unsupported
  // file formats, excessive file sizes or other backend errors.
  await checkResponse(response, "Failed to upload document")

  // Return the resulting document record to DocumentUploadForm.
  // The form then notifies KnowledgeBasePage to refresh its list.
  return response.json()
}


/**
 * Retrieve extracted text chunks belonging to a specific document.
 *
 * Called by DocumentPreview when an employee opens a document
 * or navigates between pages of its extracted passages.
 *
 * Returns an array of DocumentChunk objects.
 */
export async function getDocumentChunks(
  documentId: number,
  limit: number,
  offset: number,
  signal?: AbortSignal,
): Promise<DocumentChunk[]> {

  // Construct pagination parameters for the document's chunks.
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  })

  // Insert the document's ID into the URL path.
  // This tells FastAPI which document's stored chunks to retrieve.
  //
  // Example:
  // /api/documents/3/chunks?limit=11&offset=0
  const response = await fetch(
    `${DOCUMENTS_URL}/${documentId}/chunks?${query.toString()}`,
    { signal },
  )

  // Handle unsuccessful HTTP responses using the shared helper.
  await checkResponse(response, "Failed to retrieve document chunks")

  // Return the stored text passages and their associated metadata,
  // such as chunk indexes and PDF page references.
  return response.json()
}


/**
 * Permanently delete a document using its unique ID.
 *
 * Called by KnowledgeBasePage after the employee confirms deletion.
 * The backend removes the document and its associated chunks
 * and embeddings from PostgreSQL.
 *
 * Promise<void> indicates that the operation completes without
 * returning any document data.
 */
export async function deleteDocument(
  documentId: number,
): Promise<void> {

  // Send an HTTP DELETE request to the selected document's endpoint.
  //
  // Example:
  // DELETE /api/documents/3
  const response = await fetch(
    `${DOCUMENTS_URL}/${documentId}`,
    { method: "DELETE" },
  )

  // Throw an error if the backend could not complete the deletion.
  await checkResponse(response, "Failed to delete document")

  // The DELETE endpoint returns HTTP 204 (No Content).
  // There is therefore no JSON response to parse.
  //
  // After successful completion, KnowledgeBasePage refreshes
  // the document list and clears outdated search results.
}


/**
 * Perform semantic search across Knowledge Base documents.
 *
 * Called by the KnowledgeSearch component when an employee
 * submits a natural language query.
 *
 * query: Search text entered by the employee.
 * limit: Maximum number of relevant passages to retrieve.
 *
 * The backend generates a query embedding using Ollama and
 * compares it against stored document embeddings using pgvector.
 *
 * Returns relevant passages, similarity scores and source metadata.
 */
export async function searchDocuments(
  query: string,

  // Default parameter value: use five results when the caller
  // does not provide a specific limit.
  limit: number = 5,
): Promise<KnowledgeSearchResult[]> {

  // Construct the search query parameters.
  //
  // { query } is shorthand for { query: query }.
  // URLSearchParams automatically encodes spaces and special
  // characters contained in the employee's search text.
  const params = new URLSearchParams({
    query,
    limit: String(limit),
  })

  // Send a GET request to the semantic search endpoint.
  //
  // Example:
  // /api/documents/search?query=return+policy&limit=5
  //
  // The frontend sends ordinary text, not an embedding.
  // Query embedding generation and similarity calculations
  // are performed entirely by the backend.
  const response = await fetch(
    `${DOCUMENTS_URL}/search?${params.toString()}`,
  )

  // Handle search failures using the shared response checker.
  await checkResponse(response, "Failed to search documents")

  // Return the retrieved passages to KnowledgeSearch,
  // which uses React state to display them alongside their
  // source information and similarity scores.
  return response.json()
}