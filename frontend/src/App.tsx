/**
 * Root application component for RetailAssist AI.
 *
 * Responsibilities:
 * - Provide the application's shared layout and navigation.
 * - Track which application screen is currently selected.
 * - Render the corresponding page based on navigation state.
 * - Visually distinguish the selected navigation button.
 *
 * Application flow:
 *
 * main.tsx
 *     └── App.tsx
 *          ├── TicketsPage → Ticket components → Ticket API
 *          ├── KnowledgeBasePage → Document components → Document API
 *          └── AssistantPage → Assistant components → Assistant API
 *
 * Each page manages its own state, child components and API requests.
 * This separates application navigation from feature-specific logic.
 *
 * All three API modules communicate with FastAPI, which manages
 * database operations and local AI model integration.
 */

import { useEffect, useState } from "react"

// Import the application's three page components.
import TicketsPage from "./pages/TicketsPage"
import KnowledgeBasePage from "./pages/KnowledgeBasePage"
import AssistantPage from "./pages/AssistantPage"


// Restrict application navigation to the three supported screens.
type Page = "tickets" | "knowledge-base" | "assistant"

// Restrict the application to two supported colour themes.
type Theme = "light" | "dark"


// Shared Tailwind classes prevent repeated navigation styling.
const navigationStyles =
  "rounded-lg px-4 py-2 text-sm font-medium transition-colors"


function App() {

  // Display the AI Assistant when the application first loads.
  const [activePage, setActivePage] =
    useState<Page>("assistant")

  // Initialize the theme using the user's previously saved
  // preference. Default to light mode on their first visit.
  //
  // Passing a function to useState means React only needs to
  // evaluate this initialization when mounting the component.
  const [theme, setTheme] = useState<Theme>(() => {

    const savedTheme = localStorage.getItem("retailassist-theme")

    return savedTheme === "dark" ? "dark" : "light"

  })


  // Synchronize the selected theme with the browser whenever
  // the theme state changes.
  useEffect(() => {

    // documentElement represents the root <html> element.
    // The second argument determines whether the class is
    // added or removed.
    document.documentElement.classList.toggle(
      "dark",
      theme === "dark",
    )

    // Store the preference so it survives browser refreshes
    // and application restarts within the same browser.
    localStorage.setItem("retailassist-theme", theme)

  }, [theme])


  return (
    <main
      className={
        activePage === "assistant"
          ? "flex h-dvh min-h-[680px] flex-col bg-slate-100 p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:p-6"
          : "min-h-screen bg-slate-100 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
      }
    >

      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col">

        {/* Shared application header. */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700">
          <div className="flex items-center gap-3">

            {/* RetailAssist AI application logo. */}
            <svg
              aria-hidden="true"
              viewBox="0 0 48 48"
              className="h-12 w-12 shrink-0 sm:h-14 sm:w-14"
              fill="none"
            >
              <rect width="48" height="48" rx="14" fill="#2563eb" />

              <path
                d="M12 22h23v13a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V22Z"
                stroke="white"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              <path
                d="M11 22l3-7h18l3 7c0 2-1.3 3.5-3.2 3.5-1.4 0-2.4-.6-3-1.6-.6 1-1.7 1.6-3.1 1.6s-2.5-.6-3.2-1.6c-.6 1-1.7 1.6-3.1 1.6s-2.5-.6-3.1-1.6c-.6 1-1.7 1.6-3 1.6-1.9 0-3.3-1.5-3.3-3.5Z"
                fill="#bfdbfe"
                stroke="white"
                strokeWidth="2"
                strokeLinejoin="round"
              />

              <path
                d="M21 37v-8h5v8"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              <path
                d="M36 8l1.3 3.1L40.5 12.4l-3.2 1.3L36 17l-1.3-3.3-3.2-1.3 3.2-1.3L36 8Z"
                fill="white"
              />

            </svg>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
              RetailAssist AI
            </h1>

          </div>


          {/* Navigation updates React state without reloading
              the browser or navigating to another URL. */}
          <nav className="flex flex-wrap gap-2">

            <button
              type="button"
              onClick={() => setActivePage("tickets")}
              aria-pressed={activePage === "tickets"}

              // Highlight the currently selected page.
              className={`${navigationStyles} ${
                activePage === "tickets"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              Tickets
            </button>


            <button
              type="button"
              onClick={() => setActivePage("knowledge-base")}
              aria-pressed={activePage === "knowledge-base"}
              className={`${navigationStyles} ${
                activePage === "knowledge-base"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              Knowledge Base
            </button>


            {/* Switch to the AI Assistant screen using
                the same navigation pattern as the other pages. */}
            <button
              type="button"
              onClick={() => setActivePage("assistant")}
              aria-pressed={activePage === "assistant"}
              className={`${navigationStyles} ${
                activePage === "assistant"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              AI Assistant
            </button>

            {/* Switch between the light and dark colour themes. */}
            <button
              type="button"

              // Calculate the new theme using the previous state.
              onClick={() =>
                setTheme((previous) =>
                  previous === "light" ? "dark" : "light"
                )
              }

              aria-pressed={theme === "dark"}
              aria-label="Toggle dark mode"

              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}
            </button>

          </nav>

        </header>


        {/* Conditional rendering mounts only the selected page.

            TicketsPage manages employee support tickets.

            KnowledgeBasePage manages document uploads,
            semantic search, previews and deletion.

            AssistantPage manages employee questions,
            generated answers and supporting citations.

            Switching pages unmounts the previous component,
            resetting its local state. App remains mounted,
            preserving the shared layout and navigation. */}

        {activePage === "tickets" && <TicketsPage />}

        {activePage === "knowledge-base" && <KnowledgeBasePage />}

        {/* Keep AssistantPage mounted when navigating between screens.
            Hiding the component preserves its conversation state,
            input text and any ongoing generation requests. */}
        <div
          className={
            activePage === "assistant"
              ? "flex min-h-0 flex-1 flex-col"
              : "hidden"
          }
        >
          <AssistantPage isActive={activePage === "assistant"} />
        </div>

      </div>

    </main>
  )
}


export default App