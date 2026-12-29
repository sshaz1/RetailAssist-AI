# Phase 4 — Generative AI and RAG

## 1. Objective

Integrate a local large language model (LLM) into RetailAssist AI so employees
can ask questions and receive answers grounded in company policies, with
supporting citations.

Phase 3 established document ingestion, embeddings, vector storage and semantic
search. Phase 4 connects these capabilities to AI-generated answers.

## 2. Models and Technology

| Component | Technology | Purpose |
| --- | --- | --- |
| Model runtime | Ollama | Runs AI models locally |
| Embedding model | `qwen3-embedding:0.6b` | Converts text into numerical vectors |
| Generative model | `qwen3.5:9b` | Generates natural-language answers |
| Database | PostgreSQL + pgvector | Stores documents and performs vector similarity searches |
| GPU | AMD Radeon RX 9070 XT | Accelerates model inference |

An embedding model represents the meaning of text numerically so related
passages can be found using similarity search. A generative model uses
instructions and context to produce readable answers.

Both models run locally through Ollama without paid API services or additional
model training.

## 3. Retrieval-Augmented Generation (RAG)

RAG combines information retrieval with text generation. Instead of relying
entirely on knowledge learned during training, the LLM receives relevant
company policy passages as context for each question.

```mermaid
flowchart TD
    A[Employee Question] --> B[Generate Query Embedding]
    B --> C[Cosine Similarity Search]
    D[(PostgreSQL + pgvector)] --> C
    C --> E[Retrieved Document Chunks]
    A --> F[Construct Prompt]
    E --> F
    F --> G[Qwen3.5 via Ollama]
    G --> H[Validate Structured Response]
    H --> I[Resolve Citations]
    I --> J[Final Answer with Sources]
```

This allows the assistant to answer company-specific questions without retraining
the model. If the available passages cannot support an answer, the assistant
should acknowledge insufficient information rather than invent a policy.

### Knowledge Base and Evaluation Dataset

The fictional Northstar Retail dataset contains:

- 18 policy documents across five departments in TXT, Markdown and PDF formats.
- 38 evaluation questions with expected answers and supporting sources.
- Single-source, multi-source and unanswerable questions.

Evaluation questions and expected answers are kept outside the searchable
knowledge base so they cannot influence retrieval directly.

The initial documents are intentionally short. Phase 6 will introduce longer,
multipage manuals and evaluate chunk size, overlap, retrieval limits and
similarity thresholds, using the evaluation dataset to measure retrieval and
answer quality.

## 4. Local LLM Integration

The backend communicates with the generative model through Ollama's
`/api/chat` endpoint.

### Configuration

| Setting | Value | Purpose |
| --- | --- | --- |
| Model | `qwen3.5:9b` | Generates answers |
| Temperature | 0.1 | Low randomness for focused responses |
| Context window | 8192 tokens | Capacity for instructions, question, context and output |
| Maximum output | 512 tokens | Limits generated response length |
| HTTP timeout | 120 seconds | Limits the wait for an AI response |
| Thinking | Disabled | Disables the model's optional thinking mode |
| Streaming | Disabled | Returns a complete response for validation |

Tokens are units of text processed by a model. The context window limits how
much text it can process in one request.

| File | Responsibility |
| --- | --- |
| `app/config.py` | Centralized AI configuration |
| `app/services/llm.py` | Ollama requests and response validation |
| `tests/test_llm.py` | Mocked requests and error-handling tests |

```mermaid
flowchart LR
    A[Application Service] --> B[LLM Client]
    C[Configuration] --> B
    B --> D[Ollama API]
    D --> E[Qwen3.5]
    E --> F[Response Validation]
```

The LLM client is independent of database operations and business logic, so it
can be reused by RAG and future AI agents.

Live generation succeeded with Ollama reporting 100% GPU processing, an
8192-token context window and a loaded model size of 5.8 GB.

## 5. Structured AI Outputs

LLMs normally return text that is easy for humans to read but difficult for
software to process reliably. Structured outputs constrain the response to
a predefined JSON format.

```json
{
  "status": "answered",
  "answer": "Customers have 30 days to return eligible products.",
  "citation_ids": [1]
}
```

| Field | Purpose |
| --- | --- |
| `status` | Indicates whether the question could be answered |
| `answer` | Generated natural-language response |
| `citation_ids` | Temporary identifiers of supporting passages |

Pydantic schemas in `app/schemas/assistant.py` define the required structure.

- `model_json_schema()` generates a JSON Schema that Ollama uses to constrain
  the response.
- `model_validate_json()` parses the returned JSON, validates fields and
  runs custom validation rules before producing a Python object.

```mermaid
flowchart LR
    A[Pydantic Model] --> B[JSON Schema]
    B --> C[Ollama]
    C --> D[Generated JSON]
    D --> E[Pydantic Validation]
    E --> F[Validated Python Object]
```

