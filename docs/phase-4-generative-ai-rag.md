# Phase 4 — Generative AI and RAG

## 1. Objective

Integrate a locally hosted large language model (LLM) into
RetailAssist AI so employees can ask questions and receive
answers grounded in company policies, with supporting citations.

Phase 3 established document ingestion, embedding generation,
vector storage and semantic retrieval. Phase 4 uses these
capabilities to generate natural-language answers.

## 2. AI Models

| Component | Technology | Purpose |
| --- | --- | --- |
| Model runtime | Ollama | Runs AI models locally |
| Embedding model | Qwen3-Embedding 0.6B | Converts text into vectors |
| Generative model | Qwen3.5 9B | Understands questions and generates answers |
| Vector database | PostgreSQL + pgvector | Stores and retrieves relevant document chunks |
| GPU | AMD Radeon RX 9070 XT | Accelerates AI inference |

An embedding model represents the meaning of text using numbers.
A generative model uses text and supplied context to produce
new natural-language responses.

Both models run locally through Ollama without paid API services.

## 3. Retrieval-Augmented Generation (RAG)

RAG combines information retrieval with text generation.

Instead of relying entirely on knowledge learned during model
training, the application retrieves relevant company documents
and provides them to the LLM as context.

This allows the model to answer questions using company-specific
information without additional model training.

```mermaid
flowchart TD
    A[Employee Question] --> B[Generate Query Embedding]
    B --> C[Similarity Search]
    D[(PostgreSQL + pgvector)] --> C
    C --> E[Relevant Document Chunks]
    A --> F[Construct Prompt]
    E --> F
    F --> G[Qwen3.5 via Ollama]
    G --> H[Answer with Citations]
```

If the retrieved information does not support an answer,
the assistant should acknowledge that insufficient information
is available rather than invent company policies.

## 4. Knowledge Base and Evaluation Dataset

The fictional Northstar Retail dataset contains:

- 18 policy documents across five departments.
- TXT, Markdown and text-based PDF documents.
- 38 evaluation questions.
- Expected answers and supporting source references.
- Answerable, multi-source and unanswerable questions.

Evaluation files remain separate from the searchable knowledge
base to prevent data leakage.

The initial documents are intentionally short to establish
a controlled retrieval and generation baseline.

Longer, multipage documents will be introduced in Phase 6
to evaluate chunk sizes, chunk overlap, retrieval limits
and similarity thresholds.

## 5. Implementation Progress

- [x] LLM configuration and client
- [x] Structured AI response schemas
- [x] Prompt construction
- [x] RAG service
- [ ] Assistant API endpoint
- [ ] AI Assistant frontend
- [ ] Automated testing
- [ ] Baseline RAG evaluation
- [ ] Final verification

## 6. Local LLM Integration

The generative language model communicates with the backend
through Ollama's `/api/chat` endpoint.

### Configuration

| Parameter | Value |
| --- | --- |
| Model | qwen3.5:9b |
| Temperature | 0.1 |
| Context window | 8192 tokens |
| Maximum output | 512 tokens |
| HTTP timeout | 120 seconds |
| Thinking output | Disabled |
| Streaming | Disabled |

Temperature controls the randomness of generated text.
A low temperature encourages consistent, focused responses.

The context window determines how much information the model
can process, including instructions, questions, retrieved
documents and generated responses.

Streaming is disabled so the backend receives and validates
a complete response before returning it.

### Implementation

| File | Responsibility |
| --- | --- |
| `app/config.py` | Centralized and validated AI configuration |
| `app/services/llm.py` | Ollama communication and response validation |
| `tests/test_llm.py` | Mocked LLM requests and error-handling tests |

```mermaid
flowchart LR
    A[Application Service] --> B[LLM Client]
    C[Configuration] --> B
    B --> D[Ollama API]
    D --> E[Qwen3.5]
    E --> F[Response Validation]
    F --> G[Generated Answer]
```

The LLM client is independent of the database and business
logic, allowing it to be reused by RAG and future AI agents.

### Verification

- 16 LLM unit tests passed.
- All 130 backend tests passed.
- Live response generation succeeded.
- Ollama reported 100% GPU processing.
- The RX 9070 XT supported the 8192-token context window.
- Ollama reported a loaded model size of 5.8 GB.

The language model can generate responses successfully.
Retrieval and document-grounded generation will be integrated
in subsequent steps.

## 7. Structured AI Outputs

