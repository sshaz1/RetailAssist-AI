/**
 * Displays support ticket records in a responsive table.
 *
 * Responsibilities:
 * - Convert ticket objects into individual table rows.
 * - Display ticket details and creation dates.
 * - Provide color-coded priority and status badges.
 * - Display an empty-state message when no tickets match.
 * - Allow employees to select an existing ticket for editing.
 *
 * TicketsPage.tsx retrieves tickets from the backend, manages
 * pagination and passes the currently visible tickets to this component.
 *
 * TicketTable is a presentation component. It does not maintain
 * its own ticket state, retrieve records or perform database updates.
 * Instead, it displays the supplied data and uses a callback to
 * notify its parent when an employee selects a ticket.
 *
 * Application flow — displaying tickets:
 *
 * PostgreSQL
 *     → FastAPI
 *     → api/tickets.ts (getTickets)
 *     → TicketsPage (tickets state)
 *     → TicketTable (visibleTickets prop)
 *     → Rendered table rows
 *
 * Application flow — editing a ticket:
 *
 * Employee clicks View / Edit
 *     → TicketTable calls onEdit(ticket)
 *     → TicketsPage updates activeForm
 *     → TicketForm displays the selected ticket
 *     → Employee submits changes
 *     → Backend updates the ticket
 *     → TicketsPage refreshes the list
 *     → TicketTable displays updated records
 */


// Import shared TypeScript types describing complete ticket records
// and the permitted priority and status values.
import type {
  Ticket,
  TicketPriority,
  TicketStatus,
} from "../../types/ticket"


/**
 * Define the props received from TicketsPage.
 *
 * The parent provides both the data to display and the functions
 * needed to respond to employee interactions.
 */
interface TicketTableProps {

  // Array of ticket objects supplied by TicketsPage.
  // The parent has already applied pagination before passing this array.
  tickets: Ticket[]

  // Callback that receives the ticket selected by the employee.
  // TicketsPage uses this callback to enter editing mode.
  onEdit: (ticket: Ticket) => void

  // Boolean indicating whether another ticket form is already open.
  // Used to disable editing actions while a form is active.
  editingDisabled: boolean
}


// Record<KeyType, ValueType> describes an object whose keys
// and values must match the specified types.
//
// Every permitted TicketPriority must have a corresponding
// string containing its Tailwind CSS styling classes.
const priorityStyles: Record<TicketPriority, string> = {
  Low: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  Medium: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  High: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
}


// Map each permitted ticket status to its badge colors.
//
// Keeping these mappings outside the component avoids repeating
// conditional styling logic for every individual table row.
const statusStyles: Record<TicketStatus, string> = {
  Open: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  "In Progress": "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Resolved: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  Closed: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
}


/**
 * Render the supplied ticket records.
 *
 * Object destructuring extracts tickets, onEdit and editingDisabled
 * directly from the props object supplied by TicketsPage.
 */
export default function TicketTable({
  tickets,
  onEdit,
  editingDisabled,
}: TicketTableProps) {

  // Early return: display an empty-state message instead of
  // rendering a table when there are no matching tickets.
  //
  // This can occur when the database is empty or the applied
  // search and filters do not match any records.
  if (tickets.length === 0) {
    return (
      <div className="p-10 text-center text-sm text-slate-700 dark:text-slate-300">
        No matching tickets found.
      </div>
    )
  }

  return (

    // Allow horizontal scrolling if the table is wider
    // than the available screen space.
    <div className="overflow-x-auto">

      <table className="w-full text-left text-sm">

        {/* Define the table header.

            thead: Table header section.
            tr: Table row.
            th: Table heading cell. */}
        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <tr>
            <th className="p-4">ID</th>
            <th className="p-4">Title</th>
            <th className="p-4">Category</th>
            <th className="p-4">Priority</th>
            <th className="p-4">Status</th>
            <th className="p-4">Source</th>
            <th className="p-4">Created</th>
            <th className="p-4">Actions</th>
          </tr>
        </thead>

        <tbody>

          {/* map() transforms each ticket object into a JSX table row.

              The ticket parameter represents the current object
              being processed from the tickets array.

              React uses the database-generated ticket ID as a
              stable, unique key to identify each row when records
              are added, updated, removed or reordered. */}
          {tickets.map((ticket) => (
            <tr
              key={ticket.id}
              className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
            >

              {/* Display the unique database-generated ticket ID.
                  Curly braces insert JavaScript values into JSX. */}
              <td className="whitespace-nowrap p-4 text-slate-700 dark:text-slate-300">
                #{ticket.id}
              </td>

              {/* Display the ticket's title with emphasized styling. */}
              <td className="p-4 font-medium text-slate-900 dark:text-slate-100">
                {ticket.title}
              </td>

              <td className="p-4">
                {ticket.category}
              </td>

              <td className="p-4">

                {/* Display the priority as a color-coded badge.

                    A template literal combines shared badge classes
                    with the classes retrieved from priorityStyles.

                    For example, priorityStyles["High"] returns
                    the styling for a red priority badge. */}
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${priorityStyles[ticket.priority]}`}
                >
                  {ticket.priority}
                </span>
              </td>

              <td className="p-4">

                {/* Use the same mapping approach for ticket statuses.

                    whitespace-nowrap prevents multi-word statuses,
                    such as In Progress, from wrapping across lines. */}
                <span
                  className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}
                >
                  {ticket.status}
                </span>
              </td>

              {/* Display whether the ticket originated from
                  manual creation or the AI workflow. */}
              <td className="p-4">
                {ticket.source}
              </td>

              <td className="whitespace-nowrap p-4 text-slate-700 dark:text-slate-300">

                {/* FastAPI returns timestamps as ISO-formatted strings.

                    new Date() converts the string into a JavaScript
                    Date object.

                    toLocaleDateString() formats the creation date
                    according to the browser's locale and timezone.

                    This changes only the displayed value, not the
                    timestamp stored in PostgreSQL. */}
                {new Date(ticket.created_at).toLocaleDateString()}
              </td>

              <td className="p-4">

                {/* Allow employees to select an existing ticket.

                    onEdit is supplied by TicketsPage and receives
                    the complete selected ticket object.

                    The parent then updates activeForm, causing
                    React to render TicketForm with the ticket's
                    existing information. */}
                <button
                  type="button"

                  // Prevent opening another ticket while a creation
                  // or editing form is already active.
                  disabled={editingDisabled}

                  // The arrow function executes when clicked and
                  // passes this particular row's ticket to the parent.
                  onClick={() => onEdit(ticket)}
                  className="whitespace-nowrap rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:text-blue-300 dark:hover:bg-slate-800"
                >
                  View / Edit
                </button>

              </td>

            </tr>
          ))}

        </tbody>

      </table>
    </div>
  )
}