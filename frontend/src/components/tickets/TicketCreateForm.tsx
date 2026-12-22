/**
 * Displays a form for creating support tickets.
 *
 * - Manages employee input.
 * - Submits ticket data to the backend.
 * - Prevents repeated submissions while processing.
 * - Handles validation and API errors.
 */

import { useState } from "react"
import type { FormEvent } from "react"

import { createTicket } from "../../api/tickets"

import type {
  TicketCreate,
  TicketCategory,
  TicketPriority,
} from "../../types/ticket"


interface TicketCreateFormProps {
  onCreated: () => void
  onCancel: () => void
}


// Initial values displayed when the form opens.
const INITIAL_FORM: TicketCreate = {
  title: "",
  description: "",
  category: "Other",
  priority: "Medium",
}


// Shared Tailwind classes avoid repeating the same
// styling across every form input.
const inputStyles =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"


export default function TicketCreateForm({
  onCreated,
  onCancel,
}: TicketCreateFormProps) {

  // Store all form fields together in a single state object.
  const [form, setForm] = useState<TicketCreate>(INITIAL_FORM)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)


  // FormEvent describes an event produced by an HTML form.
  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {

    event.preventDefault()

    // Prevent another submission while the request is processing.
    if (submitting) {
      return
    }

    setError(null)

    // Create a cleaned copy of the form data.
    const payload: TicketCreate = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
    }

    // Reject whitespace-only input before contacting the backend.
    if (!payload.title || !payload.description) {
      setError("Title and description are required.")
      return
    }

    setSubmitting(true)

    try {
      // Wait until the backend confirms successful creation.
      await createTicket(payload)

      // Notify the parent component that a ticket was created.
      onCreated()

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to create ticket.",
      )

    } finally {

      setSubmitting(false)
    }
  }


  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">

      <h3 className="text-lg font-semibold text-slate-900">
        Create ticket
      </h3>

      <form onSubmit={handleSubmit} className="mt-5">

        {/* fieldset groups related form controls.
            Disabling it disables every input and button inside it
            while the API request is processing. */}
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

            {/* textarea provides a multi-line text input. */}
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


          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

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

              {/* The ternary operator displays different text
                  depending on whether submission is processing. */}
              {submitting ? "Creating ticket..." : "Create ticket"}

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