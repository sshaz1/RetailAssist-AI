/**
 * Root application component for RetailAssist AI.
 *
 * Responsibilities:
 * - Provide the application's shared layout and navigation.
 * - Track which application screen is currently selected.
 * - Render the corresponding page based on the active navigation state.
 * - Visually distinguish the selected navigation button.
 *
 * main.tsx mounts this component when the application starts.
 * App.tsx then renders either TicketsPage or KnowledgeBasePage.
 *
 * Each page manages its own state, child components and API requests.
 * This separates application navigation from feature-specific logic.
 *
 * Application flow:
 *
 * main.tsx
 *     └── App.tsx
 *          ├── TicketsPage → Ticket components → Ticket API
 *          └── KnowledgeBasePage → Document components → Document API
 *
 * Both API modules communicate with FastAPI, which interacts
 * with PostgreSQL through the backend's database layer.
 */

// Import React's useState hook to store and update the active page.
import { useState } from "react"

// Import the page components responsible for ticket management
// and knowledge base document management.
import TicketsPage from "./pages/TicketsPage"
import KnowledgeBasePage from "./pages/KnowledgeBasePage"


// A union type restricts activePage to one of these two string values.
// This prevents navigating to unsupported application screens.
type Page = "tickets" | "knowledge-base"


// Shared Tailwind CSS classes used by both navigation buttons.
// Keeping common styles here avoids repeating them.
const navigationStyles =
  "rounded-lg px-4 py-2 text-sm font-medium transition-colors"


function App() {

  // Store the currently selected application page.
  // The Tickets page is displayed when the application first loads.
  //
  // setActivePage updates the state and causes React to re-render App,
  // displaying the newly selected page.
  const [activePage, setActivePage] =
    useState<Page>("tickets")


  return (
    <main className="min-h-screen bg-slate-100 p-6">

      {/* Center the application and restrict its maximum width. */}
      <div className="mx-auto max-w-7xl">

        {/* Shared header displayed regardless of the selected page.
            flex-wrap allows elements to wrap on smaller screens. */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">

          <div className="flex items-center gap-3">
            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" fill="none">
              <rect width="48" height="48" rx="14" fill="#2563eb" />
              <path d="M12 22h23v13a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V22Z" stroke="white" strokeWidth="2" strokeLinejoin="round" />
              <path d="M11 22l3-7h18l3 7c0 2-1.3 3.5-3.2 3.5-1.4 0-2.4-.6-3-1.6-.6 1-1.7 1.6-3.1 1.6s-2.5-.6-3.2-1.6c-.6 1-1.7 1.6-3.1 1.6s-2.5-.6-3.1-1.6c-.6 1-1.7 1.6-3 1.6-1.9 0-3.3-1.5-3.3-3.5Z" fill="#bfdbfe" stroke="white" strokeWidth="2" strokeLinejoin="round" />
              <path d="M21 37v-8h5v8" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M36 8l1.3 3.1L40.5 12.4l-3.2 1.3L36 17l-1.3-3.3-3.2-1.3 3.2-1.3L36 8Z" fill="white" />
            </svg>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">RetailAssist AI</h1>
          </div>


          {/* Navigation buttons update activePage rather than
              navigating to a different URL or reloading the browser. */}
          <nav className="flex flex-wrap gap-2">

            <button
              type="button"

              // Pass an arrow function that updates state when clicked.
              // React executes the function when the click occurs.
              onClick={() => setActivePage("tickets")}

              // Communicate whether this navigation button is selected
              // to assistive technologies such as screen readers.
              aria-pressed={activePage === "tickets"}

              // Template literals combine shared navigation styles
              // with styles determined by the active page.
              //
              // The ternary operator (condition ? trueValue : falseValue)
              // gives the selected button a blue background.
              className={`${navigationStyles} ${
                activePage === "tickets"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-300"
              }`}
            >
              Tickets
            </button>


            <button
              type="button"

              // Switch to the Knowledge Base screen.
              onClick={() => setActivePage("knowledge-base")}

              aria-pressed={activePage === "knowledge-base"}

              // Apply the same conditional styling based on whether
              // the Knowledge Base page is currently selected.
              className={`${navigationStyles} ${
                activePage === "knowledge-base"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-300"
              }`}
            >
              Knowledge Base
            </button>

          </nav>

        </header>


        {/* Conditional rendering:
            The && operator renders the component only when
            the preceding condition is true.

            TicketsPage manages ticket retrieval, filtering,
            pagination, creation and editing.

            KnowledgeBasePage manages document retrieval, uploads,
            previews, search and deletion.

            Switching pages unmounts the previous page and mounts
            the selected page. Local page state is therefore reset,
            and its mounting effects can retrieve fresh backend data.

            App itself remains mounted, preserving the shared layout
            and navigation state. */}
        {activePage === "tickets" && <TicketsPage />}

        {activePage === "knowledge-base" && <KnowledgeBasePage />}

      </div>
    </main>
  )
}


// Export App so main.tsx can import and mount it.
export default App