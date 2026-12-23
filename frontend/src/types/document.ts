/**
 * Defines the shared TypeScript types used by the Knowledge Base
 * feature in RetailAssist AI.
 *
 * Responsibilities:
 * - Define supported document file types and processing statuses.
 * - Describe document metadata returned by the backend.
 * - Define the structure of extracted document chunks.
 * - Define the structure of semantic search results.
 *
 * These types correspond to the backend's Pydantic document schemas,
 * keeping the frontend's expected data structures consistent with
 * FastAPI's JSON responses.
 *
 * Used by:
 * - api/documents.ts      → Types API responses.
 * - KnowledgeBasePage    → Stores and displays document records.
 * - DocumentUploadForm   → Types uploaded document records.
 * - DocumentPreview      → Stores and displays extracted chunks.
 * - KnowledgeSearch      → Stores and displays semantic search results.
 *
 * Data flow:
 *
 * PostgreSQL → SQLAlchemy models → Pydantic schemas
 *     → FastAPI JSON response → api/documents.ts → React components
 *
 * TypeScript types provide compile-time checking. They do not
 * validate incoming JSON at runtime or create database tables.
 * Backend validation remains the responsibility of Pydantic.
 */


// A union type restricts a value to one of the listed alternatives.
// This corresponds to the supported document file types in the backend.
//
// export allows other TypeScript modules to import and reuse this type.
export type DocumentFileType = "pdf" | "txt" | "md"


// Define the permitted document processing statuses.
//
// Processing: The document is undergoing ingestion.
// Ready: The document has been successfully processed.
// Failed: An error occurred during document processing.
export type DocumentStatus =
  | "Processing"
  | "Ready"
  | "Failed"


/**
 * Represents a document record returned by FastAPI.
 *
 * Named KnowledgeDocument to distinguish it from JavaScript's
 * built-in Document type, which represents the browser page.
 *
 * An interface defines the expected properties and their types.
 * This interface describes document metadata rather than the
 * original uploaded file or its extracted text passages.
 */
export interface KnowledgeDocument {

  // Unique database-generated document identifier.
  id: number

  // Original filename provided during upload.
  filename: string

  // File format restricted to our supported file types.
  file_type: DocumentFileType

  // Original file size in bytes.
  // KnowledgeBasePage converts this value into KiB for display.
  size_bytes: number

  // Hash generated from the file's contents.
  // The backend uses this fingerprint to detect duplicate uploads.
  content_hash: string

  // Current ingestion status.
  // KnowledgeBasePage uses this value to select a status badge.
  status: DocumentStatus

  // Stored processing error, or null when no error exists.
  // The union allows either a string or an explicit null value.
  error_message: string | null

  // Creation timestamp received as an ISO-formatted JSON string.
  // JavaScript converts this into a Date object when displaying it.
  created_at: string
}


/**
 * Represents an individual extracted document passage.
 *
 * During ingestion, the backend extracts document text and
 * divides it into smaller passages called chunks.
 *
 * Each chunk belongs to a document and is stored in PostgreSQL
 * alongside its embedding. However, the frontend only needs
 * the passage content and metadata for document previews.
 *
 * Used by getDocumentChunks() and DocumentPreview.tsx.
 */
export interface DocumentChunk {

  // Unique database-generated chunk identifier.
  id: number

  // Foreign key identifying the document that owns this chunk.
  // A single document can contain multiple chunks.
  document_id: number

  // Zero-based position of this chunk within its document.
  // Used to preserve the original ordering of extracted passages.
  chunk_index: number

  // Original PDF page number, when available.
  // null indicates that no PDF page reference exists,
  // such as for TXT and Markdown documents.
  page_number: number | null

  // Extracted text contained within this passage.
  content: string
}


/**
 * Represents a passage returned by semantic search.
 *
 * The backend generates an embedding for the employee's query
 * and uses pgvector to retrieve similar stored document chunks.
 *
 * Unlike DocumentChunk, this interface also includes the source
 * filename and calculated similarity score, allowing the frontend
 * to display both the relevant passage and where it originated.
 *
 * Used by searchDocuments() and KnowledgeSearch.tsx.
 */
export interface KnowledgeSearchResult {

  // Unique identifier of the retrieved document chunk.
  chunk_id: number

  // Identifier of the document containing this passage.
  document_id: number

  // Source document's filename.
  // Included so the frontend can identify the source without
  // making an additional API request for document metadata.
  filename: string

  // Original zero-based position of the chunk within its document.
  chunk_index: number

  // Original PDF page reference, when available.
  // Useful for tracing retrieved information back to its source
  // and supporting future RAG citations.
  page_number: number | null

  // Original text of the retrieved passage, not AI-generated text.
  content: string

  // Cosine similarity calculated by the backend.
  // Higher values indicate greater similarity between the query
  // embedding and the stored chunk embedding.
  //
  // This measures vector similarity, not the probability
  // that the passage contains a correct answer.
  similarity: number
}