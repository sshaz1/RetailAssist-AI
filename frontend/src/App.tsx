/**
 * Root React component.
 * Retrieves and displays tickets from the backend.
 */

/*
- useState — Allows components to remember and update information.
- useEffect — Allows components to synchronize with external systems, 
such as our backend API.
Both are called React Hooks.
*/
import { useEffect, useState } from "react"

// Importing our api function. './' means path begins relative to current file
import { getTickets } from "./api/tickets"

// Ticket type describes the expected structure of a ticket object.
import type { Ticket } from "./types/ticket"

// root component of the current application.
function App() {

  // State stores information that can change while the application runs.
  // When state changes, React re-renders the component.
  //
  // tickets contains the current array of ticket objects.
  // setTickets replaces that array.
  // An empty array is used until the backend responds.
  const [tickets, setTickets] = useState<Ticket[]>([])

  // Track whether the API request is still running. true is the initial value
  // Because true is a Boolean, TypeScript automatically infers that this state is a boolean
  // so we don't need to explicitly assign a type
  const [loading, setLoading] = useState(true)

  // Store an error message, or null when there is no error.
  const [error, setError] = useState<string | null>(null)


  // useEffect performs operations outside React's rendering process,
  // such as retrieving data from an API.
  useEffect(() => {

    // Allows the request to be cancelled when the component is removed.
    const controller = new AbortController()

    async function loadTickets() {
      try {
        const data = await getTickets(controller.signal)

        // Updating state causes React to display the retrieved tickets.
        if (!controller.signal.aborted) {
          setTickets(data)
        }

      } catch (err) {
        // Do not display errors caused by intentionally cancelled requests.
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "An unexpected error occurred.",
          )
        }

      } finally {
        // Stop displaying the loading message once the request finishes.
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    loadTickets()

    // The cleanup function runs when React removes the component
    // or cleans up this effect.
    return () => controller.abort()

  }, []) // An empty dependency array runs the effect on component mount.


  return (
    <main className="min-h-screen bg-slate-100 p-6">

      {/* mx-auto centers the container horizontally.
          max-w-6xl limits its width on larger screens. */}
      <div className="mx-auto max-w-6xl">

        <h1 className="text-3xl font-bold text-slate-900">
          RetailAssist AI
        </h1>

        <h2 className="mt-8 text-xl font-semibold text-slate-900">
          Tickets
        </h2>

        <section className="mt-4 rounded-xl border border-slate-200 bg-white p-6">

          {/* Conditional rendering:
              JSX after && is rendered only when the condition is true. */}
          {loading && (
            <p className="text-slate-500">
              Loading tickets...
            </p>
          )}

          {error && (
            <p className="rounded-lg bg-red-50 p-4 text-red-700">
              {error}
            </p>
          )}

          {/* Show an empty state if the request succeeded
              but the database contains no tickets. */}
          {!loading && !error && tickets.length === 0 && (
            <p className="text-slate-500">
              No tickets found.
            </p>
          )}

          {!loading && !error && tickets.length > 0 && (

            // Allow horizontal scrolling on smaller screens.
            <div className="overflow-x-auto">

              <p className="mb-4 text-sm text-slate-500">
                Showing {tickets.length} tickets
              </p>

              <table className="w-full text-left text-sm">

                <thead className="border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="p-3">ID</th>
                    <th className="p-3">Title</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Priority</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>

                <tbody>

                  {/* map() converts each ticket object into a table row.

                      React requires a unique key to identify each element
                      when records are added, updated or removed.

                      The database-generated ID is ideal for this. */}
                  {tickets.map((ticket) => (
                    <tr
                      key={ticket.id}
                      className="border-b border-slate-100 hover:bg-slate-50"
                    >
                      <td className="p-3">#{ticket.id}</td>

                      <td className="p-3 font-medium text-slate-900">
                        {ticket.title}
                      </td>

                      <td className="p-3">{ticket.category}</td>
                      <td className="p-3">{ticket.priority}</td>
                      <td className="p-3">{ticket.status}</td>
                    </tr>
                  ))}

                </tbody>
              </table>
            </div>
          )}

        </section>
      </div>
    </main>
  )
}

export default App