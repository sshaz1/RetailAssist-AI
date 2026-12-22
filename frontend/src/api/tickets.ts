/**
 * Provides functions for communicating with the ticket REST API.
 * Keeps HTTP request logic separate from React components.
 */

// Import only the TypeScript type, not a runtime JavaScript value.
import type { Ticket } from "../types/ticket"


const TICKETS_URL = "/api/tickets"


// async functions return a Promise because network requests
// take time to complete.
//
// Promise<Ticket[]> means this function eventually returns
// an array of Ticket objects.
//
// signal is optional and allows React to cancel an unnecessary request.
export async function getTickets(
  signal?: AbortSignal,
): Promise<Ticket[]> {

  // fetch() is a native browser function for sending HTTP requests.
  // It uses GET by default.
  const response = await fetch(TICKETS_URL, { signal })

  // fetch does not automatically throw an error for HTTP 4xx or 5xx
  // responses, so we must explicitly check whether it succeeded.
  if (!response.ok) {
    throw new Error(`Failed to retrieve tickets (${response.status})`)
  }

  // Convert the JSON response into JavaScript objects.
  return response.json()
}