LLMs normally generate unstructured text, which is easy for
humans to read but difficult for software to process reliably.

Structured outputs allow the application to specify the
expected response format using a JSON Schema.

### Response Structure

```json
{
  "status": "answered",
  "answer": "Customers have 30 days to return eligible products.",
  "citation_ids": [1]
}
```

| Field | Purpose |
| --- | --- |
| status | Indicates whether sufficient information was available |
| answer | Natural-language response generated by the LLM |
| citation_ids | Identifiers of supporting document passages |

The citation identifiers represent numbered passages supplied
to the model, rather than permanent database identifiers.

### Implementation

| File | Responsibility |
| --- | --- |
| `app/schemas/assistant.py` | Defines and validates AI response structure |
| `app/services/llm.py` | Requests and validates structured LLM outputs |
| `tests/test_assistant_schemas.py` | Tests response schema validation |
| `tests/test_llm.py` | Tests structured generation and error handling |

Pydantic's `model_json_schema()` converts a Python model into
a JSON Schema that describes its expected structure.

Ollama uses this schema to constrain the generated output.
Pydantic then parses and validates the returned JSON using
`model_validate_json()` which is a Pydantic method that:
1. Parses the JSON string.
2. Applies model_config.
3. Validates field types and constraints.
4. Executes validate_citations().
5. Returns a validated RAGAnswer instance.

The validated object can be accessed with individual attributes: 
```python
print(result.status)
print(result.answer)
print(result.citation_ids)
```


```mermaid
flowchart LR
    A[Pydantic Model] --> B[JSON Schema]
    B --> C[Ollama]
    C --> D[Generated JSON]
    D --> E[Pydantic Validation]
    E --> F[Validated Python Object]
```

The LLM client uses a generic response type, allowing it
to support different Pydantic models without duplicating
HTTP communication logic.

This will allow future features, such as ticket drafting,
to define their own structured response schemas.

### Validation Rules

- Only permitted response statuses are accepted.
- Answers cannot be empty.
- Citation identifiers must be positive integers.
- Duplicate citations are rejected.
- Answered responses require at least one citation.
- Insufficient-information responses cannot include citations.
- Unexpected fields and incorrect data types are rejected.

Structural validation does not guarantee factual accuracy.
The RAG service must also verify that cited sources exist,
and evaluation must assess whether they support the answer.

### Verification

- 16 additional automated tests passed.
- All 146 backend tests passed in 1.05 seconds.
- Live structured generation using Qwen3.5 succeeded.
- The model correctly answered a manually supplied policy
  question and returned its source identifier.

  ## 8. Prompt Engineering

Prompt engineering involves designing instructions and context
that guide the language model toward the desired behaviour.

The prompt builder (`app/services/prompts.py`) separates
assistant instructions from employee questions and retrieved
document passages.

| Component | Purpose |
| --- | --- |
| System prompt | Defines assistant behaviour and restrictions |
| Retrieved context | Supplies relevant company policy passages |
| User question | Specifies the information requested |
| Source identifiers | Allow the model to reference supporting passages |

```mermaid
flowchart TD
    A[System Instructions] --> D[Prompt Builder]
    B[Policy Passages] --> D
    C[Employee Question] --> D
    D --> E[Conversation Messages]
    E --> F[LLM Client]
    F --> G[Qwen3.5]
    G --> H[Validated Structured Answer]
```

Retrieved passages receive temporary sequential identifiers
starting at 1. These identifiers allow the model to cite
sources without needing knowledge of database identifiers.

### Grounding Instructions

The model is instructed to:

- Answer using only the supplied policy information.
- Avoid inventing policies or procedures.
- Provide concise answers with supporting citations.
- Acknowledge when insufficient information is available.

Grounding means supporting generated answers with supplied
evidence rather than relying entirely on the model's
existing knowledge.

### Prompt Injection

Prompt injection occurs when untrusted input attempts to
override the instructions given to an AI model.

System instructions are kept separate from employee questions
and document content to help mitigate this risk.

Prompt instructions alone cannot guarantee protection.
Backend validation and restricted AI capabilities provide
additional safeguards.

### Verification

| Scenario | Status | Citations | Result |
| --- | --- | --- | --- |
| Single-source question | answered | [1] | Passed |
| Multi-source question | answered | [1, 2] | Passed |
| Unanswerable question | insufficient_information | [] | Passed |

- 9 prompt construction unit tests passed.
- All 155 backend tests passed.
- Live generation succeeded in all three controlled scenarios.

