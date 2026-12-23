/**
 * Defines the structure of knowledge base data received
 * from the backend API.
 */

export type DocumentFileType = "pdf" | "txt" | "md"

export type DocumentStatus =
  | "Processing"
  | "Ready"
  | "Failed"


// Named KnowledgeDocument to distinguish it from JavaScript's
// built-in Document type, which represents the browser page.
export interface KnowledgeDocument {
  id: number
  filename: string
  file_type: DocumentFileType
  size_bytes: number
  content_hash: string
  status: DocumentStatus
  error_message: string | null
  created_at: string
}