/**
 * Handles HTTP communication between the frontend and
 * the ticket REST API in RetailAssist AI.
 *
 * Responsibilities:
 * - Retrieve tickets using search, filters and pagination.
 * - Create new tickets through POST requests.
 * - Update existing tickets through PATCH requests.
 * - Convert request data into appropriate HTTP formats.
 * - Handle unsuccessful HTTP responses.
 * - Return parsed ticket data to React components.
 *
 * This module separates HTTP request logic from React components.
 * Components can retrieve or modify tickets without needing to
 * know how the underlying HTTP requests are constructed.
 *
 * Component relationships:
 *
 * TicketsPage → getTickets()
 * TicketForm  → createTicket(), updateTicket()
 *
 * Application data flow:
 *
 * React component
 *     → api/tickets.ts
 *     → Vite development proxy
 *     → FastAPI endpoint
 *     → Pydantic validation
 *     → SQLAlchemy / Psycopg
 *     → PostgreSQL
 *     → JSON response
 *     → React component updates its state
 *
 * This module does not render interface elements or manage React state.
 * Its responsibility is to exchange data with the backend.
 */


// Import shared TypeScript types describing the data exchanged
// between the frontend and backend.
//
// Ticket: Complete ticket record returned by FastAPI.
// TicketListParams: Search, filters and pagination parameters.
// TicketCreate: Required fields for creating a ticket.
// TicketUpdate: Optional fields for modifying an existing ticket.
//
// import type is used because these definitions are required
// for compile-time type checking, not runtime execution.
import type {
  Ticket,
  TicketListParams,
  TicketCreate,
  TicketUpdate,
} from "../types/ticket"


// Base URL for all ticket-related API requests.
//
// The Vite development proxy forwards requests beginning with
// /api from the frontend on port 5173 to FastAPI on port 8000.
//
// Using a relative URL avoids hardcoding the backend address
// throughout the frontend's API functions.
const TICKETS_URL = "/api/tickets"


/**
 * Retrieve tickets from the backend using search, filters and pagination.
 *
 * Called by TicketsPage when the component mounts, applied filters
 * change, pagination changes or a ticket is successfully saved.
 *
 * params: Contains filters and pagination parameters.
 * signal: Optional AbortSignal for cancelling obsolete requests.
 *
 * Promise<Ticket[]> indicates that this asynchronous function
 * eventually resolves to an array of complete ticket objects.
 */
export async function getTickets(
  params: TicketListParams,
  signal?: AbortSignal,
): Promise<Ticket[]> {

  // URLSearchParams is a built-in JavaScript class for constructing
  // URL query parameters and encoding special characters.
  const query = new URLSearchParams()

  // Include search text only if it is not empty after removing
  // surrounding whitespace with trim().
  //
  // The backend uses this value to search ticket titles
  // and descriptions.
  if (params.search.trim()) {
    query.set("search", params.search.trim())
  }

  // Include each optional filter only when a value is supplied.
  //
  // An empty string represents the All option in TicketFilters.
  // Omitting the parameter tells the backend that no restriction
  // should be applied to that field.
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

  // Add pagination parameters to the request.
  //
  // limit determines how many matching records to retrieve.
  // offset determines how many matching records to skip.
  //
  // URL query parameters are transmitted as text, so String()
  // converts the numeric pagination values into strings.
  query.set("limit", String(params.limit))
  query.set("offset", String(params.offset))

  // Construct the complete request URL using a template literal.
  // ${...} inserts JavaScript values directly into a string.
  //
  // Example:
  // /api/tickets?category=Hardware&limit=11&offset=0
  //
  // fetch sends an HTTP GET request by default.
  // await waits for the response without blocking the browser.
  //
  // The optional signal is supplied by TicketsPage's AbortController
  // to cancel requests when filters, pages or screens change.
  const response = await fetch(
    `${TICKETS_URL}?${query.toString()}`,
    { signal },
  )

  // fetch does not automatically throw an error when the backend
  // returns an unsuccessful HTTP status code.
  //
  // response.ok is true for status codes between 200 and 299.
  // Throw an Error for unsuccessful responses so TicketsPage
  // can catch it and display an appropriate error message.
  if (!response.ok) {
    throw new Error(
      `Failed to retrieve tickets (${response.status})`,
    )
  }

  // Parse the JSON response body into JavaScript data.
  //
  // TicketsPage stores the returned array in tickets state
  // and passes the visible records to TicketTable.
  //
  // TypeScript describes the expected response structure,
  // but response.json() does not validate it against that type.
  return response.json()
}


/**
 * Create a new support ticket using the supplied ticket data.
 *
 * Called by TicketForm when submitting a new ticket.
 *
 * data contains the fields defined by TicketCreate:
 * title, description, category and priority.
 *
 * Returns the complete newly created ticket record.
 */
export async function createTicket(
  data: TicketCreate,
): Promise<Ticket> {

  // Send an HTTP request to the ticket collection endpoint.
  const response = await fetch(TICKETS_URL, {

    // POST submits data to the backend to create a new resource.
    // FastAPI validates the payload before storing the ticket
    // in PostgreSQL.
    method: "POST",

    // HTTP headers provide additional information about the request.
    // Content-Type tells FastAPI how to interpret the request body.
    headers: {
      "Content-Type": "application/json",
    },

    // Convert the JavaScript object into JSON text so it can
    // be transmitted in the HTTP request body.
    //
    // Unlike GET query parameters, the ticket fields are sent
    // inside the request body.
    body: JSON.stringify(data),
  })

  // Throw an error if the creation request was unsuccessful.
  // TicketForm catches this error and displays it to the employee.
  if (!response.ok) {
    throw new Error(
      `Failed to create ticket (${response.status})`,
    )
  }

  // Return the complete ticket, including the database-generated ID
  // and the status, source and timestamps assigned by the backend.
  //
  // After the request succeeds, TicketForm calls its onSaved
  // callback, allowing TicketsPage to refresh the ticket list.
  return response.json()
}


/**
 * Update an existing ticket using its unique database ID.
 *
 * Called by TicketForm when submitting changes to an existing ticket.
 *
 * id: Identifies the ticket being updated.
 * data: Contains only the fields that have been modified.
 *
 * Returns the complete updated ticket record.
 */
export async function updateTicket(
  id: number,
  data: TicketUpdate,
): Promise<Ticket> {

  // Insert the ticket's unique ID into the endpoint path.
  //
  // Example:
  // PATCH /api/tickets/42
  //
  // This identifies the specific record that FastAPI should update.
  const response = await fetch(`${TICKETS_URL}/${id}`, {

    // PATCH performs a partial update rather than replacing
    // the entire ticket record.
    //
    // For example, sending only { status: "Resolved" }
    // updates the status without changing the other ticket fields.
    method: "PATCH",

    // Indicate that the request body contains JSON.
    headers: {
      "Content-Type": "application/json",
    },

    // Serialize the object containing only the modified fields.
    // Pydantic validates these changes before SQLAlchemy
    // applies them to the existing database record.
    body: JSON.stringify(data),
  })

  // Throw an error if the update fails, such as when the ticket
  // does not exist or the supplied changes fail backend validation.
  if (!response.ok) {
    throw new Error(
      `Failed to update ticket (${response.status})`,
    )
  }

  // Return the complete updated ticket as JavaScript data.
  //
  // TicketForm then notifies TicketsPage through onSaved,
  // triggering a fresh GET request so TicketTable reflects
  // the latest records stored in PostgreSQL.
  return response.json()
}