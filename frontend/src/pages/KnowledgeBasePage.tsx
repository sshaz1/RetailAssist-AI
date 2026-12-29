/**
 * Manages the Knowledge Base screen in RetailAssist AI.
 *
 * Responsibilities:
 * - Retrieve and display uploaded documents.
 * - Manage document pagination and manual refreshing.
 * - Coordinate document uploads, previews and deletion.
 * - Refresh document records after successful uploads or deletions.
 * - Reset semantic search results when the knowledge base changes.
 * - Handle loading states and API errors.
 *
 * App.tsx renders this page when the employee selects Knowledge Base.
 * This page coordinates several child components, each responsible
 * for a specific feature.
 *
 * Component relationships:
 *
 * KnowledgeBasePage
 *     ├── DocumentUploadForm → Upload documents
 *     ├── KnowledgeSearch    → Search document passages
 *     ├── DocumentPreview   → Retrieve and display document chunks
 *     └── Document table    → List, preview and delete documents
 *
 * These components communicate with FastAPI through api/documents.ts.
 * The backend handles document processing, embedding generation
 * through Ollama, and storage in PostgreSQL with pgvector.
 */


// useState stores information that changes while the page is running.
// useEffect synchronizes the component with external systems,
// such as retrieving documents from the backend.
import { useEffect, useState } from "react"

// Import API functions for retrieving and deleting documents.
// These functions handle HTTP communication with FastAPI.
import {
  getDocuments,
  deleteDocument,
} from "../api/documents"

// Import child components responsible for individual
// Knowledge Base features.
import DocumentUploadForm from "../components/documents/DocumentUploadForm"
import DocumentPreview from "../components/documents/DocumentPreview"
import KnowledgeSearch from "../components/documents/KnowledgeSearch"

// Import shared TypeScript types describing document records
// and their permitted processing statuses.
import type {
  KnowledgeDocument,
  DocumentStatus,
} from "../types/document"


// Maximum number of documents displayed on each page.
const PAGE_SIZE = 10


// Map each permitted document status to Tailwind CSS classes.
//
// Record<KeyType, ValueType> ensures that every DocumentStatus
// has a corresponding string containing its styling classes.
const statusStyles: Record<DocumentStatus, string> = {
  Processing: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Ready: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  Failed: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
}


