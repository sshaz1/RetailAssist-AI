/**
 * Provides semantic search across Knowledge Base documents.
 *
 * Responsibilities:
 * - Accept natural language search queries from employees.
 * - Retrieve relevant document passages from the backend.
 * - Display passage content, source filenames and similarity scores.
 * - Manage search state and API errors.
 *
 * KnowledgeBasePage.tsx renders this component as part of
 * the Knowledge Base screen.
 *
 * Unlike keyword search, semantic search retrieves passages
 * based on their meaning rather than requiring exact word matches.
 *
 * Application flow:
 *
 * KnowledgeBasePage
 *     → KnowledgeSearch
 *     → api/documents.ts (searchDocuments)
 *     → FastAPI
 *     → Ollama generates a query embedding
 *     → PostgreSQL + pgvector performs similarity search
 *     → Relevant passages returned to KnowledgeSearch
 *
 * This component only displays retrieved passages.
 * It does not generate AI answers. The retrieval functionality
 * established here will also support future RAG integration.
 */


// Import useState to manage the search query, retrieved results,
// search progress and error messages.
import { useState } from "react"

// Import the TypeScript type describing a form submission event.
import type { SubmitEvent } from "react"

// Import the API function that sends semantic search requests to FastAPI.
import { searchDocuments } from "../../api/documents"

// Import the type describing a retrieved passage, including
// its content, source information and similarity score.
import type { KnowledgeSearchResult } from "../../types/document"


// Export the component so KnowledgeBasePage can render it.
export default function KnowledgeSearch() {

  // Store the search text currently entered by the employee.
  const [query, setQuery] = useState("")

  // Store the passages returned by the backend.
  //
  // null: No search results are currently available.
  // []: A completed search returned no matching passages.
  // An array containing objects: Relevant passages were retrieved.
  const [results, setResults] =
    useState<KnowledgeSearchResult[] | null>(null)

  // Track whether a semantic search request is processing.
  const [searching, setSearching] = useState(false)

  // Store an error message, or null when no error exists.
  const [error, setError] = useState<string | null>(null)


  /**
   * Submit a semantic search query to the backend.
   * Retrieve and store the five most relevant passages available.
   */
  async function handleSearch(
    event: SubmitEvent<HTMLFormElement>,
  ) {

    // Prevent the browser's default form submission behaviour
    // so the search can execute without reloading the page.
    event.preventDefault()

    // Prevent empty searches and repeated submissions.
    // trim() removes surrounding whitespace, ensuring that
    // whitespace-only queries are also rejected.
    if (!query.trim() || searching) {
      return
    }

    // Activate the searching state and clear previous errors
    // and results before starting a new search.
    setSearching(true)
    setError(null)
    setResults(null)

    try {

      // Send the cleaned query to api/documents.ts.
      //
      // The second argument requests up to five relevant passages.
      // This is commonly known as Top-K retrieval, where K = 5.
      //
      // The backend generates an embedding of the query using Ollama
      // and compares it against stored document embeddings using pgvector.
      //
      // await waits for the backend response without freezing the UI.
      const data = await searchDocuments(query.trim(), 5)

      // Store the retrieved passages in React state.
      // React re-renders the component to display the new results.
      setResults(data)

    } catch (err) {

      // Handle failed HTTP requests, embedding generation failures
      // reported by the API, or other unexpected errors.
      setError(
        err instanceof Error
          ? err.message
          : "Unable to search the knowledge base.",
      )

    } finally {

      // Re-enable the search controls regardless of whether
      // the request succeeded or failed.
      setSearching(false)
    }
  }


  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">

      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        Semantic search
      </h3>

      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
        Find relevant passages from uploaded documents.
      </p>


      {/* Submit the search only when the employee clicks Search
          or submits the form using the keyboard.

          Typing into the input updates state without sending
          an API request for every keystroke. */}
      <form
        onSubmit={handleSearch}
        className="mt-4 flex flex-wrap gap-3"
      >

        <input
          type="text"

          // Provide an accessible name for the search input.
          aria-label="Search knowledge base"

          // Restrict the search input to 500 characters.
          maxLength={500}
          placeholder="When is supervisor approval required?"

          // Controlled input: React's query state determines
          // the displayed value.
          value={query}

          // Update query whenever the employee changes the input.
          onChange={(event) => setQuery(event.target.value)}

          // Prevent editing the query while a search is processing.
          disabled={searching}
          required

          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none dark:border-slate-600 dark:focus:border-blue-400 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
        />

        <button
          type="submit"

          // Disable submission when the query is empty or
          // a search request is already processing.
          disabled={!query.trim() || searching}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >

          {/* Change the button text according to the search state. */}
          {searching ? "Searching..." : "Search"}
        </button>

      </form>


      {/* Display API errors only when an error message exists.
          role="alert" helps assistive technologies announce errors. */}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}


      {/* Display the results section after a search completes.
          An empty results array still displays the result count,
          while null hides the entire section. */}
      {results !== null && (
        <div className="mt-5 space-y-3">

          {/* Display the number of passages returned by the backend. */}
          <p className="text-sm text-slate-700 dark:text-slate-300">
            {results.length} passages retrieved
          </p>


          {/* Convert each retrieved passage into an individual result card.
              map() transforms each result object into a JSX element. */}
          {results.map((result) => (

            <article

              // Use the database-generated chunk ID as a unique key.
              // Multiple passages may belong to the same document,
              // so chunk_id identifies each individual passage.
              key={result.chunk_id}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800"
            >

              <div className="flex flex-wrap items-center justify-between gap-2">

                {/* Display the filename of the source document.
                    This helps employees identify where the retrieved
                    information originated. */}
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {result.filename}
                </h4>

                {/* Display the cosine similarity score calculated
                    by the backend and format it to three decimals.

                    Higher values indicate greater vector similarity
                    between the search query and the passage.
                    This is not a probability or accuracy percentage. */}
                <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  Similarity: {result.similarity.toFixed(3)}
                </span>

              </div>


              <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">

                {/* Chunk indexes start at zero internally.
                    Add one to display human-readable chunk numbers. */}
                Chunk {result.chunk_index + 1}

                {/* Display the original PDF page number only when
                    the backend provided one.

                    TXT and Markdown documents do not have
                    original PDF page numbers. */}
                {result.page_number !== null &&
                  ` · PDF page ${result.page_number}`}
              </p>


              {/* Display the original text of the retrieved passage.

                  This is extracted document content, not an
                  AI-generated answer. Together with the filename
                  and chunk information, it provides traceable
                  evidence for future RAG responses. */}
              <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {result.content}
              </p>

            </article>
          ))}

        </div>
      )}

    </section>
  )
}