These tests used manually supplied passages. The next step
connects the PostgreSQL knowledge base to the generation pipeline.

**Status:** Passed.

## 9. RAG Service

The RAG service (`app/services/rag.py`) connects semantic
retrieval, prompt construction, structured generation and
citation resolution into a complete question-answering pipeline.

### Architecture

```mermaid
flowchart TD
    A[Employee Question] --> B[RAG Service]
    B --> C[Knowledge Search]
    C --> D[Embedding Model]
    D --> E[pgvector Similarity Search]
    F[(PostgreSQL)] --> E
    E --> G[Retrieved Passages]
    G --> H[Prompt Builder]
    A --> H
    H --> I[Local LLM]
    I --> J[Structured Response Validation]
    J --> K[Citation Resolution]
    K --> L[Final Answer with Sources]
```

### Retrieval Configuration

| Setting | Value |
| --- | --- |
| Retrieval limit | 5 chunks |
| Minimum similarity | None |
| Ranking method | Cosine similarity |
| Searchable documents | Ready only |
| Embedding model | qwen3-embedding:0.6b |
| Generative model | qwen3.5:9b |

The initial configuration establishes a retrieval baseline.
Chunk sizes, overlap, retrieval limits and similarity
thresholds will be evaluated in Phase 6.

### Citation Resolution

Retrieved passages receive temporary source identifiers
starting at 1.

The LLM returns the identifiers of supporting passages,
which the backend maps to actual database records.

```mermaid
flowchart LR
    A[Retrieved Chunks] --> B[Assign Source IDs]
    B --> C[LLM]
    C --> D[Generated Citation IDs]
    D --> E[Validate and Resolve IDs]
    E --> F[Actual Document Metadata]
```

| Schema | Responsibility |
| --- | --- |
| RAGAnswer | Structured output generated by the LLM |
| RAGCitation | Resolved document and passage information |
| RAGResponse | Final application answer with citations |

Citation metadata includes document IDs, chunk IDs, filenames,
page numbers, supporting content and similarity scores.

Metadata comes from PostgreSQL rather than the language model,
preventing invented document identifiers and page numbers.

Unknown citation identifiers are rejected.

Valid citations do not guarantee factual accuracy. The cited
passages must also support the generated answer.

### Insufficient Information

When no passages are retrieved, the service returns an
insufficient-information response without contacting the LLM.

When retrieved passages cannot answer the question, the model
can return an insufficient-information status.

Both situations produce a consistent fallback message without
unsupported citations.

### Error Handling

Infrastructure failures are distinguished from missing policy
information.

| Exception | Responsibility |
| --- | --- |
| EmbeddingError | Embedding generation failures |
| EmbeddingUnavailableError | Unreachable or unresponsive embedding service |
| LLMError | Language model generation failures |
| LLMUnavailableError | Unreachable or unresponsive generation service |
| RAGError | Invalid citation references |

Specific exception subclasses allow unavailable AI services
to be handled differently from malformed responses.

Original exceptions are preserved for developer debugging,
while employees receive understandable error messages.

An unavailable AI service must not be mistaken for missing
information in the knowledge base.

### Verification

| Scenario | Result |
| --- | --- |
| Single-source policy question | Passed |
| Password reset question | Retrieved correct policy; minor wording overgeneralization |
| Multi-source question | Passed |
| PDF page citations | Passed |
| Insufficient-information response | Passed |
| Unknown citation rejection | Passed |
| PostgreSQL retrieval integration | Passed |
| Ollama connection failure handling | Passed |

Observed retrieval similarity scores:

| Question | Source | Similarity |
| --- | --- | ---: |
| Return period | return-policy.txt | 0.7402 |
| Password reset | password-policy.txt | 0.7680 |
| Returns and refunds | return-policy.txt | 0.6423 |
| Returns and refunds | refund-exchange-procedure.pdf | 0.6331 |

Similarity scores indicate semantic relevance rather than
confidence or factual correctness.

These observations represent initial smoke tests, not a
comprehensive evaluation of RAG accuracy.

### Automated Testing

- 8 RAG orchestration unit tests.
- 1 additional PostgreSQL integration test.
- 2 additional Ollama connection failure test cases.
- All 166 backend tests passed in 1.06 seconds.
- Automated tests passed with Ollama closed.
- Live RAG generation succeeded using the actual knowledge base.

**Status:** Passed.

## 10. Assistant REST API

