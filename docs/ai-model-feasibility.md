# Local AI Model Feasibility Testing

## 1. Objective

Verify that RetailAssist AI can run local models, retrieve retail policies and assist with support tickets without paid AI APIs or cloud infrastructure. All test policies and tickets are fictional.

## 2. Technology selection

| Component | Technology |
| --- | --- |
| Operating system | Windows 11 |
| GPU | AMD Radeon RX 9070 XT (16 GB VRAM) |
| Model runtime | Ollama 0.40.25 |
| Language model | Qwen3.5 9B |
| Embedding model | Qwen3 Embedding 0.6B |
| GPU acceleration | AMD ROCm 7.1 |
| Inference engine | llama.cpp |
| Database | PostgreSQL 17.11 + pgvector 1.0.0 |

### How local AI works

An AI **model** contains learned numerical parameters that enable tasks such as generating text or representing meaning.

- **Large language model (LLM):** Generates text, follows instructions and can request tools.
- **Embedding model:** Converts text into numerical vectors for similarity searches.
- **Ollama:** Downloads, manages and exposes AI models through a local API. Ollama is not itself an AI model.
- **Inference:** Using a previously trained model to perform a task. We are running models, not training them.
- **llama.cpp:** The inference engine that performs model computations, using ROCm to accelerate them on the AMD GPU.

Qwen3.5 9B has approximately nine billion parameters. **Quantization** stores values at reduced precision to save memory, potentially sacrificing accuracy. The downloaded language model occupies 6.6 GB; the embedding model is approximately 639 MB. The 9B model was selected as a balance between capability and GPU memory requirements.

Both models can run locally without per-request API charges. Hardware, electricity and internet access for downloads remain indirect costs.

## 3. Ollama installation and local API

After installing Ollama with the official Windows installer, verify its CLI and API:

```powershell
ollama --version
Invoke-RestMethod http://localhost:11434/api/version
```

Both commands returned version `0.40.25`.

An **API** lets software communicate. Our Python backend will request model responses from Ollama.

- `localhost`: The same computer.
- `11434`: Ollama's default port (the number identifying the service).
- `/api/version`: The endpoint that returns the server version.

Ollama's cloud setting and network exposure were disabled in the application. The following user-level environment variable was also set to prevent cloud inference:

```powershell
[Environment]::SetEnvironmentVariable("OLLAMA_NO_CLOUD", "1", "User")
```

Restart Ollama after changing its configuration. The server log confirmed:

```text
Ollama cloud disabled: true
```

Public local models do not require an Ollama subscription or account. Once downloaded, local inference does not require an internet connection.

**Status:** Passed.

## 4. Language model and GPU verification

Download, list and run the selected language model:

```powershell
ollama pull qwen3.5:9b
ollama list
ollama run qwen3.5:9b
```

Model ID `56671c2ab938` successfully explained retail return policies in three bullet points. Its **thinking mode** generates intermediate reasoning before an answer; later tests disabled this to reduce unnecessary generation.

### GPU acceleration

A GPU accelerates inference by performing many calculations in parallel. **VRAM** stores model parameters and intermediate computations on the GPU.

While the model is loaded, run:

```powershell
ollama ps
```

| Property | Observed result |
| --- | --- |
| Model allocation | 5.6 GB |
| Processor | 100% GPU |
| Context window | 4096 tokens |
| Runner | llamacpp |

`100% GPU` indicates that the model was fully allocated to GPU memory, not that GPU utilization is constantly at 100%. The reported allocation is not the total VRAM used by the system.

Confirm the specific GPU and acceleration library:

```powershell
Get-Content "$env:LOCALAPPDATA\Ollama\server.log" |
    Select-String "Vulkan|ROCm|9070|inference compute|cloud disabled" |
    Select-Object -Last 20
```

Ollama selected the dedicated RX 9070 XT (`gfx1201`) using ROCm 7.1. The integrated GPU was excluded. Vulkan, an alternative GPU acceleration backend, was not needed.

**Status:** Passed.

## 5. Inference performance

A **token** is a small unit of text, such as a word, part of a word or punctuation. A **context window** limits the amount of input and generated text the model can handle together.

- **Generation speed (TPS):** Output tokens generated per second.
- **Prompt processing speed:** Input tokens processed per second.
- **Latency:** Time taken to complete a request.
- **Warm inference:** The model is already loaded into memory. Cold inference includes loading it first.

### Benchmark

The same prompt and settings were used for each run:

```powershell
$body = @{
    model = "qwen3.5:9b"
    prompt = "Explain how a retail employee should handle a defective product return in approximately 150 words."
    stream = $false
    think = $false
    options = @{
        temperature = 0
        num_ctx = 4096
        num_predict = 256
    }
} | ConvertTo-Json -Depth 5

$result = Invoke-RestMethod -Uri "http://localhost:11434/api/generate" `
    -Method Post -ContentType "application/json" -Body $body

