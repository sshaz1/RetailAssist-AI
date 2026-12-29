/**
 * Reusable form for creating and updating support tickets.
 *
 * Responsibilities:
 * - Initialize empty fields for new tickets.
 * - Populate existing ticket information when editing.
 * - Manage temporary form values, validation and submission state.
 * - Submit POST requests to create tickets.
 * - Submit PATCH requests containing only modified fields.
 * - Notify TicketsPage after successful submissions.
 * - Handle API errors and prevent repeated submissions.
 *
 * TicketsPage.tsx renders this component when an employee clicks
 * New ticket or selects View / Edit from TicketTable.
 *
 * The parent determines the form mode by supplying an optional
 * ticket object. TicketForm manages its own input state and
 * communicates with FastAPI through api/tickets.ts.
 *
 * Application flow:
 *
 * TicketsPage
 *     → TicketForm
 *     → Employee enters or modifies ticket details
 *     → Input validation
 *     → api/tickets.ts (createTicket or updateTicket)
 *     → FastAPI validates the request using Pydantic
 *     → SQLAlchemy / Psycopg
 *     → PostgreSQL
 *     → API response
 *     → onSaved callback
 *     → TicketsPage refreshes ticket records
 *     → TicketTable displays updated information
 *
 * Using one reusable form avoids duplicating input controls,
 * validation logic and submission handling across two components.
 */


// Import useState to manage form values, submission state and errors.
import { useState } from "react"

// Import the TypeScript type describing a React form submission event.
import type { SubmitEvent } from "react"

// Import API functions for creating and updating tickets.
// These functions handle POST and PATCH requests to FastAPI.
import {
  createTicket,
  updateTicket,
} from "../../api/tickets"

