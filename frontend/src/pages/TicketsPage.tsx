/**
 * Manages the Tickets screen in RetailAssist AI.
 *
 * Responsibilities:
 * - Retrieve and display support tickets from the backend.
 * - Manage search, filtering and pagination.
 * - Coordinate ticket creation and editing.
 * - Refresh ticket records after successful submissions.
 * - Handle loading states and API errors.
 *
 * App.tsx renders this page when the employee selects Tickets.
 * TicketsPage acts as the parent component, coordinating its
 * child components and managing their shared state.
 *
 * Component relationships:
 *
 * TicketsPage
 *     ├── TicketFilters → Search and filtering controls
 *     ├── TicketTable   → Display tickets and editing actions
 *     └── TicketForm    → Create and update tickets
 *
 * Application data flow:
 *
 * Employee interaction
 *     → Child component
 *     → Parent state update or API request
 *     → api/tickets.ts
 *     → FastAPI
 *     → SQLAlchemy / Psycopg
 *     → PostgreSQL
 *     → API response
 *     → React state update
 *     → Updated user interface
 *
 * TicketsPage manages ticket retrieval and shared page state.
 * TicketForm independently handles ticket creation and editing,
 * then notifies this parent to retrieve updated records.
 */


// useState stores information that changes while the page is running.
// useEffect synchronizes the component with external systems,
// such as retrieving tickets from the backend.
import { useEffect, useState } from "react"

// Import the API function responsible for retrieving tickets
// using search, filtering and pagination parameters.
import { getTickets } from "../api/tickets"

// Import the child components responsible for individual
// ticket management features.
import TicketFilters from "../components/tickets/TicketFilters"
import TicketTable from "../components/tickets/TicketTable"
import TicketForm from "../components/tickets/TicketForm"

// Import shared TypeScript types describing ticket records and filters.
//
// Rename the TicketFilters type to TicketFilterValues to avoid
// a naming conflict with the TicketFilters React component.
import type {
  Ticket,
  TicketFilters as TicketFilterValues,
} from "../types/ticket"


// Maximum number of tickets displayed on each page.
const PAGE_SIZE = 10


// Default filter values.
// An empty string represents no active filter.
//
// These values are used when the page first loads,
// when filters are reset and after ticket creation.
const EMPTY_FILTERS: TicketFilterValues = {
  search: "",
  category: "",
  priority: "",
  status: "",
  source: "",
}


// Group the applied filters and current page into one object.
//
// Updating this object allows us to change both values together,
// preventing new filters from being applied to an old page number.
interface TicketQuery {
  filters: TicketFilterValues
  page: number
}


// Union type representing the three possible form states.
//
// null: No form is displayed.
// "create": Display an empty creation form.
// Ticket: Display the selected ticket's editing form.
//
// Using one state variable ensures that only one form mode
// can be active at a time.
type ActiveForm = "create" | Ticket | null