[math]::Round($result.eval_count / ($result.eval_duration / 1e9), 2)
```

`stream = $false` returns a complete response, `think = $false` disables thinking output, and a temperature of zero reduces randomness. The context window was 4096 tokens and maximum generation was 256 tokens. Ollama reports durations in nanoseconds, so dividing by one billion converts them to seconds.

### Results

| Initial benchmark metric | Result |
| --- | ---: |
| Input tokens | 32 |
| Output tokens | 200 |
| Generation speed | 90.37 TPS |
| Prompt processing speed | 462.25 TPS |
| Total response time | 2.305 s |
| Model loading time | 0.003 s |

Three additional warm runs produced:

| Run | Output tokens | Generation TPS | Total time (s) |
| --- | ---: | ---: | ---: |
| 1 | 200 | 89.28 | 2.314 |
| 2 | 200 | 91.79 | 2.226 |
| 3 | 200 | 91.75 | 2.224 |
| Average | 200 | 90.94 | 2.255 |

The speed range was approximately 2.8% of the average, promising for a single-user application. Repeated warm prompts may benefit from caching; cold starts and longer workloads remain untested. The initial answer relied on general knowledge rather than company policies.

**Status:** Passed.

## 6. Structured outputs

**Structured outputs** organize AI-generated information into a format applications can process instead of ordinary conversation. **JSON** exchanges structured data; a **JSON Schema** defines required fields, types and permitted values. An enum restricts a field to a specified list.

The model received a schema through the `format` parameter of `/api/generate`, requiring the following ticket fields:

| Field | Type |
| --- | --- |
| title | String (text) |
| description | String |
| category | Enum: Software, Hardware, Network, Access, Other |
| priority | Enum: Low, Medium, High |

**Input:** The barcode scanner at checkout 3 stopped working despite checking cable connections and restarting the terminal. Other checkouts were working normally.

**Actual result:**

```json
{
  "priority": "Medium",
  "title": "Barcode Scanner Failure at Checkout 3",
  "description": "The barcode scanner at checkout station 3 is non-functional. Initial troubleshooting steps including checking cable connections and restarting the terminal have been performed without resolving the issue. Other checkout stations are operating normally.",
  "category": "Hardware"
}
```

The generated JSON was parsed successfully (using the response from the structured-output request):

```powershell
$ticket = $result.response | ConvertFrom-Json
$ticket.title
$ticket.category
$ticket.priority
```

The model preserved the issue and selected the expected category and priority. Pydantic (a Python data-validation library) will validate generated data, and employees must confirm drafts before ticket creation.

**Status:** Passed for the tested input; broader schema and classification tests remain pending.

## 7. Tool calling

**Tool calling** lets an LLM request a predefined function by supplying arguments (inputs). The application validates the request, executes the permitted function and returns its result. The model cannot directly access PostgreSQL or execute arbitrary application code.

### Test: Ticket lookup

Employee question: "What is the current status of ticket 101?"

A tool named `get_ticket` was described to the model through `/api/chat`. The function accepts an integer `ticket_id`. A **mock** function simulated a database lookup using predefined data:

```json
{
  "id": 101,
  "title": "Barcode scanner failure",
  "category": "Hardware",
  "priority": "Medium",
  "status": "In Progress"
}
```

After the mock result was returned to the model:

> Ticket #101 is currently **In Progress**. It involves a **Barcode scanner failure** and has been assigned a **Medium** priority.

An **AI agent** uses a model to select tools and act on their results to accomplish tasks.

LangGraph (a library for coordinating AI workflows) will manage the planned tools:

| Tool | Purpose |
| --- | --- |
| `search_knowledge` | Retrieve relevant document passages (read-only). |
| `get_ticket` | Retrieve existing ticket details (read-only). |
| `draft_ticket` | Prepare a draft for employee confirmation. |

**Status:** Passed with simulated data; real integrations and permission enforcement are future work.

## 8. Real embeddings

An **embedding** is a vector (list of numbers) representing characteristics of text. Related meanings often produce closer vectors, even when the words differ. Each number is a dimension; together they represent the input, not individual human-readable concepts. Unlike an LLM, an embedding model returns vectors rather than answers.

Install the selected embedding model:

```powershell
ollama pull qwen3-embedding:0.6b
ollama list
```

The following four passages were embedded together in a **batch** (several inputs in one request):

```powershell
$documents = @(
    "Customers can return eligible items within 30 days.",
    "Refunds are issued using the original payment method.",
    "Employees should contact support to reset passwords.",
    "Barcode scanners should be checked for loose connections."
)

$body = @{
    model = "qwen3-embedding:0.6b"
    input = $documents
} | ConvertTo-Json -Depth 5