// Export this component so App.tsx can import and render it.
export default function KnowledgeBasePage() {

  // Store document records returned by the backend.
  // KnowledgeDocument[] represents an array of document objects.
  const [documents, setDocuments] =
    useState<KnowledgeDocument[]>([])

  // Track document retrieval and any errors it produces.
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Store the current page inside a request object.
  // Replacing this object triggers the document retrieval effect,
  // even when refreshing the same page number.
  const [request, setRequest] = useState({ page: 0 })


  // Store the document currently selected for preview.
  // null means that no document preview is open.
  const [selectedDocument, setSelectedDocument] =
    useState<KnowledgeDocument | null>(null)


  // Store the ID of the document currently being deleted.
  // null indicates that no deletion is in progress.
  const [deletingId, setDeletingId] =
    useState<number | null>(null)

  // Keep deletion errors separate from document retrieval errors.
  // A failed deletion should not prevent the document table
  // from displaying successfully retrieved records.
  const [deleteError, setDeleteError] =
    useState<string | null>(null)


  // Track changes to the knowledge base.
  // Incrementing this value changes KnowledgeSearch's React key,
  // causing it to remount with fresh state and clear stale results.
  const [knowledgeVersion, setKnowledgeVersion] = useState(0)


  // Retrieve documents when the page first mounts or when
  // the request object changes.
  useEffect(() => {

    // Allow obsolete document retrieval requests to be cancelled.
    // This prevents older responses from overwriting newer results.
    const controller = new AbortController()

    async function loadDocuments() {

      try {

        // Request documents through api/documents.ts.
        //
        // Request one extra record to determine whether another
        // page exists, while displaying only PAGE_SIZE records.
        //
        // The offset determines how many records the backend skips.
        // For example, page 1 skips the first 10 records.
        const data = await getDocuments(
          PAGE_SIZE + 1,
          request.page * PAGE_SIZE,
          controller.signal,
        )

        // Update state only if this request has not been cancelled.
        if (!controller.signal.aborted) {
          setDocuments(data)
        }

      } catch (err) {

        // Ignore errors from intentionally cancelled requests.
        // instanceof checks whether err is a JavaScript Error object.
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve documents.",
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

    // Execute the asynchronous document retrieval function.
    loadDocuments()

    // Return a cleanup function that React executes when the
    // effect is replaced or the Knowledge Base page unmounts.
    return () => controller.abort()

  }, [request]) // Re-run the effect whenever the request object changes.


  /**
   * Retrieve a particular page of documents.
   * Used by pagination, manual refresh, uploads and deletions.
   */
  function refreshDocuments(page: number) {

    // Activate the loading state and clear previous retrieval errors.
    setLoading(true)
    setError(null)

    // Create a new request object, triggering the useEffect above.
    // { page } is shorthand for { page: page }.
    setRequest({ page })
  }


  /**
   * Respond to a successful upload from DocumentUploadForm.
   *
   * The child component handles the upload request and calls
   * this function afterward to notify its parent.
   */
  function handleDocumentUploaded() {

    // A functional state update receives the previous state value.
    // Incrementing knowledgeVersion remounts KnowledgeSearch,
    // clearing results that may no longer reflect the knowledge base.
    setKnowledgeVersion((previous) => previous + 1)

    // Return to the first page and retrieve fresh document records.
    refreshDocuments(0)
  }


  /**
   * Permanently delete a document through the backend API.
   * Also updates the preview, search results and document list.
   */
  async function handleDelete(document: KnowledgeDocument) {

    // Prevent another deletion while an existing one is processing.
    if (deletingId !== null) {
      return
    }

    // Display the browser's confirmation dialog before proceeding
    // with a permanent deletion of the document and its passages.
    //
    // The template literal inserts the selected document's filename.
    const confirmed = window.confirm(
      `Delete "${document.filename}" and all associated passages?`,
    )

    // Exit without sending an API request if the employee cancels.
    if (!confirmed) {
      return
    }

    // Track which document is being deleted and clear old errors.
    // Updating deletingId also disables document action buttons.
    setDeletingId(document.id)
    setDeleteError(null)

    try {

      // Send the document's ID to api/documents.ts.
      // The backend performs the deletion, including its associated
      // chunks and embeddings stored in PostgreSQL.
      await deleteDocument(document.id)

      // Close the preview if it belongs to the deleted document.
      // Optional chaining (?.) safely accesses id when
      // selectedDocument may be null.
      if (selectedDocument?.id === document.id) {
        setSelectedDocument(null)
      }

      // Reset semantic search so it does not continue displaying
      // passages belonging to the deleted document.
      setKnowledgeVersion((previous) => previous + 1)

      // Retrieve the first page of documents from the backend.
      refreshDocuments(0)

    } catch (err) {

      // Display deletion failures without clearing the document list.
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Unable to delete document.",
      )

    } finally {

      // Re-enable document action buttons after the request finishes.
      setDeletingId(null)
    }
  }


  // If an eleventh document was returned, another page exists.
  const hasNextPage = documents.length > PAGE_SIZE

  // Copy only the first 10 records into a new array for display.
  // The additional record is used solely for pagination detection.
  const visibleDocuments = documents.slice(0, PAGE_SIZE)


  return (
    <section className="mt-8 space-y-5">

      {/* Knowledge Base heading and description. */}
      <div>
        <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Knowledge Base
        </h2>

        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          Manage company policies and operational documents.
        </p>
      </div>


      {/* DocumentUploadForm manages file selection, validation
          and submission to the backend.

          onUploaded is a callback that allows the child to notify
          this parent after a successful upload, triggering a refresh. */}
      <DocumentUploadForm
        onUploaded={handleDocumentUploaded}
      />


      {/* KnowledgeSearch handles semantic search independently.

          It retrieves relevant document passages through the backend,
          which uses embeddings and pgvector similarity search.

          Changing its key causes React to recreate the component,
          clearing its previous local state and search results. */}
      <KnowledgeSearch key={knowledgeVersion} />


      {/* Display DocumentPreview only when a document is selected.

          Pass the selected document as a prop so the child knows
          which document's passages to retrieve.

          A unique key resets the preview's local state when
          a different document is selected.

          onClose allows the child to request that the parent
          closes the preview by resetting selectedDocument to null. */}
      {selectedDocument && (
        <DocumentPreview
          key={selectedDocument.id}
          document={selectedDocument}
          onClose={() => setSelectedDocument(null)}
        />
      )}


      {/* Document listing and pagination section. */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">

        <div className="flex items-center justify-between border-b border-slate-200 p-5 dark:border-slate-700">

          <h3 className="font-semibold text-slate-900 dark:text-slate-100">
            Uploaded documents
          </h3>

          {/* Retrieve the current page again without resetting pagination.
              Disabled while an existing list request is processing. */}
          <button
            type="button"
            disabled={loading}
            onClick={() => refreshDocuments(request.page)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-200 disabled:opacity-50 dark:border-slate-600 dark:hover:bg-slate-800"
          >
            Refresh
          </button>

        </div>


        {/* Display deletion errors independently of list retrieval errors.
            role="alert" helps assistive technologies announce the message. */}
        {deleteError && (
          <p
            role="alert"
            className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
          >
            {deleteError}
          </p>
        )}


        {/* Conditional rendering based on the document retrieval state. */}
        {loading && (
          <p className="p-6 text-sm text-slate-700 dark:text-slate-300">
            Loading documents...
          </p>
        )}


        {!loading && error && (
          <p role="alert" className="p-6 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}


        {/* Render the document listing only when retrieval has
            finished successfully.

            The React fragment groups the table and pagination
            controls without creating an additional HTML element. */}
        {!loading && !error && (
          <>

            {/* A ternary operator selects between an empty-state
                message and the document table. */}
            {visibleDocuments.length === 0 ? (

              <p className="p-10 text-center text-sm text-slate-700 dark:text-slate-300">
                No documents found.
              </p>

            ) : (

              // Allow horizontal scrolling on smaller screens.
              <div className="overflow-x-auto">

                <table className="w-full text-left text-sm">

                  {/* Define the document table's column headings. */}
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="p-4">ID</th>
                      <th className="p-4">Filename</th>
                      <th className="p-4">Type</th>
                      <th className="p-4">Size</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Uploaded</th>
                      <th className="p-4">Actions</th>
                    </tr>
                  </thead>

                  <tbody>

                    {/* map() transforms each visible document object
                        into a table row.

                        The database-generated ID provides React with
                        a stable, unique key for identifying each row. */}
                    {visibleDocuments.map((document) => (

                      <tr
                        key={document.id}
                        className="border-b border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                      >


                        <td className="p-4 text-slate-700 dark:text-slate-300">
                          #{document.id}
                        </td>

                        <td className="p-4 font-medium text-slate-900 dark:text-slate-100">
                          {document.filename}

                          {/* Display a stored document processing error
                              if the backend provided one.

                              This differs from an error retrieving
                              or deleting the document itself. */}
                          {document.error_message && (
                            <p className="mt-1 text-xs font-normal text-red-600 dark:text-red-300">
                              {document.error_message}
                            </p>
                          )}

                        </td>

                        <td className="p-4">
                          {/* Convert file types such as pdf or md
                              into uppercase display labels. */}
                          {document.file_type.toUpperCase()}
                        </td>

                        <td className="whitespace-nowrap p-4">
                          {/* Convert bytes into kibibytes (KiB).
                              One KiB equals 1024 bytes.
                              toFixed(1) displays one decimal place. */}
                          {(document.size_bytes / 1024).toFixed(1)} KiB
                        </td>

                        <td className="p-4">

                          {/* Combine shared badge styles with the
                              colors associated with the document's status.

                              statusStyles[document.status] retrieves
                              the matching CSS classes from our mapping. */}
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[document.status]}`}
                          >
                            {document.status}
                          </span>
                        </td>

                        <td className="whitespace-nowrap p-4 text-slate-700 dark:text-slate-300">
                          {/* Convert the ISO timestamp returned by
                              FastAPI into a readable local date. */}
                          {new Date(document.created_at).toLocaleDateString()}
                        </td>

                        <td className="p-4">

                          <div className="flex gap-2">

                            <button
                              type="button"

                              // Store the selected document in state.
                              // React then renders DocumentPreview above.
                              onClick={() => setSelectedDocument(document)}

                              // Prevent opening another preview
                              // while a deletion is in progress.
                              disabled={deletingId !== null}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 disabled:opacity-40 dark:border-slate-600 dark:text-blue-300 dark:hover:bg-blue-950"
                            >
                              Preview
                            </button>

                            <button
                              type="button"

                              // Pass the selected row's document to
                              // the deletion function.
                              onClick={() => handleDelete(document)}

                              // Disable all deletion buttons while
                              // one document is being deleted.
                              disabled={deletingId !== null}
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-40 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950"
                            >
                              {/* Only the document being deleted
                                  displays the processing message. */}
                              {deletingId === document.id
                                ? "Deleting..."
                                : "Delete"}
                            </button>

                          </div>

                        </td>

                      </tr>
                    ))}

                  </tbody>
                </table>
              </div>
            )}


            {/* Pagination controls request different portions
                of the document records from the backend. */}
            <div className="flex items-center justify-between border-t border-slate-200 p-4 dark:border-slate-700">

              <p className="text-sm text-slate-700 dark:text-slate-300">
                {/* Internal page indexes start at zero.
                    Add one to display human-readable page numbers. */}
                Page {request.page + 1}
              </p>

              <div className="flex gap-2">

                <button

                  // Prevent navigating before the first page.
                  disabled={request.page === 0}

                  // Decrease the page index and trigger a new request.
                  onClick={() => refreshDocuments(request.page - 1)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-200 disabled:opacity-40 dark:border-slate-600 dark:hover:bg-slate-800"
                >
                  Previous
                </button>

                <button

                  // Disable Next when the backend did not return
                  // an additional record.
                  disabled={!hasNextPage}

                  // Increase the page index and retrieve the next
                  // group of documents from PostgreSQL via FastAPI.
                  onClick={() => refreshDocuments(request.page + 1)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-200 disabled:opacity-40 dark:border-slate-600 dark:hover:bg-slate-800"
                >
                  Next
                </button>

              </div>
            </div>

          </>
        )}

      </section>
    </section>
  )
}