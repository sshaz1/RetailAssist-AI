/**
 * Root application component.
 * Provides the main application layout and renders the Tickets page.
 */

import TicketsPage from "./pages/TicketsPage"


function App() {

  return (
    <main className="min-h-screen bg-slate-100 p-6">

      <div className="mx-auto max-w-7xl">

        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          RetailAssist AI
        </h1>

        {/* Render the TicketsPage component in this location.
            The component manages its own state and child components. */}
        <TicketsPage />

      </div>
    </main>
  )
}


export default App