$batch = Invoke-RestMethod -Uri "http://localhost:11434/api/embed" `
    -Method Post -ContentType "application/json" -Body $body

$batch.embeddings.Count
foreach ($vector in $batch.embeddings) { $vector.Count }
```

**Observed:** Four embeddings, each containing 1024 numbers. Unlike the earlier manually constructed three-dimensional pgvector test, these vectors were generated by an AI model.

**Status:** Passed.

## 9. Semantic retrieval with pgvector

**Semantic search** retrieves information based on meaning, rather than exact keyword matches. pgvector is a PostgreSQL extension that adds vector storage and similarity search.

The four passages and their embeddings were stored in a new table, `real_policy_examples`, in the isolated database `retailassist_vector_test`. The original three-dimensional test table was preserved.

```sql
CREATE TABLE IF NOT EXISTS real_policy_examples (
    id SERIAL PRIMARY KEY,
    content TEXT NOT NULL UNIQUE,
    embedding VECTOR(1024) NOT NULL
);
```

The question, "How can I return a product?", was embedded with the same model. A retrieval instruction described the search task; stored passages remained unchanged.

**Cosine similarity** compares the direction of vectors. pgvector's `<=>` operator calculates cosine distance, so similarity is calculated as `1 - distance`. Higher similarity indicates a closer match, not a probability of correctness.

The search ranked all four passages and returned the two nearest vectors (**Top-K**, where K is the number of results requested).

| Rank | Document topic | Cosine similarity |
| ---: | --- | ---: |
| 1 | Product returns | 0.6303 |
| 2 | Refund method | 0.3615 |
| 3 | Password reset | 0.3535 |
| 4 | Barcode scanner | 0.2598 |

All four 1024-dimensional vectors were stored; the top two results were relevant. The refund and password reset scores were close, so relevance thresholds require testing on a larger dataset.

**Status:** Passed for this small dataset.

## 10. Retrieval-Augmented Generation (RAG)

**RAG** supplies relevant external information to an LLM before generation, enabling company-specific answers without retraining.

```mermaid
flowchart TD
    A[Policy passages] --> B[Embedding model]
    B --> C[(PostgreSQL + pgvector)]
    D[Employee question] --> E[Query embedding]
    E --> F[Similarity search]
    C --> F
    F --> G[Relevant passages and source IDs]
    D --> H[Language model]
    G --> H
    H --> I[Answer with citations]
```

### Test 1: Grounded answer

The two retrieved passages were supplied as **context** (external information available to the LLM), with source identifiers:

- [Policy 1] Customers can return eligible items within 30 days.
- [Policy 2] Refunds are issued using the original payment method.

The model was instructed to answer only from this evidence, cite the relevant policy IDs and not invent missing details.

**Question:** How can I return a product?

**Actual response:**

> To return a product, the item must be eligible and returned within 30 days of purchase [Policy 1]. Please note that refunds will be processed using the original payment method used for the transaction [Policy 2].

The citations were correct, but the model inferred the 30-day period starts at purchase, which the source did not state. RAG reduces unsupported statements but does not guarantee accuracy; claims and citations still require evaluation.

**Status:** Passed with a minor grounding limitation.

### Test 2: Insufficient information

**Question:** How many paid vacation days do employees receive?

**Actual response:**

> There is insufficient information in the available company policies to answer how many paid vacation days employees receive. The provided context only covers customer return eligibility and refund methods.

The model correctly declined. Reusing the preceding context tested answer generation, not retrieval for an unrelated question.

**Status:** Passed.

## 11. Feasibility summary

| Test | Status |
| --- | --- |
| Ollama installation, local API and cloud disabled | Passed |
| Model download and text generation | Passed |
| GPU detection, full model offload and native ROCm | Passed |
| Inference speed and consistency | Passed |
| Structured outputs | Passed |
| Tool calling (mock data) | Passed |
| Embedding generation and vector storage | Passed |
| Semantic similarity and Top-K retrieval | Passed |
| RAG answer generation and source citations | Passed with grounding limitation |
| Insufficient information handling (fixed context) | Passed |
| Strict factual grounding | Needs refinement |

The local stack is feasible: no paid AI API or cloud service was used; warm generation averaged 90.94 TPS. The proof of concept demonstrated retrieval, grounded generation and basic tool calling.

Production readiness still requires larger datasets, unrelated-query retrieval, strict validation, agent orchestration, live integrations, cold-start and longer-context benchmarks.

## References

- [Ollama documentation](https://docs.ollama.com/)
- [Ollama hardware support](https://docs.ollama.com/gpu)
- [Qwen3.5 model](https://ollama.com/library/qwen3.5)
- [Qwen3 Embedding model](https://ollama.com/library/qwen3-embedding)
- [Qwen3 Embedding model card](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B)
- [pgvector documentation](https://github.com/pgvector/pgvector)
