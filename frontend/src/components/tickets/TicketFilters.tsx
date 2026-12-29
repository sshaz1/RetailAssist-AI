/**
 * Displays search and filter controls for the Tickets screen.
 *
 * Responsibilities:
 * - Allow employees to search by ticket title or description.
 * - Provide category, priority, status and source filters.
 * - Pass updated filter values back to TicketsPage.
 * - Apply or reset the selected filters.
 * - Provide a reusable dropdown component for all filter types.
 *
 * TicketsPage.tsx owns the filter state and passes the current
 * values and callback functions to this component through props.
 *
 * TicketFilters does not retrieve tickets or filter the existing
 * ticket array itself. It collects employee selections and notifies
 * the parent, which handles ticket retrieval through the backend.
 *
 * Application flow:
 *
 * Employee enters search text or selects a filter
 *     → TicketFilters
 *     → onChange callback
 *     → TicketsPage updates draftFilters
 *
 * Employee clicks Apply filters
 *     → onApply callback
 *     → TicketsPage updates its applied query
 *     → useEffect triggers getTickets()
 *     → api/tickets.ts sends an HTTP GET request
 *     → FastAPI retrieves matching PostgreSQL records
 *     → TicketsPage updates tickets state
 *     → TicketTable displays the filtered results
 *
 * Separating draft filters from applied filters prevents unnecessary
 * API requests while employees are still editing their selections.
 */


// Import the TypeScript interface defining all supported filter fields.
//
// Rename the imported TicketFilters type to TicketFilterValues
// to avoid a naming conflict with this React component.
import type {
  TicketFilters as TicketFilterValues,
} from "../../types/ticket"


/**
 * Define the props received from TicketsPage.
 *
 * Props are values and functions passed from a parent component
 * to a child component.
 *
 * The parent owns the filter state. This component reads those
 * values and calls the supplied callbacks to request changes,
 * rather than modifying props directly.
 */
interface TicketFiltersProps {

  // Current draft filter values maintained by TicketsPage.
  filters: TicketFilterValues

  // Callback accepting a complete updated filter object.
  // void means the function does not return a useful value.
  onChange: (filters: TicketFilterValues) => void

  // Callback that applies the current draft filters.
  onApply: () => void

  // Callback that restores the default filter values.
  onReset: () => void
}


/**
 * Define the props for a reusable dropdown component.
 *
 * T is a generic type parameter constrained to strings.
 * This allows one dropdown component to support different
 * groups of permitted values, such as categories and priorities,
 * while preserving TypeScript type checking.
 */
interface FilterSelectProps<T extends string> {

  // Text displayed above the dropdown.
  label: string

  // Currently selected value.
  // An empty string represents the All option, meaning no filter.
  value: T | ""

  // Array of permitted dropdown options.
  // readonly prevents modification through this typed reference.
  options: readonly T[]

  // Callback receiving the newly selected value.
  onChange: (value: T | "") => void
}


/**
 * Render a reusable controlled dropdown.
 *
 * Object destructuring extracts the individual properties
 * from the supplied FilterSelectProps object.
 */
function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: FilterSelectProps<T>) {

  return (
    // Wrapping a form control inside a label associates
    // the displayed label with that control for accessibility.
    <label className="block">

      <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </span>

      <select

        // Controlled dropdown: the value supplied through props
        // determines which option is currently selected.
        value={value}

        // onChange runs whenever the employee selects an option.
        // event.target.value contains the selected string.
        //
        // as T | "" is a TypeScript type assertion that treats
        // the string as one of the permitted values or an empty string.
        // This does not perform additional runtime validation.
        onChange={(event) =>
          onChange(event.target.value as T | "")
        }

        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:bg-slate-950 dark:focus:border-blue-400 dark:text-slate-100 dark:placeholder:text-slate-400"
      >

        {/* An empty value represents no filter for this field. */}
        <option value="">All</option>

        {/* map() transforms each permitted option into a JSX element.
            The option string provides a unique React key within
            this list of dropdown options. */}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}

      </select>
    </label>
  )
}


/**
 * Render the complete ticket search and filtering form.
 *
 * Exported so TicketsPage can import and render this component.
 */
export default function TicketFilters({
  filters,
  onChange,
  onApply,
  onReset,
}: TicketFiltersProps) {

  return (
    <form
      onSubmit={(event) => {

        // Prevent the browser's default form submission behaviour,
        // which could reload or navigate away from the current page.
        event.preventDefault()

        // Notify TicketsPage to apply the current draft filters.
        // The parent updates query state, which triggers
        // a new ticket retrieval request through useEffect.
        onApply()
      }}

      className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900"
    >

      {/* Search input for finding tickets by title or description. */}
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
          Search tickets
        </span>

        <input
          type="search"
          placeholder="Search by title or description..."

          // Restrict the search input to 150 characters.
          // Backend validation is still required.
          maxLength={150}

          // Controlled input: the search value is determined
          // by the draft filter state owned by TicketsPage.
          value={filters.search}

          // Create a new filter object whenever the input changes.
          //
          // The spread operator (...) copies all existing properties.
          // The following search property replaces only the old
          // search value, preserving the other active selections.
          //
          // onChange notifies the parent to update draftFilters.
          // No API request is sent until the filters are applied.
          onChange={(event) =>
            onChange({
              ...filters,
              search: event.target.value,
            })
          }

          className="placeholder:text-slate-600 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:placeholder:text-slate-400 dark:border-slate-600 dark:focus:border-blue-400 dark:bg-slate-950 dark:text-slate-100"
        />
      </label>


      {/* Responsive Tailwind CSS grid for the dropdown controls.

          grid-cols-1: One column by default.
          sm:grid-cols-2: Two columns on small screens and above.
          lg:grid-cols-4: Four columns on large screens and above.
          gap-4: Spacing between grid items.

          Each FilterSelect uses the same reusable component,
          with different labels, options and change callbacks. */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

        {/* Filter tickets according to their issue category.
            Only the category property is replaced when changed. */}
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

        {/* Filter tickets according to their assigned priority.
            { ...filters, priority } copies the existing filters
            and replaces the priority property. */}
        <FilterSelect
          label="Priority"
          value={filters.priority}
          options={["Low", "Medium", "High"]}
          onChange={(priority) =>
            onChange({ ...filters, priority })
          }
        />

        {/* Filter tickets according to their workflow status.
            These values correspond to the backend's TicketStatus enum. */}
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

        {/* Filter tickets according to how they were created.
            Manual represents manually created tickets.
            AI represents tickets originating from the AI workflow. */}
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

        {/* A submit button triggers the form's onSubmit handler.

            TicketsPage applies the draft filters, resets pagination
            to the first page and retrieves matching tickets. */}
        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Apply filters
        </button>

        {/* type="button" prevents this button from submitting the form.

            onReset calls TicketsPage.resetFilters(), which clears
            both the displayed and applied filters and retrieves
            the first unfiltered page of tickets. */}
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Reset
        </button>

      </div>
    </form>
  )
}