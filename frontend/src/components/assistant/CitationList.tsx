/**
 * Displays the supporting document citations for an AI-generated answer.
 *
 * - Receives retrieved sources from its parent component through props.
 * - Displays source identifiers, filenames, page numbers and similarity scores.
 * - Provides expandable sections for viewing the original document passages.
 * - Renders nothing when no citations are available.
 *
 * Connects the backend's RAG citations to the chat interface,
 * allowing employees to review the evidence behind AI-generated answers.
 *
 * Uses native HTML details and summary elements to manage expandable
 * content without requiring additional React state.
 */

import type { RAGCitation } from "../../types/assistant"


// Props define the information this component receives
// from its parent component.
interface CitationListProps {
  citations: RAGCitation[]
}


export default function CitationList({
  citations,
}: CitationListProps) {

  // Return null when there are no citations.
  // React will not render anything for this component.
  if (citations.length === 0) {
    return null
  }

  return (
    <section className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">

      <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
        Supporting sources ({citations.length})
      </h3>

      <div className="space-y-2">

        {citations.map((citation) => (

          // details and summary are native HTML elements that
          // provide expandable content without additional React state.
          <details
            key={citation.source_id}
            className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
          >

            <summary className="cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-300">

              [{citation.source_id}] {citation.filename}

            </summary>

            <div className="mt-3 space-y-2">

              <p className="text-xs text-slate-500 dark:text-slate-400">

                {/* PDF documents may have page numbers.
                    TXT and Markdown documents do not. */}
                {citation.page_number !== null && (
                  <>Page {citation.page_number} · </>
                )}

                {/* Database chunk indexes start at zero.
                    Add one for human-readable display. */}
                Chunk {citation.chunk_index + 1}

              </p>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Similarity: {citation.similarity.toFixed(4)}
              </p>

              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {citation.content}
              </p>

            </div>

          </details>

        ))}

      </div>

    </section>
  )
}