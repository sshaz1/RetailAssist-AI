/**
 * Manages the Tickets screen.
 *
 * - Retrieves tickets from the backend.
 * - Manages search, filters and pagination.
 * - Coordinates the filter and table components.
 * - Handles loading and API errors.
 */

import { useEffect, useState } from "react"

import { getTickets } from "../api/tickets"
import TicketFilters from "../components/tickets/TicketFilters"
import TicketTable from "../components/tickets/TicketTable"
import TicketCreateForm from "../components/tickets/TicketCreateForm"

import type {
  Ticket,
  TicketFilters as TicketFilterValues,
} from "../types/ticket"


// Number of tickets displayed on each page.
const PAGE_SIZE = 10


const EMPTY_FILTERS: TicketFilterValues = {
  search: "",
  category: "",
  priority: "",
  status: "",
  source: "",
}


// Groups the applied filters and current page together.
interface TicketQuery {
  filters: TicketFilterValues
  page: number
}


export default function TicketsPage() {

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Determines whether the ticket creation form is displayed.
  const [showCreateForm, setShowCreateForm] = useState(false)


  // Draft filters represent what the employee is currently
  // entering or selecting in the form.
  const [draftFilters, setDraftFilters] =
    useState<TicketFilterValues>(EMPTY_FILTERS)


  // Applied filters determine which tickets we actually request.
  // Keeping them separate prevents an API request every time
  // the employee types a character or changes a dropdown.
  const [query, setQuery] = useState<TicketQuery>({
    filters: EMPTY_FILTERS,
    page: 0,
  })


  useEffect(() => {

    const controller = new AbortController()

    async function loadTickets() {

      try {
        const data = await getTickets(
          {
            ...query.filters,

            // Request one extra record to determine whether
            // another page of tickets exists.
            limit: PAGE_SIZE + 1,

            offset: query.page * PAGE_SIZE,
          },
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setTickets(data)
        }

      } catch (err) {

        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve tickets.",
          )
        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false)
        }

      }
    }

    loadTickets()

    return () => controller.abort()

    // Unlike our previous empty dependency array, this effect
    // runs whenever the applied filters or page changes.
  }, [query])


  // Request another set of tickets by updating the query state.
  function changeQuery(filters: TicketFilterValues, page: number) {

    setLoading(true)
    setError(null)

    // Updating query triggers the useEffect above.
    setQuery({ filters, page })
  }


  function applyFilters() {

    // Start from the first page whenever new filters are applied.
    changeQuery(draftFilters, 0)
  }


  function resetFilters() {

    // Clear both the displayed filters and the applied filters.
    setDraftFilters(EMPTY_FILTERS)
    changeQuery(EMPTY_FILTERS, 0)
  }

  function handleTicketCreated() {

  // Hide the form after successful creation.
  setShowCreateForm(false)

  // Clear active filters and return to the first page.
  // This also triggers a fresh API request, ensuring
  // the newly created ticket appears in the list.
  resetFilters()
}


  // If the backend returned an eleventh record,
  // we know another page exists.
  const hasNextPage = tickets.length > PAGE_SIZE

  // slice() creates an array containing only the first 10 tickets.
  // The additional record is not displayed.
  const visibleTickets = tickets.slice(0, PAGE_SIZE)


  return (
    <section className="mt-8 space-y-5">

      {/* Display the page heading and New ticket button
          side by side, wrapping on smaller screens. */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h2 className="text-2xl font-semibold text-slate-900">
            Tickets
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View and manage employee support requests.
          </p>
        </div>

        {/* Only display the button when the creation form is closed. */}
        {!showCreateForm && (
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + New ticket
          </button>
        )}

      </div>


      {/* Mount the form when showCreateForm is true.
          Closing the form removes the component and its local state. */}
      {showCreateForm && (
        <TicketCreateForm
          onCreated={handleTicketCreated}
          onCancel={() => setShowCreateForm(false)}
        />
      )}


      {/* Pass state and functions to the child component as props.

          When the child calls onChange, React updates the
          draftFilters state in this parent component. */}
      <TicketFilters
        filters={draftFilters}
        onChange={setDraftFilters}
        onApply={applyFilters}
        onReset={resetFilters}
      />


      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        {loading && (
          <p className="p-6 text-sm text-slate-500">
            Loading tickets...
          </p>
        )}

        {!loading && error && (
          <div role="alert" className="p-6 text-sm text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            {/* A React fragment (<></>) groups multiple elements
                without introducing an additional HTML container. */}
            <TicketTable tickets={visibleTickets} />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4">

              <p className="text-sm text-slate-500">
                Page {query.page + 1}
              </p>

              <div className="flex gap-2">

                <button
                  disabled={query.page === 0}

                  onClick={() =>
                    changeQuery(query.filters, query.page - 1)
                  }

                  // disabled: applies styles only when
                  // the button is disabled.
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  disabled={!hasNextPage}

                  onClick={() =>
                    changeQuery(query.filters, query.page + 1)
                  }

                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>

              </div>
            </div>
          </>
        )}

      </div>
    </section>
  )
}