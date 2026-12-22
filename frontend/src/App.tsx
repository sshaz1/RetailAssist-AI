import { useEffect, useState } from 'react'
import { getHealth } from './api/health'

// A union type restricts a value to one of several allowed types.
// Our connection status cannot contain an arbitrary string.
type ConnectionStatus =
  | 'checking'
  | 'connected'
  | 'disconnected'

function App() {

  // useState returns two items:
  // 1. The current state value.
  // 2. A function used to update that value.
  //
  // ConnectionStatus specifies the allowed state values.
  // 'checking' is the initial state when the component loads.
  const [status, setStatus] =
    useState<ConnectionStatus>('checking')

  // useEffect runs after React renders the component.
  // We use it to communicate with an external system (FastAPI).
  useEffect(() => {

    // AbortController allows an active HTTP request to be cancelled.
    const controller = new AbortController()

    // Define an asynchronous function inside the effect.
    async function checkBackend() {
      try {

        // Request the backend's current health status.
        const health = await getHealth(controller.signal)

        if (health.status !== 'healthy') {
          throw new Error('Backend reported an unhealthy status.')
        }

        // Updating state causes React to re-render the interface.
        setStatus('connected')

      } catch {

        // Ignore requests cancelled during component cleanup.
        // Other errors indicate that the backend check failed.
        if (!controller.signal.aborted) {
          setStatus('disconnected')
        }
      }
    }

    // Execute the function defined above.
    void checkBackend()

    // React runs this cleanup function when the effect is removed.
    // Cancelling the request prevents unnecessary work.
    return () => controller.abort()

    // An empty dependency array means the effect runs on mount,
    // rather than after every state update.
  }, [])


  // Return the user interface.
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">

      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-10 shadow-sm">

        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          RetailAssist AI
        </h1>

        <p className="mt-3 leading-relaxed text-slate-600">
          An AI-powered support assistant for retail employees.
        </p>

        {/*
          Conditional rendering determines which element React displays
          based on the current connection status.

          The && operator renders the element on its right only
          when the condition on its left is true.
        */}
        {status === 'checking' && (
          <div className="mt-8 rounded-lg bg-amber-50 p-4 text-sm font-medium text-amber-700">
            Checking backend connection...
          </div>
        )}

        {status === 'connected' && (
          <div className="mt-8 rounded-lg bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
            Backend connected successfully.
          </div>
        )}

        {status === 'disconnected' && (
          <div className="mt-8 rounded-lg bg-red-50 p-4 text-sm font-medium text-red-700">
            Unable to connect to the backend.
          </div>
        )}

      </section>
    </main>
  )
}

export default App