/**
 * Displays the extracted text passages of a selected document.
 *
 * Responsibilities:
 * - Retrieve stored document chunks using the selected document ID.
 * - Display extracted text and original PDF page references.
 * - Manage passage pagination.
 * - Handle loading states and API errors.
 * - Allow employees to close the document preview.
 *
 * KnowledgeBasePage.tsx renders this component when an employee
 * clicks the Preview button beside a document.
 *
 * Application flow:
 *
 * KnowledgeBasePage
 *     → DocumentPreview
 *     → api/documents.ts (getDocumentChunks)
 *     → FastAPI
 *     → PostgreSQL
 *     → Stored document chunks
 *     → DocumentPreview renders the extracted passages
 *
 * This component displays text that was previously extracted
 * and stored during document ingestion. It does not extract
 * files again, generate embeddings or perform similarity searches.
 *
 * Document previews allow employees to inspect the actual content
 * available to semantic search and future RAG functionality.
 */


// useState manages retrieved chunks, pagination, loading and errors.
// useEffect retrieves chunks when the component mounts or its
// dependencies change.
import { useState, useEffect } from "react"

// Import the API function responsible for retrieving the stored
// passages associated with a particular document.
import { getDocumentChunks } from "../../api/documents"

// KnowledgeDocument describes the selected document's metadata.
// DocumentChunk describes an individual extracted text passage.
import type {
  KnowledgeDocument,
  DocumentChunk,
} from "../../types/document"


// Define the props received from KnowledgeBasePage.
//
// document identifies which document to preview.
// onClose is a callback that allows this component to notify
// the parent when the employee wants to close the preview.
interface DocumentPreviewProps {
  document: KnowledgeDocument
  onClose: () => void
}


// Maximum number of document chunks displayed per page.
const PAGE_SIZE = 10


