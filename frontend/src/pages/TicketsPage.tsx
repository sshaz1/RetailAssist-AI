/**
 * Manages the Tickets screen.
 *
 * - Retrieves tickets from the backend.
 * - Manages search, filters and pagination.
 * - Coordinates ticket creation and editing.
 * - Handles loading and API errors.
 */

import { useEffect, useState } from "react"

import { getTickets } from "../api/tickets"
import TicketFilters from "../components/tickets/TicketFilters"
import TicketTable from "../components/tickets/TicketTable"
import TicketForm from "../components/tickets/TicketForm"

import type {
  Ticket,
  TicketFilters as TicketFilterValues,
} from "../types/ticket"


const PAGE_SIZE = 10


const EMPTY_FILTERS: TicketFilterValues = {
  search: "",
  category: "",
  priority: "",
  status: "",
  source: "",
}


interface TicketQuery {
  filters: TicketFilterValues
  page: number
}


// Union type representing the three possible form states.
//
// null: no form is displayed.
// "create": display an empty creation form.
// Ticket: display the selected ticket's editing form.
type ActiveForm = "create" | Ticket | null


export default function TicketsPage() {

  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [activeForm, setActiveForm] =
    useState<ActiveForm>(null)


  const [draftFilters, setDraftFilters] =
    useState<TicketFilterValues>(EMPTY_FILTERS)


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

  }, [query])


  function changeQuery(
    filters: TicketFilterValues,
    page: number,
  ) {

    setLoading(true)
    setError(null)
    setQuery({ filters, page })
  }


  function applyFilters() {
    changeQuery(draftFilters, 0)
  }


  function resetFilters() {
    setDraftFilters(EMPTY_FILTERS)
    changeQuery(EMPTY_FILTERS, 0)
  }


  function handleTicketSaved() {

    // Remember the form mode before closing the form.
    const wasCreating = activeForm === "create"

    setActiveForm(null)

    if (wasCreating) {

      // Clear filters so the newly created ticket is visible.
      resetFilters()

    } else {

      // Preserve applied filters after editing.
      // Return to the first page and retrieve updated records.
      changeQuery(query.filters, 0)

    }
  }


  const hasNextPage = tickets.length > PAGE_SIZE
  const visibleTickets = tickets.slice(0, PAGE_SIZE)


  return (
    <section className="mt-8 space-y-5">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h2 className="text-2xl font-semibold text-slate-900">
            Tickets
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View and manage employee support requests.
          </p>
        </div>

        {activeForm === null && (
          <button
            type="button"
            onClick={() => setActiveForm("create")}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + New ticket
          </button>
        )}

      </div>


      {/* Display the reusable form whenever activeForm is not null.
          For creation, no ticket object is provided.
          For editing, pass the selected ticket object. */}
      {activeForm !== null && (
        <TicketForm

          // Changing the key causes React to recreate the form
          // with fresh state instead of reusing previous input.
          key={
            activeForm === "create"
              ? "create"
              : activeForm.id
          }

          ticket={
            activeForm === "create"
              ? undefined
              : activeForm
          }

          onSaved={handleTicketSaved}
          onCancel={() => setActiveForm(null)}
        />
      )}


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

            {/* setActiveForm receives the ticket selected in the table.
                Editing actions are disabled while a form is open. */}
            <TicketTable
              tickets={visibleTickets}
              onEdit={setActiveForm}
              editingDisabled={activeForm !== null}
            />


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