The assistant router (`app/api/assistant.py`) exposes the RAG
service through an HTTP endpoint.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/assistant/message` | Generate a grounded answer with citations |

The `AssistantRequest` schema validates employee messages,
rejecting empty messages, incorrect data types, unexpected
fields and messages exceeding 500 characters.

The endpoint uses dependency injection to obtain a database
session and delegates question answering to the RAG service.

```mermaid
flowchart LR
    A[React Frontend] --> B[Assistant API]
    B --> C[Request Validation]
    C --> D[RAG Service]
    D --> E[RAGResponse]
    E --> A
```

### HTTP Error Handling

| Status | Purpose |
| --- | --- |
| 200 | Answer generated or insufficient information |
| 422 | Invalid employee message |
| 502 | AI response generation or validation failure |
| 503 | AI service unavailable or timed out |
| 500 | Internal server failure |

Technical errors are retained in backend logs while employees
receive understandable error messages.

### Verification

- 15 assistant API integration tests passed.
- All 181 backend tests passed.
- Successful grounded answers and multi-source citations.
- Correct insufficient-information responses.
- Helpful HTTP 503 response when Ollama is unavailable.
- Invalid requests rejected with HTTP 422.

All five manual Swagger verification scenarios passed.

**Status:** Passed.

## 11. AI Assistant Frontend

The AI Assistant provides a conversational interface for
asking questions about company policies and procedures.

### Component Architecture

| File | Responsibility |
| --- | --- |
| `types/assistant.ts` | Defines TypeScript request, response and message types |
| `api/assistant.ts` | Communicates with the assistant REST API |
| `AssistantPage.tsx` | Manages conversation state and user interactions |
| `CitationList.tsx` | Displays expandable supporting document passages |
| `App.tsx` | Provides navigation between all three application screens |

```mermaid
flowchart TD
    A[Employee Question] --> B[AssistantPage]
    B --> C[Assistant API Client]
    C --> D[FastAPI]
    D --> E[RAG Service]
    E --> F[Answer and Citations]
    F --> G[Update React State]
    G --> H[Display Answer]
    G --> I[CitationList]
```

### Functionality

- Conversational question-and-answer interface.
- Expandable citations containing filenames, page numbers,
  passage content and similarity scores.
- Loading indicators and prevention of overlapping submissions.
- Message validation and a 500-character limit.
- Insufficient-information indicators.
- User-friendly API and AI service error messages.
- Clear conversation functionality.

The frontend uses asynchronous HTTP requests so the interface
remains responsive while the backend generates answers.

Conversation history is stored temporarily in React state.
Each question is processed independently by the backend.
Navigating away or refreshing clears the conversation.

### Verification

- All three application screens are functional.
- Single-source and multi-source questions verified.
- Semantic retrieval and scenario-based questions verified.
- Insufficient-information handling verified.
- TypeScript production build passed.
- ESLint checks passed.
- Existing ticket and knowledge base functionality preserved.

**Status:** Passed.

## Frontend Design and Usability Improvements

The frontend was refined to improve the employee experience when
interacting with RetailAssist AI.

### Assistant Interface

- The AI Assistant is now the default page.
- The conversation area scrolls independently while the message
  input remains at the bottom.
- The conversation automatically scrolls to the latest message.
- Conversations and unfinished messages are preserved when
  navigating between application screens.

React normally resets a component's local state when it is
unmounted. Keeping `AssistantPage` mounted but hidden during
navigation prevents the conversation from being lost.

Conversation history is currently stored in React state and
is not preserved after a browser refresh.

### Dark Mode

A global light/dark mode toggle was implemented across all
three application screens.

- React state manages the selected theme.
- `useEffect` adds or removes the `dark` class on the root HTML element.
- Tailwind's `dark:` modifier applies alternative colours.
- Browser `localStorage` saves the theme preference across sessions.

```mermaid
flowchart LR
    A[Theme Toggle] --> B[React State]
    B --> C[useEffect]
    C --> D[HTML Dark Class]
    C --> E[localStorage]
    D --> F[Tailwind Dark Styles]
```

Dark mode supports forms, tables, conversations, citations,
document previews, status badges and error messages.

### Verification

| Test | Result |
| --- | --- |
| Default Assistant page | Passed |
| Independent conversation scrolling | Passed |
| Fixed message input | Passed |
| Conversation preservation during navigation | Passed |
| Global dark mode | Passed |
| Theme preference persistence | Passed |
| Frontend production build | Passed |
| ESLint checks | Passed |