/**
 * Allows employees to upload knowledge base documents.
 *
 * Manages file selection, validation, submission state
 * and upload errors.
 */

import { useState, useRef } from "react"
import type { FormEvent } from "react"

import { uploadDocument } from "../../api/documents"
import type { KnowledgeDocument } from "../../types/document"


const MAX_FILE_SIZE = 10 * 1024 * 1024


interface DocumentUploadFormProps {
  onUploaded: (document: KnowledgeDocument) => void
}


export default function DocumentUploadForm({
  onUploaded,
}: DocumentUploadFormProps) {

  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)


  // useRef gives us access to the actual HTML input element.
  // This is necessary to clear the selected file after uploading.
  const inputRef = useRef<HTMLInputElement>(null)


  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {

    event.preventDefault()

    if (!file || uploading) {
      return
    }

    setError(null)

    if (file.size > MAX_FILE_SIZE) {
      setError("The file exceeds the 10 MiB size limit.")
      return
    }

    setUploading(true)

    try {

      const document = await uploadDocument(file)

      setFile(null)

      // Clear the browser's file input.
      if (inputRef.current) {
        inputRef.current.value = ""
      }

      // Notify the parent so it can refresh the document list.
      onUploaded(document)

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload document.",
      )

    } finally {
      setUploading(false)
    }
  }


  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">

      <h3 className="text-lg font-semibold text-slate-900">
        Upload document
      </h3>

      <p className="mt-1 text-sm text-slate-500">
        Supported formats: PDF, TXT and Markdown. Maximum size: 10 MiB.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">

        <label className="block">

          <span className="mb-2 block text-sm font-medium text-slate-700">
            Select document
          </span>

          <input
            ref={inputRef}
            type="file"

            // Restrict the formats suggested by the file picker.
            // The backend still performs actual file validation.
            accept=".pdf,.txt,.md"

            disabled={uploading}

            onChange={(event) => {

              // files contains the files selected by the employee.
              // [0] retrieves the first selected file.
              setFile(event.target.files?.[0] ?? null)

              setError(null)
            }}

            className="block w-full rounded-lg border border-slate-300 p-3 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-700"
          />

        </label>


        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}


        <button
          type="submit"
          disabled={!file || uploading}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {uploading ? "Processing document..." : "Upload document"}
        </button>


        {uploading && (
          <p className="text-sm text-slate-500">
            Extracting text and generating embeddings locally.
          </p>
        )}

      </form>
    </section>
  )
}