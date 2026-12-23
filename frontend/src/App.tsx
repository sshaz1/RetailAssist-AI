/**
 * Root application component.
 * Provides navigation between application screens.
 */

import { useState } from "react"

import TicketsPage from "./pages/TicketsPage"
import KnowledgeBasePage from "./pages/KnowledgeBasePage"


// Restrict navigation to currently implemented screens.
type Page = "tickets" | "knowledge-base"


const navigationStyles =
  "rounded-lg px-4 py-2 text-sm font-medium transition-colors"


function App() {

  const [activePage, setActivePage] =
    useState<Page>("tickets")


  return (
    <main className="min-h-screen bg-slate-100 p-6">

      <div className="mx-auto max-w-7xl">

        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            RetailAssist AI
          </h1>


          {/* Navigation buttons update activePage.
              React then renders the corresponding screen. */}
          <nav className="flex flex-wrap gap-2">

            <button
              type="button"
              onClick={() => setActivePage("tickets")}
              aria-pressed={activePage === "tickets"}

              className={`${navigationStyles} ${
                activePage === "tickets"
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 hover:bg-slate-200"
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
                  : "bg-white text-slate-700 hover:bg-slate-200"
              }`}
            >
              Knowledge Base
            </button>

          </nav>

        </header>


        {/* Only mount the currently selected page. */}
        {activePage === "tickets" && <TicketsPage />}

        {activePage === "knowledge-base" && <KnowledgeBasePage />}

      </div>
    </main>
  )
}


export default App