// Import shared TypeScript types corresponding to the backend's
// ticket schemas and permitted enum values.
import type {
  Ticket,
  TicketCreate,
  TicketUpdate,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "../../types/ticket"


/**
 * Define the props received from TicketsPage.
 *
 * The parent determines whether the form creates a new ticket
 * or edits an existing one.
 */
interface TicketFormProps {

  // The ? makes this property optional.
  //
  // If a Ticket object is provided, the form edits that ticket.
  // If omitted or undefined, the form creates a new ticket.
  ticket?: Ticket

  // Callback notifying TicketsPage that a ticket was saved.
  onSaved: () => void

  // Callback requesting that TicketsPage closes the form.
  onCancel: () => void
}


// Extend the TicketCreate interface with a status field.
//
// The form needs status when editing existing tickets,
// even though newly created tickets receive their status
// automatically from the backend.
interface TicketFormValues extends TicketCreate {
  status: TicketStatus
}


// Shared Tailwind CSS classes used by all form controls.
// This provides consistent styling without repeating the classes.
const inputStyles =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:focus:border-blue-400 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"


// Export the component so TicketsPage can render it.
// Object destructuring extracts the individual props.
export default function TicketForm({
  ticket,
  onSaved,
  onCancel,
}: TicketFormProps) {

  // Store a local working copy of the ticket's editable fields.
  //
  // Optional chaining (?.) safely accesses ticket properties
  // when the ticket object may be undefined.
  //
  // Nullish coalescing (??) supplies a fallback value when
  // the existing value is null or undefined.
  //
  // Creation mode uses the default values.
  // Editing mode initializes fields from the selected ticket.
  //
  // Changes to form state do not modify the original ticket
  // object or its database record until submission.
  const [form, setForm] = useState<TicketFormValues>({
    title: ticket?.title ?? "",
    description: ticket?.description ?? "",
    category: ticket?.category ?? "Other",
    priority: ticket?.priority ?? "Medium",
    status: ticket?.status ?? "Open",
  })

  // Track whether a creation or update request is processing.
  const [submitting, setSubmitting] = useState(false)

  // Store a validation or API error message.
  // null indicates that no error currently exists.
  const [error, setError] = useState<string | null>(null)


  /**
   * Validate the form and submit the appropriate API request.
   *
   * Creates a new ticket if no existing ticket is supplied.
   * Otherwise, sends only the modified fields to update it.
   */
  async function handleSubmit(
    event: SubmitEvent<HTMLFormElement>,
  ) {

    // Prevent the browser's default form submission behaviour,
    // which could reload or navigate away from the application.
    event.preventDefault()

    // Prevent additional submissions while a request is processing.
    if (submitting) {
      return
    }

    // Clear any error from a previous submission attempt.
    setError(null)

    // Construct a cleaned payload containing only the fields
    // permitted by the backend TicketCreate schema.
    //
    // trim() removes surrounding whitespace from text fields.
    //
    // Status, source, ID and timestamps are intentionally excluded
    // because the backend controls those values during creation.
    const payload: TicketCreate = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      priority: form.priority,
    }

    // Reject empty or whitespace-only titles and descriptions.
    // || means that either condition can trigger the error.
    //
    // Backend Pydantic validation is still required because
    // frontend validation can be bypassed.
    if (!payload.title || !payload.description) {
      setError("Title and description are required.")
      return
    }

    // Activate the submission state, which disables form controls
    // and displays processing feedback.
    setSubmitting(true)

    try {

      // The presence of an existing ticket determines
      // whether this is an editing or creation operation.
      if (ticket) {

        // Editing mode:
        //
        // Start with an empty TicketUpdate object.
        // Its properties are optional because PATCH requests
        // only need to contain fields being modified.
        //
        // Compare current form values against the original
        // ticket and include only fields that have changed.
        const changes: TicketUpdate = {}

        // !== performs a strict inequality comparison.
        if (payload.title !== ticket.title) {
          changes.title = payload.title
        }

        if (payload.description !== ticket.description) {
          changes.description = payload.description
        }

        if (payload.category !== ticket.category) {
          changes.category = payload.category
        }

        if (payload.priority !== ticket.priority) {
          changes.priority = payload.priority
        }

        // Status is taken directly from the form because
        // the TicketCreate payload does not contain this field.
        if (form.status !== ticket.status) {
          changes.status = form.status
        }

        // Object.keys() returns an array of the object's property names.
        //
        // If its length is zero, no ticket fields have changed.
        // Avoid sending an empty PATCH request, which would also
        // be rejected by the backend's TicketUpdate validator.
        if (Object.keys(changes).length === 0) {
          setError("No changes to save.")
          return
        }

        // Send a PATCH request through api/tickets.ts.
        //
        // ticket.id identifies the existing database record.
        // changes contains only the fields that need updating.
        //
        // await waits for the backend response without blocking
        // the browser's interface.
        await updateTicket(ticket.id, changes)

      } else {

        // Creation mode:
        //
        // Send a POST request containing the cleaned ticket payload.
        // The backend assigns the ID, Open status, Manual source
        // and creation/update timestamps.
        await createTicket(payload)

      }

      // Notify TicketsPage after the API request succeeds.
      //
      // The parent closes this form and retrieves fresh ticket
      // records, allowing TicketTable to display current data.
      onSaved()

    } catch (err) {

      // Handle errors from the API or failed network requests.
      //
      // instanceof checks whether the caught value is an Error.
      // Use its message when available, otherwise use a fallback.
      //
      // The form remains open so the employee can correct
      // or retry the submission.
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save ticket.",
      )

    } finally {

      // Re-enable the form controls regardless of whether
      // submission succeeded or failed.
      //
      // finally also executes if the editing branch returns early
      // because no changes were detected.
      setSubmitting(false)
    }
  }


  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">

      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">

        {/* Use a ternary operator to select the form heading.

            Editing mode includes the existing ticket's ID.
            Creation mode displays a general heading. */}
        {ticket ? `Edit ticket #${ticket.id}` : "Create ticket"}

      </h3>


      {/* Display read-only metadata only when editing a ticket.

          These values come from the original ticket object
          supplied by TicketsPage.

          They are displayed as ordinary text rather than inputs,
          preventing modification through this form. */}
      {ticket && (
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600 sm:grid-cols-3 dark:bg-slate-800 dark:text-slate-300">

          <p>
            <span className="font-medium">Source: </span>
            {ticket.source}
          </p>

          <p>
            <span className="font-medium">Created: </span>

            {/* Convert the backend's ISO timestamp into a readable
                date and time based on the browser's locale. */}
            {new Date(ticket.created_at).toLocaleString()}
          </p>

          <p>
            <span className="font-medium">Updated: </span>
            {new Date(ticket.updated_at).toLocaleString()}
          </p>

        </div>
      )}


      {/* Execute handleSubmit when the employee submits the form. */}
      <form onSubmit={handleSubmit} className="mt-5">

        {/* A fieldset groups related form controls.

            Disabling the fieldset disables its contained inputs,
            dropdowns and buttons during an API request.

            This prevents ordinary repeated submissions and
            changes to the form while it is being saved. */}
        <fieldset disabled={submitting} className="space-y-4">

          <label className="block">

            <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Title
            </span>

            <input
              type="text"

              // Browser-level validation requires a title
              // and restricts its length to 150 characters.
              required
              maxLength={150}
              placeholder="Brief summary of the issue"

              // Controlled input: form state determines
              // the value displayed in the input.
              value={form.title}

              // Create a new form object whenever the title changes.
              //
              // The spread operator (...) copies existing fields.
              // Only the title property is replaced.
              onChange={(event) =>
                setForm({
                  ...form,
                  title: event.target.value,
                })
              }

              className={inputStyles}
            />

          </label>


          <label className="block">

            <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Description
            </span>

            {/* A textarea supports longer, multiline text input. */}
            <textarea
              required

              // Display approximately five rows of text by default.
              rows={5}

              // Match the backend's description length constraint.
              maxLength={5000}
              placeholder="Describe the issue in detail..."
              value={form.description}

              // Replace the description while preserving
              // all other form values.
              onChange={(event) =>
                setForm({
                  ...form,
                  description: event.target.value,
                })
              }

              className={inputStyles}
            />

          </label>


          {/* Responsive grid for the ticket dropdown controls.
              One column by default and three columns on
              small screens and above. */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

            <label className="block">

              <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Category
              </span>

              <select
                value={form.category}

                // The browser supplies dropdown values as strings.
                //
                // as TicketCategory is a TypeScript type assertion
                // that treats the selected string as a permitted
                // category value.
                //
                // The backend still performs actual validation.
                onChange={(event) =>
                  setForm({
                    ...form,
                    category: event.target.value as TicketCategory,
                  })
                }

                className={inputStyles}
              >

                {/* Options correspond to the permitted values
                    defined by the backend TicketCategory enum. */}
                <option value="Software">Software</option>
                <option value="Hardware">Hardware</option>
                <option value="Network">Network</option>
                <option value="Access">Access</option>
                <option value="Other">Other</option>
              </select>

            </label>


            <label className="block">

              <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Priority
              </span>

              <select
                value={form.priority}

                // Update only the selected priority.
                // Preserve the other fields in the form object.
                onChange={(event) =>
                  setForm({
                    ...form,
                    priority: event.target.value as TicketPriority,
                  })
                }

                className={inputStyles}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>

            </label>


            {/* Conditionally render the status dropdown only
                when editing an existing ticket.

                Although form state contains a default status,
                creation requests do not include this field.
                Newly created tickets receive Open status
                automatically from the backend. */}
            {ticket && (
              <label className="block">

                <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Status
                </span>

                <select
                  value={form.status}

                  // Update the ticket's temporary workflow status.
                  // The actual database status changes only after
                  // a successful PATCH request.
                  onChange={(event) =>
                    setForm({
                      ...form,
                      status: event.target.value as TicketStatus,
                    })
                  }

                  className={inputStyles}
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>

              </label>
            )}

          </div>


          {/* Display validation or submission errors only
              when an error message exists.

              role="alert" helps assistive technologies announce
              the error to the employee. */}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
            >
              {error}
            </p>
          )}


          <div className="flex flex-wrap gap-3">

            {/* A submit button triggers the form's onSubmit handler. */}
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >

              {/* A nested ternary operator selects the button text.

                  Submitting: Saving...
                  Editing: Save changes
                  Creating: Create ticket */}
              {submitting
                ? "Saving..."
                : ticket
                  ? "Save changes"
                  : "Create ticket"}
            </button>

            <button

              // type="button" prevents this button from submitting the form.
              type="button"

              // Notify TicketsPage to close the form by resetting
              // activeForm to null.
              //
              // This unmounts TicketForm and discards its unsaved
              // local state without modifying the database.
              onClick={onCancel}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>

          </div>

        </fieldset>

      </form>
    </section>
  )
}