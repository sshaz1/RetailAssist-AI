/**
 * Manages the AI Assistant screen and its conversation interface.
 *
 * - Stores employee messages, AI responses and input values in React state.
 * - Handles message submission, loading states and API errors.
 * - Displays AI-generated answers and insufficient-information indicators.
 * - Delegates supporting source display to the CitationList component.
 * - Allows employees to clear the current conversation.
 *
 * Serves as the central coordinator of the Assistant frontend.
 * App.tsx renders this page, while api/assistant.ts communicates
 * with FastAPI and types/assistant.ts defines the exchanged data.
 *
 * Each submitted question travels through the backend's RAG pipeline.
 * The resulting answer and resolved citations are returned to this
 * page, stored in state and rendered in the conversation interface.
 *
 * Conversation history is currently stored locally in React state.
 * Only the current question is sent to the backend, not the entire
 * conversation history.
 */

import { useEffect, useRef, useState } from "react"
import type { SubmitEvent } from "react"

import { sendMessage } from "../api/assistant"

import CitationList from "../components/assistant/CitationList"

import type { ChatMessage } from "../types/assistant"


// Match the backend's AssistantRequest character limit.
const MAX_MESSAGE_LENGTH = 500

// Defines the props received from App.tsx.
interface AssistantPageProps {
  isActive: boolean
}

