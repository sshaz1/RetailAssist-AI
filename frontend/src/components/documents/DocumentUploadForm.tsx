/**
 * Allows employees to upload Knowledge Base documents.
 *
 * Responsibilities:
 * - Allow employees to select PDF, TXT and Markdown files.
 * - Validate the selected file's size before submission.
 * - Submit the document to the backend.
 * - Manage upload progress and error messages.
 * - Notify KnowledgeBasePage after a successful upload.
 *
 * KnowledgeBasePage.tsx renders this component and passes an
 * onUploaded callback. Once a document is successfully uploaded,
 * this callback refreshes the document list and resets semantic
 * search results.
 *
 * Application flow:
 *
 * KnowledgeBasePage
 *     → DocumentUploadForm
 *     → api/documents.ts (uploadDocument)
 *     → FastAPI
 *     → Text extraction and chunking
 *     → Ollama embedding generation
 *     → PostgreSQL + pgvector
 *
 * The frontend handles file selection and submission, while the
 * backend performs document validation, processing and storage.
 */


// useState manages the selected file, upload state and errors.
// useRef provides direct access to the browser's file input element.
import { useState, useRef } from "react"

// Import the TypeScript type describing a React form submission event.
import type { SubmitEvent } from "react"

// Import the API function responsible for sending files to FastAPI.
import { uploadDocument } from "../../api/documents"

// Import the type describing the document record returned by the backend.
import type { KnowledgeDocument } from "../../types/document"


// Define the maximum permitted file size in bytes.
// One MiB equals 1024 × 1024 bytes.
const MAX_FILE_SIZE = 10 * 1024 * 1024


// Define the props received from KnowledgeBasePage.
//
// onUploaded is a callback that accepts the uploaded document
// and returns no useful value (void).
interface DocumentUploadFormProps {
  onUploaded: (document: KnowledgeDocument) => void
}


// Export the component so KnowledgeBasePage can render it.
// Object destructuring extracts onUploaded from the props object.
export default function DocumentUploadForm({
  onUploaded,
}: DocumentUploadFormProps) {

  // Store the selected file using JavaScript's built-in File type.
  // A File object contains its contents and metadata such as
  // filename, size and media type.
  // null means that no file is currently selected.
  const [file, setFile] = useState<File | null>(null)

  // Track whether an upload request is currently processing.
  const [uploading, setUploading] = useState(false)

  // Store an error message, or null when no error exists.
  const [error, setError] = useState<string | null>(null)


  // useRef creates a persistent reference to the HTML input element.
  //
  // Unlike useState, changing a ref does not trigger a re-render.
  // We use it to clear the browser's file input after uploading,
  // because resetting React's file state alone does not clear it.
  const inputRef = useRef<HTMLInputElement>(null)


  /**
   * Validate and upload the selected document.
   * Runs when the employee submits the upload form.
   */
  async function handleSubmit(
    event: SubmitEvent<HTMLFormElement>,
  ) {

    // Prevent the browser's default form submission behaviour,
    // which could reload or navigate away from the current page.
    event.preventDefault()

    // Exit if no file was selected or an upload is already running.
    // || is the logical OR operator.
    if (!file || uploading) {
      return
    }

    // Clear any error from a previous upload attempt.
    setError(null)

    // Check the file's size in bytes before sending it to the backend.
    // Backend validation remains necessary because frontend checks
    // can be bypassed.
    if (file.size > MAX_FILE_SIZE) {
      setError("The file exceeds the 10 MiB size limit.")
      return
    }

    // Disable the form controls and display processing feedback.
    setUploading(true)

    try {

      // Pass the selected File object to api/documents.ts.
      //
      // uploadDocument handles the HTTP upload request to FastAPI.
      // await waits for the asynchronous operation to complete
      // without blocking the browser's interface.
      //
      // The backend processes the document, extracts its text,
      // generates embeddings and returns a document record.
      const document = await uploadDocument(file)

      // Clear the selected file from React state after success.
      setFile(null)

      // ref.current contains the actual HTML input element.
      // Check that the element exists before accessing its value.
      //
      // Setting its value to an empty string clears the selected
      // file from the browser's file picker.
      if (inputRef.current) {
        inputRef.current.value = ""
      }

      // Notify KnowledgeBasePage that the upload succeeded.
      //
      // The parent receives the document and can refresh its list
      // and reset KnowledgeSearch to remove outdated search results.
      onUploaded(document)

    } catch (err) {

      // Handle failures such as invalid documents, duplicate uploads,
      // network errors or backend processing failures reported by the API.
      //
      // instanceof checks whether err is an Error object.
      // Otherwise, use a fallback message.
      setError(
        err instanceof Error
          ? err.message
          : "Unable to upload document.",
      )

    } finally {

      // Re-enable the upload controls regardless of whether
      // the request succeeded or failed.
      setUploading(false)
    }
  }


  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">

      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
        Upload document
      </h3>

      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
        Supported formats: PDF, TXT and Markdown. Maximum size: 10 MiB.
      </p>

      {/* Execute handleSubmit when the employee submits the form.
          Passing the function without parentheses allows React
          to execute it when the submission event occurs. */}
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">

        <label className="block">

          <span className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Select document
          </span>

          <input

            // Connect inputRef to this HTML element so the
            // submission handler can clear it after uploading.
            ref={inputRef}

            // Open the operating system's file selection dialog.
            type="file"

            // Suggest only the supported file extensions.
            // accept is a file-picker hint, not actual validation.
            // FastAPI still validates the uploaded file.
            accept=".pdf,.txt,.md"

            // Prevent changing the selected file during an upload.
            disabled={uploading}

            onChange={(event) => {

              // event.target.files contains the selected files.
              // [0] retrieves the first file.
              //
              // ?. safely accesses the first element if files exists.
              // ?? falls back to null if no file was selected.
              //
              // Store the selected File object in React state.
              setFile(event.target.files?.[0] ?? null)

              // Clear previous errors when the selection changes.
              setError(null)
            }}

            // Tailwind's file: prefix styles the native file picker button.
            className="block w-full rounded-lg border border-slate-300 p-3 text-sm file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-blue-700 dark:border-slate-600 dark:file:bg-blue-950 dark:file:text-blue-300 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
          />

        </label>


        {/* Display an error message only when one exists.
            role="alert" helps screen readers announce the error. */}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
          >
            {error}
          </p>
        )}


        <button
          type="submit"

          // Prevent submission if no file is selected or
          // another upload is already processing.
          disabled={!file || uploading}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >

          {/* Use a ternary operator to change the button's label
              depending on the current upload state. */}
          {uploading ? "Processing document..." : "Upload document"}
        </button>


        {/* Display processing feedback while waiting for the backend.
            Text extraction and embedding generation occur locally
            on the backend, not inside this React component. */}
        {uploading && (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Extracting text and generating embeddings locally.
          </p>
        )}

      </form>
    </section>
  )
}