The LLM client accepts different response schemas, allowing future features
such as ticket drafting to reuse the same HTTP communication logic.

### Validation Rules

- Valid status: `answered` or `insufficient_information`.
- Non-empty answer and valid field types; unexpected fields are rejected.
- Citation IDs must be positive integers without duplicates.
- Answered responses require at least one citation.
- Insufficient-information responses must have no citations.

Structural validation ensures a response follows the expected format.
It does not establish factual accuracy.

## 6. Prompt Engineering

Prompt engineering involves designing instructions and context that guide a
language model's behaviour.

The prompt builder (`app/services/prompts.py`) combines:

| Component | Purpose |
| --- | --- |
| System instructions | Define assistant behaviour and restrictions |
| Retrieved passages | Provide relevant company policy information |
| Employee question | Specifies the requested information |
| Source IDs | Allow the model to cite supporting passages |

```mermaid
flowchart TD
    A[System Instructions] --> D[Prompt Builder]
    B[Numbered Policy Passages] --> D
    C[Employee Question] --> D
    D --> E[Messages for Ollama]
    E --> F[LLM Client]
    F --> G[Structured Answer]
```

The model is instructed to answer concisely using only the supplied policies,
cite supporting passages and acknowledge insufficient information when necessary.

**Grounding** means supporting a generated answer with supplied evidence rather
than relying only on the model's existing knowledge.

**Prompt injection** occurs when untrusted input attempts to override the
assistant's instructions. Separating system instructions, employee questions
and document content helps mitigate this risk, but does not eliminate it.
Backend validation and restricted capabilities provide additional safeguards.

## 7. RAG Service

The RAG service (`app/services/rag.py`) coordinates knowledge search, prompt
construction, structured generation and citation resolution.

### Retrieval Configuration

| Setting | Value |
| --- | --- |
| Retrieval limit | 5 chunks |
| Minimum similarity | None |
| Ranking method | Cosine similarity |
| Searchable documents | Ready only |

Without a minimum similarity threshold, even weakly related passages may be
retrieved if they rank among the top five. This is the initial configuration,
not an optimized retrieval strategy.

### Citation Resolution

Retrieved passages receive temporary sequential source IDs starting at 1.
The model returns the IDs it used, and the backend maps them to actual
document records.

```mermaid
flowchart LR
    A[Retrieved Chunks] --> B[Assign Temporary Source IDs]
    B --> C[LLM]
    C --> D[Returned Citation IDs]
    D --> E[Validate and Resolve IDs]
    E --> F[Actual Document Metadata]
```

For example, the model may return `citation_ids: [1, 2]` to cite the return
and refund policies. These numbers refer to passages supplied for that request,
not permanent database IDs.

| Schema | Responsibility |
| --- | --- |
| `RAGAnswer` | Structured answer returned by the LLM |
| `RAGCitation` | Resolved source and document metadata |
| `RAGResponse` | Final answer and resolved citations returned to the application |

Citation metadata includes the document ID, chunk ID, filename, chunk index,
page number (when available), supporting content and similarity score.

Metadata comes from retrieved database records, not the model. Unknown
citation IDs are rejected. A valid citation still does not guarantee that
the cited passage supports the answer.

### Insufficient Information

- If no passages are retrieved, return an insufficient-information response
  without calling the LLM.
- If passages are retrieved but do not answer the question, the LLM can return
  `insufficient_information`.
- Both cases return an explanatory message with no citations.

### Error Handling

AI infrastructure failures are distinguished from missing policy information.

| Exception | Purpose |
| --- | --- |
| `EmbeddingError` | Embedding generation or validation failure |
| `EmbeddingUnavailableError` | Embedding service unreachable or timed out |
| `LLMError` | Language model generation or validation failure |
| `LLMUnavailableError` | Generation service unreachable or timed out |
| `RAGError` | Invalid citation references |

Specific exception subclasses allow the API to distinguish unavailable
services from malformed responses. Original errors are retained for debugging,
while employees receive understandable messages, such as a reminder to start
Ollama if the local AI server cannot be reached.

## 8. Assistant REST API

The router (`app/api/assistant.py`) exposes the RAG service through
`POST /api/assistant/message`.

`AssistantRequest` validates employee messages, rejecting empty input,
invalid data types, unexpected fields and messages longer than 500 characters.

FastAPI uses dependency injection to supply a database session, allowing the
endpoint to delegate question answering to the RAG service.

| HTTP status | Meaning |
| --- | --- |
| 200 | Answered or insufficient information |
| 422 | Invalid request |
| 502 | AI generation or response validation failure |
| 503 | AI service unavailable or timed out |
| 500 | Internal server failure |

## 9. AI Assistant Frontend

The React frontend provides a conversational interface for asking questions
and inspecting supporting policy passages.

