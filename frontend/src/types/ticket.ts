/**
 * Defines the shared TypeScript types used by the ticket management
 * feature in RetailAssist AI.
 *
 * Responsibilities:
 * - Define permitted ticket categories, priorities, statuses and sources.
 * - Describe complete ticket records returned by the backend.
 * - Define the data required for ticket creation and partial updates.
 * - Define search, filtering and pagination parameters.
 *
 * These types correspond to the backend's SQLAlchemy models
 * and Pydantic schemas, keeping the frontend's expected data
 * structures consistent with the backend API.
 *
 * Used by:
 * - TicketsPage.tsx    → Ticket records, filter state and pagination.
 * - TicketFilters.tsx  → Search and filter values.
 * - TicketTable.tsx    → Ticket records and priority/status styling.
 * - TicketForm.tsx     → Form values and creation/update payloads.
 * - api/tickets.ts     → API request parameters and response types.
 *
 * Application data flow:
 *
 * Frontend sends data:
 * TypeScript interfaces → React components → api/tickets.ts
 *     → FastAPI → Pydantic validation → SQLAlchemy → PostgreSQL
 *
 * Backend returns data:
 * PostgreSQL → SQLAlchemy → Pydantic schemas → JSON response
 *     → api/tickets.ts → React components
 *
 * TypeScript provides compile-time type checking.
 * These types do not create database tables or validate incoming
 * JSON at runtime. Backend validation remains the responsibility
 * of Pydantic and database constraints.
 */


// A union type restricts a value to one of the listed alternatives.
//
// The | operator represents a union of permitted types or values.
// These string literal types correspond to the enum values
// defined in our backend SQLAlchemy ticket model.
//
// export allows other TypeScript modules to import these definitions.
export type TicketCategory =
  | "Software"
  | "Hardware"
  | "Network"
  | "Access"
  | "Other"


// Define the permitted ticket priority levels.
// Used by TicketForm for input, TicketFilters for filtering,
// and TicketTable for color-coded priority badges.
export type TicketPriority = "Low" | "Medium" | "High"


// Define the permitted stages of a ticket's workflow.
//
// Open: A newly created or unresolved ticket.
// In Progress: The issue is being investigated or addressed.
// Resolved: A solution has been provided.
// Closed: The ticket has been finalized.
export type TicketStatus =
  | "Open"
  | "In Progress"
  | "Resolved"
  | "Closed"


// Identify how a ticket originated.
//
// Manual: Created directly by an employee.
// AI: Originated from the AI-assisted ticket creation workflow.
export type TicketSource = "Manual" | "AI"


/**
 * Represents a complete ticket record returned by FastAPI.
 *
 * Corresponds to the backend's TicketRead Pydantic schema.
 *
 * An interface describes the expected structure of an object,
 * including its required properties and their types.
 *
 * Used by TicketsPage to store retrieved records, TicketTable
 * to display them, and TicketForm to initialize an existing ticket
 * when entering editing mode.
 */
export interface Ticket {

  // Unique database-generated primary key.
  id: number

  // Short summary of the support request.
  title: string

  // Detailed explanation of the reported issue.
  description: string

  // Ticket classification restricted to permitted categories.
  category: TicketCategory

  // Assigned urgency level.
  priority: TicketPriority

  // Current stage of the ticket's workflow.
  status: TicketStatus

  // Identifies how the ticket was created.
  source: TicketSource

  // FastAPI serializes Python datetime objects into ISO-formatted
  // strings when returning JSON responses.
  //
  // TicketTable and TicketForm convert these strings into
  // JavaScript Date objects when displaying them.
  created_at: string
  updated_at: string
}


/**
 * Defines the data required to create a new ticket.
 *
 * Corresponds to the backend's TicketCreate Pydantic schema.
 *
 * TicketForm constructs an object matching this interface
 * and passes it to createTicket() in api/tickets.ts.
 *
 * The API module sends the object as JSON in a POST request.
 *
 * ID, status, source and timestamps are intentionally excluded
 * because these values are assigned by the backend during creation.
 */
export interface TicketCreate {

  // All four properties are required because none are marked optional.
  title: string
  description: string
  category: TicketCategory
  priority: TicketPriority
}


/**
 * Defines the permitted fields for updating an existing ticket.
 *
 * Corresponds to the backend's TicketUpdate Pydantic schema.
 *
 * TicketForm compares the employee's current form values against
 * the original ticket and builds an object containing only changes.
 *
 * api/tickets.ts sends those changes in a PATCH request using
 * the existing ticket's ID in the endpoint URL.
 */
export interface TicketUpdate {

  // The ? makes each property optional.
  //
  // For example, { status: "Resolved" } is a valid partial update
  // without supplying the title, description, category or priority.
  //
  // Optional properties may be omitted. They do not automatically
  // permit null values when strict null checking is enabled.
  //
  // Although this TypeScript interface allows an empty object,
  // TicketForm and the backend validator reject empty updates.
  title?: string
  description?: string
  category?: TicketCategory
  priority?: TicketPriority
  status?: TicketStatus
}


/**
 * Defines the search and filtering values used by TicketsPage
 * and TicketFilters.
 *
 * TicketsPage uses this interface for both draft filters
 * and applied filters.
 *
 * Draft filters represent current employee selections.
 * Applied filters determine which tickets the backend retrieves.
 */
export interface TicketFilters {

  // Search text entered by the employee.
  // The backend searches matching ticket titles or descriptions.
  search: string

  // Each filter accepts either a permitted enum value or
  // an empty string.
  //
  // An empty string represents the All option, meaning
  // no filtering should be applied to that field.
  //
  // These empty values are UI conventions, not valid
  // category, priority, status or source values for stored tickets.
  //
  // api/tickets.ts omits empty filters when constructing
  // the GET request's query parameters.
  category: TicketCategory | ""
  priority: TicketPriority | ""
  status: TicketStatus | ""
  source: TicketSource | ""
}


/**
 * Defines the complete parameters needed to retrieve tickets.
 *
 * extends inherits all properties from TicketFilters and adds
 * the pagination parameters required by the backend.
 *
 * TicketsPage combines its applied filters with limit and offset,
 * then passes the resulting object to getTickets() in api/tickets.ts.
 *
 * The API module converts these properties into URL query parameters
 * and sends them to FastAPI.
 */
export interface TicketListParams extends TicketFilters {

  // Maximum number of matching tickets to retrieve.
  //
  // TicketsPage requests 11 records while displaying 10,
  // using the extra record to determine whether another page exists.
  limit: number

  // Number of matching records the backend should skip.
  //
  // Calculated by multiplying the internal page index
  // by the number of tickets displayed per page.
  //
  // Page index 0 → offset 0.
  // Page index 1 → offset 10.
  // Page index 2 → offset 20.
  offset: number
}