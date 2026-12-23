/**
 * Manages the Knowledge Base screen.
 *
 * - Retrieves and displays uploaded documents.
 * - Coordinates document uploads.
 * - Handles loading, pagination and processing status.
 */

import { useEffect, useState } from "react"

import { getDocuments } from "../api/documents"
import DocumentUploadForm from "../components/documents/DocumentUploadForm"

import type {
  KnowledgeDocument,
  DocumentStatus,
} from "../types/document"


const PAGE_SIZE = 10


const statusStyles: Record<DocumentStatus, string> = {
  Processing: "bg-amber-100 text-amber-800",
  Ready: "bg-emerald-100 text-emerald-700",
  Failed: "bg-red-100 text-red-700",
}


export default function KnowledgeBasePage() {

  const [documents, setDocuments] =
    useState<KnowledgeDocument[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Store the page inside an object so requesting the same
  // page again can still trigger a fresh API request.
  const [request, setRequest] = useState({ page: 0 })


  useEffect(() => {

    const controller = new AbortController()

    async function loadDocuments() {

      try {

        const data = await getDocuments(
          PAGE_SIZE + 1,
          request.page * PAGE_SIZE,
          controller.signal,
        )

        if (!controller.signal.aborted) {
          setDocuments(data)
        }

      } catch (err) {

        if (!controller.signal.aborted) {

          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve documents.",
          )

        }

      } finally {

        if (!controller.signal.aborted) {
          setLoading(false)
        }

      }
    }

    loadDocuments()

    return () => controller.abort()

  }, [request])


  function refreshDocuments(page: number) {

    setLoading(true)
    setError(null)

    setRequest({ page })
  }


  function handleDocumentUploaded() {

    // Return to the first page so the newly uploaded
    // document is immediately visible.
    refreshDocuments(0)
  }


  const hasNextPage = documents.length > PAGE_SIZE

  const visibleDocuments = documents.slice(0, PAGE_SIZE)


  return (
    <section className="mt-8 space-y-5">

      <div>
        <h2 className="text-2xl font-semibold text-slate-900">
          Knowledge Base
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Manage company policies and operational documents.
        </p>
      </div>


      <DocumentUploadForm
        onUploaded={handleDocumentUploaded}
      />


      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        <div className="flex items-center justify-between border-b border-slate-200 p-5">

          <h3 className="font-semibold text-slate-900">
            Uploaded documents
          </h3>

          <button
            type="button"
            disabled={loading}
            onClick={() => refreshDocuments(request.page)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50"
          >
            Refresh
          </button>

        </div>


        {loading && (
          <p className="p-6 text-sm text-slate-500">
            Loading documents...
          </p>
        )}


        {!loading && error && (
          <p role="alert" className="p-6 text-sm text-red-700">
            {error}
          </p>
        )}


        {!loading && !error && (
          <>

            {visibleDocuments.length === 0 ? (

              <p className="p-10 text-center text-sm text-slate-500">
                No documents found.
              </p>

            ) : (

              <div className="overflow-x-auto">

                <table className="w-full text-left text-sm">

                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-4">ID</th>
                      <th className="p-4">Filename</th>
                      <th className="p-4">Type</th>
                      <th className="p-4">Size</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Uploaded</th>
                    </tr>
                  </thead>

                  <tbody>

                    {visibleDocuments.map((document) => (

                      <tr
                        key={document.id}
                        className="border-b border-slate-100 hover:bg-slate-50"
                      >

                        <td className="p-4 text-slate-500">
                          #{document.id}
                        </td>

                        <td className="p-4 font-medium text-slate-900">
                          {document.filename}

                          {/* Display the processing error beneath
                              the filename when ingestion fails. */}
                          {document.error_message && (
                            <p className="mt-1 text-xs font-normal text-red-600">
                              {document.error_message}
                            </p>
                          )}

                        </td>

                        <td className="p-4">
                          {document.file_type.toUpperCase()}
                        </td>

                        <td className="whitespace-nowrap p-4">

                          {/* Convert bytes to KiB and display
                              one decimal place. */}
                          {(document.size_bytes / 1024).toFixed(1)} KiB

                        </td>

                        <td className="p-4">

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[document.status]}`}
                          >
                            {document.status}
                          </span>

                        </td>

                        <td className="whitespace-nowrap p-4 text-slate-500">
                          {new Date(document.created_at).toLocaleDateString()}
                        </td>

                      </tr>
                    ))}

                  </tbody>
                </table>
              </div>
            )}


            <div className="flex items-center justify-between border-t border-slate-200 p-4">

              <p className="text-sm text-slate-500">
                Page {request.page + 1}
              </p>

              <div className="flex gap-2">

                <button
                  disabled={request.page === 0}
                  onClick={() => refreshDocuments(request.page - 1)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  disabled={!hasNextPage}
                  onClick={() => refreshDocuments(request.page + 1)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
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