/**
 * Defines the TypeScript data structures used by the AI Assistant.
 *
 * - Mirrors the backend's Pydantic request and response schemas.
 * - Defines generated answers and supporting document citations.
 * - Represents user and assistant messages in the chat interface.
 *
 * These types provide compile-time type safety when communicating
 * with the assistant REST API and displaying conversation messages.
 */

// The two possible outcomes returned by the RAG service.
export type AssistantStatus =
  | "answered"
  | "insufficient_information"


// Represents a supporting passage retrieved from PostgreSQL.
// Corresponds to the backend's RAGCitation schema.
export interface RAGCitation {
  source_id: number
  chunk_id: number
  document_id: number
  filename: string
  chunk_index: number
  page_number: number | null
  content: string
  similarity: number
}


// The JSON body submitted to the assistant endpoint.
export interface AssistantRequest {
  message: string
}


// Corresponds to the backend's RAGResponse schema.
export interface RAGResponse {
  status: AssistantStatus
  answer: string
  citations: RAGCitation[]
}


// A discriminated union represents two different message shapes.
//
// TypeScript uses the role field to determine which properties
// are available. Only assistant messages contain a RAG response.
export type ChatMessage =
  | {
      id: string
      role: "user"
      content: string
    }
  | {
      id: string
      role: "assistant"
      response: RAGResponse
    }