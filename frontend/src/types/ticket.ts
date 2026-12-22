/**
 * Defines the structure of ticket data used by the frontend.
 * These types correspond to our backend Pydantic schemas.
 */

// A union type restricts a value to one of the listed alternatives.
// Similar to the enums we created in Python.
export type TicketCategory =
  | "Software"
  | "Hardware"
  | "Network"
  | "Access"
  | "Other"

export type TicketPriority = "Low" | "Medium" | "High"

export type TicketStatus =
  | "Open"
  | "In Progress"
  | "Resolved"
  | "Closed"

export type TicketSource = "Manual" | "AI"

// An interface describes the expected structure of an object.
// TypeScript uses it to detect incorrect or missing fields.
export interface Ticket {
  id: number
  title: string
  description: string
  category: TicketCategory
  priority: TicketPriority
  status: TicketStatus
  source: TicketSource

  // API timestamps are received as ISO-formatted strings.
  created_at: string
  updated_at: string
}


// Data required when creating a new ticket.
// Fields such as ID and timestamps are assigned by the backend.
export interface TicketCreate {
  title: string
  description: string
  category: TicketCategory
  priority: TicketPriority
}


// The question mark makes a property optional.
// A PATCH request only needs to contain fields being updated.
export interface TicketUpdate {
  title?: string
  description?: string
  category?: TicketCategory
  priority?: TicketPriority
  status?: TicketStatus
}

// Represents the filters available on the Tickets page.
//
// An empty string means that no filter has been selected.
// For example, category: "" means show all categories.
export interface TicketFilters {
  search: string
  category: TicketCategory | ""
  priority: TicketPriority | ""
  status: TicketStatus | ""
  source: TicketSource | ""
}


// extends inherits all properties from TicketFilters
// and adds the pagination parameters.
export interface TicketListParams extends TicketFilters {
  limit: number
  offset: number
}