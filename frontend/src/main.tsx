/**
 * Entry point for the RetailAssist AI frontend.
 *
 * Responsibilities:
 * - Initialize React inside the browser.
 * - Load the application's global CSS styles.
 * - Render the root App component.
 * - Enable React's additional development checks.
 *
 * When the browser loads index.html, Vite executes main.tsx.
 * This file mounts App.tsx into the HTML root element.
 * App.tsx then renders the application's layout and its child
 * components, which manage user interactions and communicate
 * with the FastAPI backend.
 *
 * Application flow:
 * index.html → main.tsx → App.tsx → Pages → Components
 */

// StrictMode enables additional development checks that help
// identify potential problems with React components and hooks.
import { StrictMode } from 'react'

// createRoot initializes a React root inside an existing HTML
// element, allowing React to manage and update its contents.
import { createRoot } from 'react-dom/client'

// Load global CSS styles and Tailwind CSS configuration.
import './index.css'

// Import the root application component, which provides
// the main layout and renders the application's pages.
import App from './App.tsx'

// document.getElementById('root') locates the HTML element
// with id="root" inside index.html.
//
// The ! is TypeScript's non-null assertion operator.
// It tells TypeScript that the element is expected to exist.
//
// createRoot() initializes React within that element.
// render() displays the supplied React component tree.
createRoot(document.getElementById('root')!).render(

  // StrictMode may render components and repeat effect setup
  // and cleanup during development to help detect problems.
  // These additional checks do not occur in production.
  <StrictMode>

    {/* Render the root application component and its descendants. */}
    <App />

  </StrictMode>,
)