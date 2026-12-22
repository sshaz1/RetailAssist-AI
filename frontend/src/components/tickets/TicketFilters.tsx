/**
 * Displays search and filter controls for the Tickets page.
 * Passes employee selections back to the parent component.
 */

import type {
  TicketFilters as TicketFilterValues,
} from "../../types/ticket"


// Props are values passed from a parent component
// to a child component.
//
// Unlike state, props should not be modified directly.
// The child calls functions provided by the parent
// to request changes.
interface TicketFiltersProps {
  filters: TicketFilterValues

  // A function that accepts updated filters and returns nothing.
  onChange: (filters: TicketFilterValues) => void

  onApply: () => void
  onReset: () => void
}


// A reusable dropdown component.
//
// T is a generic type parameter. It allows this component
// to work with different groups of string values,
// such as categories, priorities and statuses.
interface FilterSelectProps<T extends string> {
  label: string
  value: T | ""
  options: readonly T[]
  onChange: (value: T | "") => void
}


function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: FilterSelectProps<T>) {

  return (
    // A label containing an input automatically associates
    // the displayed label with that input.
    <label className="block">

      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </span>

      <select
        value={value}

        // onChange runs whenever the user selects an option.
        // The selected value is available through event.target.value.
        onChange={(event) =>
          onChange(event.target.value as T | "")
        }

        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
      >
        <option value="">All</option>

        {/* Generate an option for each permitted value. */}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}

      </select>
    </label>
  )
}


export default function TicketFilters({
  filters,
  onChange,
  onApply,
  onReset,
}: TicketFiltersProps) {

  return (
    <form
      onSubmit={(event) => {
        // HTML forms normally reload the page when submitted.
        // Prevent that behavior because React handles submission.
        event.preventDefault()

        onApply()
      }}

      className="rounded-xl border border-slate-200 bg-white p-5"
    >

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">
          Search tickets
        </span>

        <input
          type="search"
          placeholder="Search by title or description..."
          maxLength={150}

          // This is a controlled input.
          // React state determines the displayed input value.
          value={filters.search}

          // The spread operator (...) copies existing properties.
          // Only the search property is replaced.
          onChange={(event) =>
            onChange({
              ...filters,
              search: event.target.value,
            })
          }

          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
      </label>


      {/* Tailwind responsive grid:
          grid-cols-1: one column by default
          sm:grid-cols-2: two columns on small screens and above
          lg:grid-cols-4: four columns on large screens and above
          gap-4: spacing between grid items */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

        <FilterSelect
          label="Category"
          value={filters.category}
          options={[
            "Software",
            "Hardware",
            "Network",
            "Access",
            "Other",
          ]}
          onChange={(category) =>
            onChange({ ...filters, category })
          }
        />

        <FilterSelect
          label="Priority"
          value={filters.priority}
          options={["Low", "Medium", "High"]}
          onChange={(priority) =>
            onChange({ ...filters, priority })
          }
        />

        <FilterSelect
          label="Status"
          value={filters.status}
          options={[
            "Open",
            "In Progress",
            "Resolved",
            "Closed",
          ]}
          onChange={(status) =>
            onChange({ ...filters, status })
          }
        />

        <FilterSelect
          label="Source"
          value={filters.source}
          options={["Manual", "AI"]}
          onChange={(source) =>
            onChange({ ...filters, source })
          }
        />

      </div>

      <div className="mt-5 flex flex-wrap gap-3">

        {/* A submit button triggers the form's onSubmit function. */}
        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Apply filters
        </button>

        {/* type="button" prevents this button from submitting
            the form when clicked. */}
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Reset
        </button>

      </div>
    </form>
  )
}