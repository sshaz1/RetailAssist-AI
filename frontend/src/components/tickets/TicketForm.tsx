/**
 * Reusable form for creating and updating support tickets.
 *
 * - Displays existing ticket information when editing.
 * - Validates employee input.
 * - Submits POST or PATCH requests.
 * - Prevents repeated submissions while processing.
 */

import { useState } from "react"
import type { FormEvent } from "react"

import {
  createTicket,
  updateTicket,
} from "../../api/tickets"

import type {
  Ticket,
  TicketCreate,
  TicketUpdate,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "../../types/ticket"


interface TicketFormProps {

  // Optional ticket object.
  // If provided, the form edits that ticket.
  // Otherwise, the form creates a new ticket.
  ticket?: Ticket

  onSaved: () => void
  onCancel: () => void
}


// Extend TicketCreate with a status field because existing
// tickets can have their status changed during editing.
interface TicketFormValues extends TicketCreate {
  status: TicketStatus
}


const inputStyles =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"


export default function TicketForm({
  ticket,
  onSaved,
  onCancel,
}: TicketFormProps) {

  // Initialize fields using existing ticket values when available.
  //
  // ?. is optional chaining. It safely accesses a property
  // even when ticket is undefined.
  //
  // ?? provides a fallback when the value is null or undefined.
  const [form, setForm] = useState<TicketFormValues>({
    title: ticket?.title ?? "",
    description: ticket?.description ?? "",
    category: ticket?.category ?? "Other",
    priority: ticket?.priority ?? "Medium",
    status: ticket?.status ?? "Open",
  })

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)


  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {

    event.preventDefault()

    if (submitting) {
      return
    }

    setError(null)

    // Build a cleaned payload containing only fields permitted
    // by the backend TicketCreate schema.
    const payload: TicketCreate = {
      title: form.title.trim(),
      description: form.description.trim(),
      category: form.category,
      priority: form.priority,
    }

    if (!payload.title || !payload.description) {
      setError("Title and description are required.")
      return
    }

    setSubmitting(true)

    try {

      if (ticket) {

        // Editing mode:
        // Compare current form values against the original ticket.
        // Include only fields that have actually changed.
        const changes: TicketUpdate = {}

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

        if (form.status !== ticket.status) {
          changes.status = form.status
        }

        // Object.keys() returns an array containing
        // the names of an object's properties.
        //
        // An empty array means nothing was changed.
        if (Object.keys(changes).length === 0) {
          setError("No changes to save.")
          return
        }

        await updateTicket(ticket.id, changes)

      } else {

        // Creation mode:
        // The backend automatically assigns status and source.
        await createTicket(payload)

      }

      // Notify the parent after a successful API request.
      onSaved()

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to save ticket.",
      )

    } finally {

      setSubmitting(false)
    }
  }


  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">

      <h3 className="text-lg font-semibold text-slate-900">

        {/* Change the heading depending on the form mode. */}
        {ticket ? `Edit ticket #${ticket.id}` : "Create ticket"}

      </h3>


      {/* Display read-only metadata for existing tickets. */}
      {ticket && (
        <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600 sm:grid-cols-3">

          <p>
            <span className="font-medium">Source: </span>
            {ticket.source}
          </p>

          <p>
            <span className="font-medium">Created: </span>
            {new Date(ticket.created_at).toLocaleString()}
          </p>

          <p>
            <span className="font-medium">Updated: </span>
            {new Date(ticket.updated_at).toLocaleString()}
          </p>

        </div>
      )}


      <form onSubmit={handleSubmit} className="mt-5">

        <fieldset disabled={submitting} className="space-y-4">

          <label className="block">

            <span className="mb-1 block text-sm font-medium text-slate-700">
              Title
            </span>

            <input
              type="text"
              required
              maxLength={150}
              placeholder="Brief summary of the issue"
              value={form.title}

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

            <span className="mb-1 block text-sm font-medium text-slate-700">
              Description
            </span>

            <textarea
              required
              rows={5}
              maxLength={5000}
              placeholder="Describe the issue in detail..."
              value={form.description}

              onChange={(event) =>
                setForm({
                  ...form,
                  description: event.target.value,
                })
              }

              className={inputStyles}
            />

          </label>


          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

            <label className="block">

              <span className="mb-1 block text-sm font-medium text-slate-700">
                Category
              </span>

              <select
                value={form.category}

                onChange={(event) =>
                  setForm({
                    ...form,
                    category: event.target.value as TicketCategory,
                  })
                }

                className={inputStyles}
              >
                <option value="Software">Software</option>
                <option value="Hardware">Hardware</option>
                <option value="Network">Network</option>
                <option value="Access">Access</option>
                <option value="Other">Other</option>
              </select>

            </label>


            <label className="block">

              <span className="mb-1 block text-sm font-medium text-slate-700">
                Priority
              </span>

              <select
                value={form.priority}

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


            {/* Status can only be selected when editing an existing ticket.
                Newly created tickets automatically receive Open status. */}
            {ticket && (
              <label className="block">

                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Status
                </span>

                <select
                  value={form.status}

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


          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}


          <div className="flex flex-wrap gap-3">

            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {/* Choose button text based on submission and form mode. */}
              {submitting
                ? "Saving..."
                : ticket
                  ? "Save changes"
                  : "Create ticket"}
            </button>

            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>

          </div>

        </fieldset>

      </form>
    </section>
  )
}