// Export the component so KnowledgeBasePage can render it.
// Object destructuring extracts document and onClose from the props.
export default function DocumentPreview({
  document,
  onClose,
}: DocumentPreviewProps) {

  // Store the document chunks returned by the backend.
  const [chunks, setChunks] = useState<DocumentChunk[]>([])

  // Track whether a chunk retrieval request is processing.
  const [loading, setLoading] = useState(true)

  // Store a retrieval error message, or null when no error exists.
  const [error, setError] = useState<string | null>(null)

  // Store the current pagination index, starting from zero.
  const [page, setPage] = useState(0)

  // Extract the database-generated ID of the selected document.
  // This identifies which document's chunks the backend should retrieve.
  const documentId = document.id


  // Retrieve document chunks when the component first mounts
  // or when the document ID or current page changes.
  useEffect(() => {

    // Create a controller that allows obsolete API requests
    // to be cancelled when changing pages or closing the preview.
    const controller = new AbortController()

    async function loadChunks() {

      try {

        // Request chunks associated with the selected document.
        //
        // documentId identifies the document in PostgreSQL.
        // Fetch a lookahead chunk to detect another page.
        // On later pages, also fetch the prior chunk to detect boundary overlap.
        //
        const data = await getDocumentChunks(
          documentId,
          PAGE_SIZE + (page > 0 ? 2 : 1),
          Math.max(0, page * PAGE_SIZE - 1),
          controller.signal,
        )

        // Store the retrieved chunks only if the request
        // has not been cancelled.
        if (!controller.signal.aborted) {
          setChunks(data)
        }

      } catch (err) {

        // Ignore errors caused by intentionally cancelled requests.
        // Otherwise, display the error returned by the API.
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve passages.",
          )
        }

      } finally {

        // Stop displaying the loading state when the current
        // request finishes, regardless of success or failure.
        if (!controller.signal.aborted) {
          setLoading(false)
        }

      }
    }

    // Execute the asynchronous chunk retrieval function.
    loadChunks()

    // React executes this cleanup function when the effect
    // is replaced or the preview component is unmounted.
    //
    // Cancelling the old request prevents its response from
    // overwriting results belonging to a newer request.
    return () => controller.abort()

  }, [documentId, page]) // Dependencies that trigger chunk retrieval.


  /**
   * Navigate to another page of document chunks.
   * Updating page triggers the retrieval effect above.
   */
  function changePage(nextPage: number) {

    // Activate loading and clear previous retrieval errors.
    setLoading(true)
    setError(null)

    // Update the page index, causing React to retrieve new chunks.
    setPage(nextPage)
  }


  // Skip the prior chunk when present and display up to PAGE_SIZE chunks.
  // slice() does not modify the original chunks array.
  const previousOffset = page > 0 ? 1 : 0
  const visibleChunks = chunks.slice(previousOffset, previousOffset + PAGE_SIZE)

  // A lookahead chunk indicates that another page exists.
  // This avoids requiring a separate total-count database query.
  const hasNextPage = chunks.length > previousOffset + PAGE_SIZE
  // Match repeated text at the boundary of adjacent chunks on the same page.
  const overlapLengths = visibleChunks.map((chunk, index) => {
    const previous = chunks[previousOffset + index - 1]
    if (!previous || previous.chunk_index + 1 !== chunk.chunk_index || previous.page_number !== chunk.page_number) return 0
    const limit = Math.min(previous.content.length, chunk.content.length)
    // Ignore short coincidental matches.
    for (let length = limit; length >= 20; length -= 1) {
      const start = previous.content.length - length
      if (
        previous.content.endsWith(chunk.content.slice(0, length)) &&
        (start === 0 || previous.content[start - 1] === " ") &&
        (length === chunk.content.length || chunk.content[length] === " ")
      ) return length
    }
    return 0
  })


  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">

      <div className="flex items-center justify-between gap-4">

        {/* Display the filename of the selected document. */}
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          {document.filename}
        </h3>

        <button
          type="button"

          // Execute the callback supplied by KnowledgeBasePage.
          // The parent resets selectedDocument to null, causing
          // React to remove this preview component.
          onClick={onClose}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-200 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          Close
        </button>

      </div>

      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
        Extracted document passages
      </p>


      {/* Display a loading message while retrieving chunks. */}
      {loading && (
        <p className="mt-4 text-sm text-slate-700 dark:text-slate-300">
          Loading passages...
        </p>
      )}


      {/* Display an error only when retrieval has finished unsuccessfully. */}
      {!loading && error && (
        <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}


      {/* Display the retrieved passages and pagination controls
          only when the request finishes without an error. */}
      {!loading && !error && (
        <div className="mt-5 space-y-4">

          {/* Display an empty-state message if the selected
              document has no available passages on this page. */}
          {visibleChunks.length === 0 && (
            <p className="text-sm text-slate-700 dark:text-slate-300">
              No extracted passages available.
            </p>
          )}


          {/* map() converts each document chunk object into
              an individual JSX passage card. */}
          {visibleChunks.map((chunk, index) => (

            <article

              // Use the chunk's database-generated primary key.
              // React uses this key to identify individual elements
              // when the displayed list changes.
              key={chunk.id}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800"
            >

              <div className="mb-2 flex items-center justify-between">

                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">

                  {/* Chunk indexes start at zero in the backend.
                      Add one to display human-readable chunk numbers. */}
                  Chunk {chunk.chunk_index + 1}
                </span>

                {/* Display the original source page for PDF passages.
                    TXT and Markdown chunks have no page number.

                    Preserving page references helps employees locate
                    the original information and supports future
                    RAG citations. */}
                {chunk.page_number !== null && (
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    PDF page {chunk.page_number}
                  </span>
                )}

              </div>

              {/* Display the extracted text stored in PostgreSQL.

                  whitespace-pre-wrap preserves spaces and line breaks
                  while allowing long text to wrap inside the container. */}
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {overlapLengths[index] > 0 && <span className="mb-1 block text-xs font-semibold text-amber-900 dark:text-amber-200">Repeated from previous chunk</span>}
                {overlapLengths[index] > 0 && <mark className="rounded bg-amber-200 text-slate-900 dark:bg-amber-900 dark:text-amber-100">{chunk.content.slice(0, overlapLengths[index])}</mark>}
                {chunk.content.slice(overlapLengths[index])}
              </p>

            </article>
          ))}


          {/* Pagination controls for navigating the document's chunks.
              This pagination is independent of the document table
              pagination managed by KnowledgeBasePage. */}
          <div className="flex items-center justify-between">

            <p className="text-sm text-slate-700 dark:text-slate-300">

              {/* Convert the zero-based page index into a
                  human-readable page number. */}
              Page {page + 1}
            </p>

            <div className="flex gap-2">

              <button

                // Prevent navigating before the first page.
                disabled={page === 0}

                // Decrease the page index and retrieve previous chunks.
                onClick={() => changePage(page - 1)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40 dark:border-slate-600"
              >
                Previous
              </button>

              <button

                // Disable Next when no additional chunk was returned.
                disabled={!hasNextPage}

                // Increase the page index and retrieve the next
                // group of chunks through the backend API.
                onClick={() => changePage(page + 1)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40 dark:border-slate-600"
              >
                Next
              </button>

            </div>

          </div>

        </div>
      )}

    </section>
  )
}