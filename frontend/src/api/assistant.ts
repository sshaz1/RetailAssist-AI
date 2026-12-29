/**
 * Handles HTTP communication between the AI Assistant frontend
 * and the FastAPI backend.
 *
 * - Sends employee messages to the assistant REST API.
 * - Converts request objects into JSON for HTTP transmission.
 * - Handles connection failures and backend error responses.
 * - Returns AI-generated answers and supporting document citations.
 *
 * Connects the Assistant page to the backend's RAG pipeline,
 * keeping API communication separate from React components
 * and user interface logic.
 */

import type {
  AssistantRequest,
  RAGResponse,
} from "../types/assistant"


const ASSISTANT_URL = "/api/assistant/message"


// Promise<RAGResponse> means that this asynchronous function
// eventually returns a RAGResponse object.

// async - Allows the function to use await.
// Ensures the function returns a Promise.
// Allows the browser to remain responsive while waiting for the request to finish.
export async function sendMessage(
  message: string,
): Promise<RAGResponse> {

  const payload: AssistantRequest = {message,}

  let response: Response

  try {

    response = await fetch(ASSISTANT_URL, {
      method: "POST",

      // Inform FastAPI that the request body contains JSON.
      headers: {
        "Content-Type": "application/json",
      },

      // Convert the TypeScript object into a JSON string
      // suitable for transmission through HTTP.
      body: JSON.stringify(payload),
    })

  } catch {

    // fetch throws when it cannot reach the backend.
    throw new Error(
      "Unable to connect to the RetailAssist backend. " +
      "Please ensure the backend is running.",
    )
  }

  // fetch does not automatically throw for HTTP error
  // responses such as 422, 502 or 503.
  if (!response.ok) {

    // Attempt to extract the helpful error message returned
    // by FastAPI. The body may not always contain valid JSON.
    const data = await response.json().catch(() => null)

    if (typeof data?.detail === "string") {
      throw new Error(data.detail)
    }

    throw new Error(
      `The assistant request failed (${response.status}).`,
    )
  }

  // Convert the successful JSON response into a JavaScript object.
  // The backend's Pydantic schema controls its expected structure.
  return response.json()
}