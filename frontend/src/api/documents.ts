/**
 * Handles HTTP communication with the knowledge base API.
 *
 * - Retrieves uploaded documents.
 * - Uploads new documents.
 * - Extracts error messages from backend responses.
 */

import type { KnowledgeDocument } from "../types/document"


const DOCUMENTS_URL = "/api/documents"


async function checkResponse(
  response: Response,
  fallback: string,
): Promise<void> {

  if (response.ok) {
    return
  }

  let message = `${fallback} (${response.status})`

  try {

    // FastAPI includes error messages in a detail property.
    // Retrieve it so employees see useful messages instead of
    // only receiving an HTTP error code.
    const data = await response.json()

    if (typeof data.detail === "string") {
      message = data.detail
    }

  } catch {
    // Keep the fallback message if the response cannot be parsed.
  }

  throw new Error(message)
}


export async function getDocuments(
  limit: number,
  offset: number,
  signal?: AbortSignal,
): Promise<KnowledgeDocument[]> {

  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  })

  const response = await fetch(
    `${DOCUMENTS_URL}?${query.toString()}`,
    { signal },
  )

  await checkResponse(response, "Failed to retrieve documents")

  return response.json()
}


export async function uploadDocument(
  file: File,
): Promise<KnowledgeDocument> {

  // File represents a file selected through the browser.
  // FormData constructs a multipart/form-data request.
  const formData = new FormData()

  // "file" matches the parameter name expected by FastAPI.
  formData.append("file", file)

  const response = await fetch(DOCUMENTS_URL, {
    method: "POST",
    body: formData,
  })

  // Do not manually set Content-Type for FormData.
  // The browser generates the correct multipart header.

  await checkResponse(response, "Failed to upload document")

  return response.json()
}