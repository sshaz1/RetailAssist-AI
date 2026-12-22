/**
 * Displays ticket records in a responsive table.
 * Uses color-coded badges to distinguish priorities and statuses.
 */

import type {
  Ticket,
  TicketPriority,
  TicketStatus,
} from "../../types/ticket"


interface TicketTableProps {
  tickets: Ticket[]
}


// Record<KeyType, ValueType> describes an object where
// each permitted key maps to a value.
//
// TypeScript ensures every ticket priority has a corresponding
// set of Tailwind CSS classes.
const priorityStyles: Record<TicketPriority, string> = {
  Low: "bg-slate-100 text-slate-700",
  Medium: "bg-amber-100 text-amber-800",
  High: "bg-red-100 text-red-700",
}


const statusStyles: Record<TicketStatus, string> = {
  Open: "bg-blue-100 text-blue-700",
  "In Progress": "bg-amber-100 text-amber-800",
  Resolved: "bg-emerald-100 text-emerald-700",
  Closed: "bg-slate-100 text-slate-600",
}


export default function TicketTable({
  tickets,
}: TicketTableProps) {

  // An early return avoids rendering an empty table.
  if (tickets.length === 0) {
    return (
      <div className="p-10 text-center text-sm text-slate-500">
        No matching tickets found.
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">

      <table className="w-full text-left text-sm">

        <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th className="p-4">ID</th>
            <th className="p-4">Title</th>
            <th className="p-4">Category</th>
            <th className="p-4">Priority</th>
            <th className="p-4">Status</th>
            <th className="p-4">Source</th>
            <th className="p-4">Created</th>
          </tr>
        </thead>

        <tbody>
          {tickets.map((ticket) => (
            <tr
              key={ticket.id}
              className="border-b border-slate-100 hover:bg-slate-50"
            >

              <td className="whitespace-nowrap p-4 text-slate-500">
                #{ticket.id}
              </td>

              <td className="p-4 font-medium text-slate-900">
                {ticket.title}
              </td>

              <td className="p-4">
                {ticket.category}
              </td>

              <td className="p-4">

                {/* Template literals combine shared CSS classes
                    with the classes selected from priorityStyles.

                    For example, a High priority ticket receives
                    a light red background and dark red text. */}
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${priorityStyles[ticket.priority]}`}
                >
                  {ticket.priority}
                </span>

              </td>

              <td className="p-4">
                <span
                  className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${statusStyles[ticket.status]}`}
                >
                  {ticket.status}
                </span>
              </td>

              <td className="p-4">
                {ticket.source}
              </td>

              <td className="whitespace-nowrap p-4 text-slate-500">

                {/* Convert the ISO timestamp received from FastAPI
                    into a readable date using the browser's locale. */}
                {new Date(ticket.created_at).toLocaleDateString()}

              </td>

            </tr>
          ))}
        </tbody>

      </table>
    </div>
  )
}