// Export the component so App.tsx can import and render it.
export default function TicketsPage() {

  // Store the ticket records returned by FastAPI.
  // Ticket[] represents an array of ticket objects.
  const [tickets, setTickets] = useState<Ticket[]>([])

  // Track whether a ticket retrieval request is processing.
  const [loading, setLoading] = useState(true)

  // Store a retrieval error message, or null when no error exists.
  const [error, setError] = useState<string | null>(null)

  // Track whether the creation form, editing form or no form is active.
  const [activeForm, setActiveForm] =
    useState<ActiveForm>(null)


  // Draft filters represent what the employee is currently
  // entering or selecting in the filter form.
  //
  // Updating these values changes the displayed controls
  // without immediately sending an API request.
  const [draftFilters, setDraftFilters] =
    useState<TicketFilterValues>(EMPTY_FILTERS)


  // Store the applied filters and current pagination index.
  //
  // Unlike draftFilters, changes to query trigger ticket retrieval.
  // Separating them prevents an API request for every keystroke
  // or dropdown selection before the employee clicks Apply.
  const [query, setQuery] = useState<TicketQuery>({
    filters: EMPTY_FILTERS,
    page: 0,
  })


  // Retrieve tickets when the component first mounts
  // or whenever the applied query changes.
  useEffect(() => {

    // Create a controller that allows obsolete API requests
    // to be cancelled when changing filters, pages or screens.
    const controller = new AbortController()

    async function loadTickets() {

      try {

        // Retrieve tickets through api/tickets.ts.
        //
        // The spread operator (...) copies the applied filter
        // properties into a new request object.
        //
        // Request one extra ticket to determine whether another
        // page exists, while displaying only PAGE_SIZE records.
        //
        // offset determines how many matching records to skip.
        // For example, internal page 1 skips the first 10 tickets.
        const data = await getTickets(
          {
            ...query.filters,
            limit: PAGE_SIZE + 1,
            offset: query.page * PAGE_SIZE,
          },
          controller.signal,
        )

        // Store the retrieved tickets only if this request
        // has not been cancelled.
        //
        // Updating state causes React to re-render the table
        // using the newly retrieved records.
        if (!controller.signal.aborted) {
          setTickets(data)
        }

      } catch (err) {

        // Ignore errors caused by intentionally cancelled requests.
        //
        // instanceof checks whether err is an Error object.
        // Otherwise, display a fallback error message.
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve tickets.",
          )
        }

      } finally {

        // Stop displaying the loading state when the current
        // request finishes, regardless of success or failure.
        //
        // The cancellation check prevents an obsolete request
        // from changing the loading state of a newer request.
        if (!controller.signal.aborted) {
          setLoading(false)
        }

      }
    }

    // Execute the asynchronous ticket retrieval function.
    loadTickets()

    // Return a cleanup function that React executes when the effect
    // is replaced or TicketsPage unmounts.
    //
    // Cancelling obsolete requests prevents older responses from
    // overwriting newer ticket results.
    return () => controller.abort()

  }, [query]) // Re-run the effect whenever the query object changes.


  /**
   * Request a different set of tickets using the supplied filters
   * and page number.
   *
   * Used by filter submission, pagination and successful
   * ticket creation or editing.
   */
  function changeQuery(
    filters: TicketFilterValues,
    page: number,
  ) {

    // Activate loading and clear previous retrieval errors.
    setLoading(true)
    setError(null)

    // Create a new query object, triggering the useEffect above.
    // { filters, page } is shorthand for:
    // { filters: filters, page: page }.
    setQuery({ filters, page })
  }


  /**
   * Apply the employee's current draft filters.
   * Called by TicketFilters when its form is submitted.
   */
  function applyFilters() {

    // Return to the first page because the new filters may
    // produce a different number of matching tickets.
    changeQuery(draftFilters, 0)
  }


  /**
   * Clear both the displayed and applied filters.
   * Retrieve the unfiltered first page of tickets.
   */
  function resetFilters() {

    // Reset the values displayed by TicketFilters.
    setDraftFilters(EMPTY_FILTERS)

    // Clear the applied filters and trigger a new API request.
    changeQuery(EMPTY_FILTERS, 0)
  }


  /**
   * Respond to a successful ticket creation or update.
   *
   * TicketForm handles the POST or PATCH request independently,
   * then calls this function to notify its parent.
   */
  function handleTicketSaved() {

    // Remember whether the form was in creation mode
    // before resetting activeForm.
    const wasCreating = activeForm === "create"

    // Close the form by removing it from the component tree.
    setActiveForm(null)

    if (wasCreating) {

      // Clear filters so the newly created ticket is eligible
      // to appear in the refreshed list.
      //
      // Its actual position depends on backend sorting.
      resetFilters()

    } else {

      // Preserve applied filters after editing.
      // Return to the first page and retrieve updated records.
      //
      // An edited ticket may no longer appear if its new values
      // do not match the currently applied filters.
      changeQuery(query.filters, 0)

    }
  }


  // If an eleventh ticket was returned, another page exists.
  const hasNextPage = tickets.length > PAGE_SIZE

  // Copy only the first 10 tickets into the displayed array.
  // slice() does not modify the original tickets array.
  const visibleTickets = tickets.slice(0, PAGE_SIZE)


  return (
    <section className="mt-8 space-y-5">

      {/* Page heading and ticket creation action.
          flex-wrap allows the content to wrap on smaller screens. */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Tickets
          </h2>

          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
            View and manage employee support requests.
          </p>
        </div>

        {/* Display the New ticket button only when no form is open.
            This prevents opening multiple ticket forms simultaneously. */}
        {activeForm === null && (
          <button
            type="button"

            // Switch activeForm to creation mode.
            // React then renders TicketForm below.
            onClick={() => setActiveForm("create")}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            + New ticket
          </button>
        )}

      </div>


      {/* Display the reusable TicketForm whenever activeForm
          is not null.

          For creation, no existing ticket object is supplied.
          For editing, pass the ticket selected in TicketTable.

          TicketForm manages its own input values, validation,
          submission state and POST/PATCH requests. */}
      {activeForm !== null && (
        <TicketForm

          // React uses key to identify a component instance.
          //
          // Changing the key recreates the form with fresh state,
          // preventing previous input from carrying over when
          // switching between different tickets or form modes.
          key={
            activeForm === "create"
              ? "create"
              : activeForm.id
          }

          // The ternary operator determines which ticket prop
          // should be supplied.
          //
          // undefined: TicketForm initializes empty creation fields.
          // Ticket object: TicketForm initializes editing fields
          // using the existing ticket's information.
          ticket={
            activeForm === "create"
              ? undefined
              : activeForm
          }

          // The form calls onSaved after a successful API request,
          // allowing this parent to close it and refresh the list.
          onSaved={handleTicketSaved}

          // Close the form without submitting unsaved changes.
          onCancel={() => setActiveForm(null)}
        />
      )}


      {/* Pass the current draft filters and callback functions
          to the TicketFilters child component.

          Props allow the child to display parent-owned state
          and request updates without modifying it directly.

          onChange updates only the draft filters.
          onApply applies those filters and retrieves tickets.
          onReset clears both draft and applied filters. */}
      <TicketFilters
        filters={draftFilters}
        onChange={setDraftFilters}
        onApply={applyFilters}
        onReset={resetFilters}
      />


      {/* Ticket listing section containing the loading message,
          retrieval errors, ticket table and pagination controls. */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">

        {/* Display a loading message while retrieving tickets. */}
        {loading && (
          <p className="p-6 text-sm text-slate-700 dark:text-slate-300">
            Loading tickets...
          </p>
        )}


        {/* Display retrieval errors after the request finishes.
            role="alert" helps assistive technologies announce errors. */}
        {!loading && error && (
          <div role="alert" className="p-6 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}


        {/* Render the ticket table and pagination only when
            retrieval has finished successfully.

            The React fragment (<></>) groups multiple JSX elements
            without creating an additional HTML container. */}
        {!loading && !error && (
          <>

            {/* Pass the first 10 retrieved tickets to TicketTable.

                When the employee clicks View / Edit on a row,
                TicketTable calls onEdit with the selected ticket.

                Since onEdit references setActiveForm, the parent
                enters editing mode and renders TicketForm above.

                Editing actions remain disabled while either
                the creation or editing form is open. */}
            <TicketTable
              tickets={visibleTickets}
              onEdit={setActiveForm}
              editingDisabled={activeForm !== null}
            />


            {/* Pagination controls retrieve different portions
                of the matching ticket records from the backend. */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4 dark:border-slate-700">

              <p className="text-sm text-slate-700 dark:text-slate-300">

                {/* Internal page indexes start at zero.
                    Add one to display human-readable page numbers. */}
                Page {query.page + 1}
              </p>

              <div className="flex gap-2">

                <button

                  // Prevent navigating before the first page.
                  disabled={query.page === 0}

                  // Retrieve the previous page while preserving
                  // the currently applied filters.
                  //
                  // Use query.filters rather than draftFilters
                  // so unsubmitted filter changes are not applied.
                  onClick={() =>
                    changeQuery(query.filters, query.page - 1)
                  }

                  // Tailwind's disabled: prefix styles the button
                  // only when it is disabled.
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:hover:bg-slate-800"
                >
                  Previous
                </button>

                <button

                  // Disable Next when no additional ticket was returned.
                  disabled={!hasNextPage}

                  // Increase the page index while preserving
                  // the applied filters.
                  //
                  // Updating query triggers the retrieval effect,
                  // which calculates the new offset and requests
                  // the next group of tickets.
                  onClick={() =>
                    changeQuery(query.filters, query.page + 1)
                  }

                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:hover:bg-slate-800"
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