| File | Responsibility |
| --- | --- |
| `types/assistant.ts` | TypeScript request, response and message types |
| `api/assistant.ts` | Assistant REST API requests |
| `pages/AssistantPage.tsx` | Conversation state and user interactions |
| `components/assistant/CitationList.tsx` | Expandable source citations |
| `App.tsx` | Shared layout, navigation and theme |

```mermaid
flowchart TD
    A[Employee Question] --> B[AssistantPage]
    B --> C[Assistant API Client]
    C --> D[FastAPI Request Validation]
    D --> E[RAG Service]
    E --> F[Answer with Resolved Citations]
    F --> G[Update React State]
    G --> H[Display Answer]
    G --> I[CitationList]
```

### Functionality and Layout

- AI Assistant is the default screen.
- Expandable citations show filenames, page numbers, passages and similarity.
- Loading indicators and disabled submission during generation prevent overlapping requests.
- Input validation, 500-character limit and user-friendly error messages.
- Clear conversation and insufficient-information indicators.
- Independently scrolling conversation with automatic scrolling to the latest
  message and an input area anchored at the bottom.

Asynchronous API requests keep the interface responsive during generation.
The assistant remains mounted but hidden when navigating to other screens,
preserving conversation history, unfinished input and ongoing requests.

Conversation history is stored in React state and is lost on browser refresh.
Each backend request is processed independently; displaying previous messages
does not give the model conversational memory.

### Dark Mode

A global toggle supports light and dark themes across the Assistant, Tickets
and Knowledge Base screens, including forms, tables, citations and status badges.

- React state tracks the selected theme.
- `useEffect` toggles the `dark` class on the root HTML element.
- Tailwind's `dark:` variants apply alternative colours.
- `localStorage` preserves the theme preference across browser sessions.

```mermaid
flowchart LR
    A[Theme Toggle] --> B[React State]
    B --> C[useEffect]
    C --> D[HTML Dark Class]
    C --> E[localStorage]
    D --> F[Tailwind Dark Styles]
```

## 10. Testing and Verification

### Automated Test Progression

| Milestone | Total backend tests passed |
| --- | ---: |
| Local LLM client | 130 |
| Structured AI outputs | 146 |
| Prompt construction | 155 |
| RAG service and error handling | 166 |
| Assistant REST API | 181 |

Automated tests cover schema validation, mocked AI requests, prompt construction,
RAG orchestration, PostgreSQL integration, invalid citations, connection
failures and API responses. The RAG-stage test suite passed with Ollama closed,
so automated tests do not depend on live model generation.

### Live RAG Results

| Scenario | Result |
| --- | --- |
| Return period | Correct answer with return policy citation |
| Returns and refunds | Correct answer using both policies |
| Password reset | Correct source; minor wording overgeneralization |
| Paid vacation | Insufficient information; no citations |
| PDF citations | Correct page metadata |
| Ollama unavailable | Understandable service error |

Observed cosine similarity scores:

| Question | Source | Similarity |
| --- | --- | ---: |
| Return period | return-policy.txt | 0.7402 |
| Password reset | password-policy.txt | 0.7680 |
| Returns and refunds | return-policy.txt | 0.6423 |
| Returns and refunds | refund-exchange-procedure.pdf | 0.6331 |

Similarity measures how closely a passage relates to the question. It is not
a confidence score or a measure of answer correctness.

The password reset answer was slightly broader than the source policy:
the policy prohibits unauthorized administrative resets, not every possible
self-service reset. This demonstrates why answers must be evaluated against
their cited passages.

### Final Verification

| Check | Status |
| --- | --- |
| Local LLM and GPU acceleration | Passed |
| Structured output and citation validation | Passed |
| Live PostgreSQL-backed RAG | Passed |
| Assistant API — five Swagger scenarios | Passed |
| Backend automated tests — 181 passed | Passed |
| Frontend questions and citations | Passed |
| Chat layout and navigation state | Passed |
| Light/dark themes and saved preference | Passed |
| Frontend production build and ESLint | Passed |
| Existing ticket and knowledge base functionality | Passed |

## 11. Limitations and Future Evaluation

- Live checks are smoke tests, not a comprehensive measure of RAG accuracy.
- The full 38-question evaluation has not yet been reported.
- Retrieval limits, similarity thresholds and chunking require further evaluation.
- Valid citations and prompt instructions cannot guarantee correct answers or
  complete protection against prompt injection.
- Conversations are not persisted across page refreshes, and the backend has no
  conversational memory.

Formal RAG evaluation and retrieval tuning are planned for Phase 6.

## 12. Conclusion

**Phase 4: Complete.**

RetailAssist AI can now retrieve relevant company policies, generate grounded
answers locally and display validated source citations through a conversational
frontend with persistent theme preferences. Infrastructure failures and
insufficient policy information are handled separately.

Phase 5 will reuse these services to introduce LangGraph-based agents, tool
calling, ticket lookup and employee-approved ticket drafting.
