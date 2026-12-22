/**
 * Provides functions for communicating with the ticket REST API.
 * Keeps HTTP request logic separate from React components.
 * Handles search, filtering and pagination parameters.
 */

// Import TypeScript types describing ticket objects and query parameters.
// import type is used because these types are only needed for type checking.
import type {
  Ticket,
  TicketListParams,
  TicketCreate,
  TicketUpdate,
} from "../types/ticket"

// Relative API path forwarded to FastAPI through the Vite development proxy.
const TICKETS_URL = "/api/tickets"

/**
 * Retrieve tickets from the backend using search, filters and pagination.
 *
 * params contains the query parameters for the request.
 * signal optionally allows the request to be cancelled.
 * Returns a Promise that resolves to an array of Ticket objects.
 */
export async function getTickets(
  params: TicketListParams,
  signal?: AbortSignal,
): Promise<Ticket[]> {

  // Construct URL query parameters and automatically encode special characters.
  const query = new URLSearchParams()

  // Include search text only if it is not empty after removing surrounding spaces.
  if (params.search.trim()) {
    query.set("search", params.search.trim())
  }

  // Include optional filters only when a value has been selected.
  if (params.category) {
    query.set("category", params.category)
  }

  if (params.priority) {
    query.set("priority", params.priority)
  }

  if (params.status) {
    query.set("status", params.status)
  }

  if (params.source) {
    query.set("source", params.source)
  }

  // limit controls how many records are requested.
  // offset controls how many records are skipped.
  // String() converts the numeric values into URL-compatible strings.
  query.set("limit", String(params.limit))
  query.set("offset", String(params.offset))

  // Send an HTTP GET request and wait for the backend's response.
  // Template literals (`${...}`) insert values directly into a string.
  // Example: /api/tickets?category=Hardware&limit=11&offset=0
  const response = await fetch(
    `${TICKETS_URL}?${query.toString()}`,
    { signal },
  )

  // fetch does not automatically throw an error for unsuccessful HTTP responses.
  // response.ok indicates whether the status code is between 200 and 299.
  if (!response.ok) {
    throw new Error(
      `Failed to retrieve tickets (${response.status})`,
    )
  }

  // Parse the JSON response into JavaScript data and return it.
  return response.json()
}

// Send a POST request containing the information needed
// to create a ticket.
export async function createTicket(
  data: TicketCreate,
): Promise<Ticket> {

  const response = await fetch(TICKETS_URL, {

    // Unlike GET, POST sends data to the backend.
    method: "POST",

    // Tell FastAPI that the request body contains JSON.
    headers: {
      "Content-Type": "application/json",
    },

    // Convert the TypeScript object into a JSON string
    // that can be transmitted through HTTP.
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    throw new Error(
      `Failed to create ticket (${response.status})`,
    )
  }

  // Return the complete ticket, including the ID, status,
  // source and timestamps assigned by the backend.
  return response.json()
}

// Update an existing ticket using its unique ID.
export async function updateTicket(
  id: number,
  data: TicketUpdate,
): Promise<Ticket> {

  const response = await fetch(`${TICKETS_URL}/${id}`, {
    method: "PATCH",

    headers: {
      "Content-Type": "application/json",
    },

    body: JSON.stringify(data),
  })

  if (!response.ok) {
    throw new Error(
      `Failed to update ticket (${response.status})`,
    )
  }

  return response.json()
}