// Destructure isActive from the received props.
export default function AssistantPage({isActive,}: AssistantPageProps) {

  // Store the current conversation in React state.
  // Updating this array causes React to render new messages.
  const [messages, setMessages] = useState<ChatMessage[]>([])

  // Store the text currently entered into the input field.
  const [input, setInput] = useState("")

  // Track whether an assistant request is being processed.
  const [isSending, setIsSending] = useState(false)

  // Store a user-friendly error message when a request fails.
  const [error, setError] = useState<string | null>(null)

  // Store a reference to the conversation's HTML element.
// Unlike useState, useRef does not trigger a re-render
// when its stored value changes.
const conversationRef = useRef<HTMLDivElement>(null)


// Automatically scroll to the latest message whenever
// the conversation changes or the assistant becomes visible.
useEffect(() => {

  if (!isActive) {
    return
  }

  const conversation = conversationRef.current

  if (conversation) {

    // scrollHeight represents the total height of the content,
    // including portions that are currently outside the visible area.
    //
    // Setting scrollTop to scrollHeight moves the scroll position
    // to the bottom of the conversation.
    conversation.scrollTop = conversation.scrollHeight

  }

}, [messages, isSending, isActive, error])


  async function handleSubmit(
    event: SubmitEvent<HTMLFormElement>,
  ) {

    // Prevent the browser's default form submission behaviour,
    // which would otherwise reload the page.
    event.preventDefault()

    const question = input.trim()

    // Reject blank messages and prevent overlapping requests.
    if (!question || isSending) {
      return
    }

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: question,
    }

    // The functional state update receives the most recent
    // message array and creates a new array with the new message.
    //
    // The spread operator (...) copies existing entries.
    // React state should not be modified directly using push().
    setMessages((previous) => [
      ...previous,
      userMessage,
    ])

    setInput("")
    setError(null)
    setIsSending(true)

    try {

      // Wait for the backend to retrieve supporting policies
      // and generate a validated answer.
      const response = await sendMessage(question)

      const assistantMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        response,
      }

      setMessages((previous) => [
        ...previous,
        assistantMessage,
      ])

    } catch (err) {

      // JavaScript catch blocks can receive values of any type.
      // instanceof checks whether err is a standard Error object.
      setError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred.",
      )

    } finally {

      // finally executes whether the request succeeds or fails,
      // ensuring the input controls are re-enabled.
      setIsSending(false)

    }

  }


  function clearConversation() {

    setMessages([])
    setInput("")
    setError(null)

  }


  return (
    <section className="flex min-h-0 flex-1 flex-col gap-5 pt-8">

      {/* Page heading and conversation controls. */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">

        <div>

          <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            AI Assistant
          </h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ask questions about company policies and procedures.
          </p>

        </div>

        <button
          type="button"
          onClick={clearConversation}
          disabled={isSending || messages.length === 0}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          Clear conversation
        </button>

      </div>


      {/* Main conversation panel. */}
      {/* Allow the conversation panel to occupy the remaining
    vertical space without expanding beyond the viewport. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">

        {/* role="log" identifies a collection of sequential
            messages for assistive technologies. */}
        <div
          ref={conversationRef}
          role="log"
          aria-label="Assistant conversation"

          // Grow to fill available space and scroll vertically
          // when messages exceed the available height.
          className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6"
        >

          {/* Display an introductory message when the
              conversation has no messages. */}
          {messages.length === 0 && (

            <div className="py-16 text-center">

              <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                How can I help you?
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Ask about returns, refunds, technical support
                or other company policies.
              </p>

            </div>

          )}


          {/* map converts stored messages into React elements.
              The unique key helps React identify each message. */}
          {messages.map((message) => (

            message.role === "user" ? (

              // Employee messages are aligned to the right.
              <div
                key={message.id}
                className="flex justify-end"
              >

                <div className="max-w-[85%] rounded-xl bg-slate-900 px-4 py-3 text-white dark:bg-blue-700">

                  <p className="mb-1 text-xs font-medium text-slate-300 dark:text-blue-100">
                    You
                  </p>

                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {message.content}
                  </p>

                </div>

              </div>

            ) : (

              // Assistant messages are aligned to the left.
              <div
                key={message.id}
                className="flex justify-start"
              >

                <div className="max-w-[90%] rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">

                  <p className="mb-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    RetailAssist AI
                  </p>

                  {/* Display a separate status indicator when
                      supporting policy information is unavailable. */}
                  {message.response.status ===
                    "insufficient_information" && (

                    <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                      Insufficient policy information
                    </p>

                  )}

                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                    {message.response.answer}
                  </p>

                  {/* Pass the resolved source data to the
                      reusable citation component. */}
                  <CitationList
                    citations={message.response.citations}
                  />

                </div>

              </div>

            )

          ))}


          {/* Display request progress while Ollama generates
              the response. */}
          {isSending && (

            <div
              role="status"
              className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400"
            >

              {/* animate-spin applies Tailwind's rotation
                  animation to create a loading indicator. */}
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700 dark:border-slate-600 dark:border-t-slate-200" />

              Searching company policies and generating an answer...

            </div>

          )}

        </div>


        {/* Error messages are displayed separately from
            successful AI-generated responses. */}
        {error && (

          <div
            role="alert"
            className="mx-6 mb-4 shrink-0 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
          >
            {error}
          </div>

        )}


        {/* Message input form. */}
        <form
          onSubmit={handleSubmit}

          // Prevent the form from shrinking as the conversation grows.
          className="shrink-0 space-y-3 border-t border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
        >

          <label
            htmlFor="assistant-message"
            className="text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Ask a question
          </label>

          {/* This is a controlled React input because its value
              is determined by the input state.

              Every change updates that state through setInput. */}
          <textarea
            id="assistant-message"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="How do I process a customer return?"
            maxLength={MAX_MESSAGE_LENGTH}
            disabled={isSending}
            rows={3}
            className="w-full resize-none rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 dark:border-slate-600 dark:focus:border-blue-400 dark:focus:ring-slate-700 dark:disabled:bg-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-400"
          />

          <div className="flex items-center justify-between gap-3">

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {input.length}/{MAX_MESSAGE_LENGTH} characters
            </p>

            <button
              type="submit"
              disabled={!input.trim() || isSending}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-700 dark:hover:bg-blue-600"
            >

              {isSending ? "Generating..." : "Send message"}

            </button>

          </div>

        </form>

      </div>

    </section>
  )
}