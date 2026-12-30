# Phase 5 — AI Agents and Intelligent Automation

## 1. Objective

Extend RetailAssist AI from a question-answering assistant into
an AI agent capable of selecting tools, retrieving information
and assisting employees with support ticket creation.

Phase 4 established document-grounded answer generation.
Phase 5 introduces tool calling and agent orchestration.

## 2. AI Agents

An AI agent combines a language model, tools and application logic
to determine how to accomplish a task.

Unlike our existing RAG pipeline, which follows a predefined
sequence, an agent can select an appropriate tool based on
the employee's request.

| Technology | Responsibility |
| --- | --- |
| Qwen3.5 | Understands requests and selects tools |
| Ollama | Runs the language model locally |
| LangChain Core | Provides message and tool abstractions |
| LangChain Ollama | Connects the language model to LangChain |
| LangGraph | Controls the agent's execution workflow |
| FastAPI | Exposes agent functionality |
| PostgreSQL | Stores application data |

All AI processing remains local without paid API services.

## 3. LangGraph Fundamentals

LangGraph represents an agent's workflow as a graph.

| Concept | Description |
| --- | --- |
| Graph | The complete execution workflow |
| Node | An individual operation |
| Edge | A connection between operations |
| Conditional edge | Selects the next operation based on a condition |
| State | Information shared between nodes during execution |
| Tool | A Python function the language model can request |

The model does not directly execute Python functions.
It requests a tool with specific arguments, and the application
validates and executes that request.

```mermaid
flowchart TD
    A[Employee Question] --> B[Language Model]
    B --> C{Tool Requested?}
    C -->|Yes| D[Execute Tool]
    D --> E[Return Tool Result]
    E --> B
    C -->|No| F[Final Answer]
```

## 4. LangGraph Feasibility Testing

Before integrating LangGraph into the application, an isolated
experiment was performed using fictional ticket records.

### Installation

```powershell
python -m pip install langgraph langchain-core langchain-ollama
```

Optional LangSmith cloud tracing was disabled.

```powershell
$env:LANGSMITH_TRACING = "false"
$env:LANGCHAIN_TRACING_V2 = "false"
```

### Implementation

The experiment is located in `backend/scripts/agent_feasibility.py`.

| Component | Responsibility |
| --- | --- |
| `@tool` | Exposes a Python function to the model |
| `ChatOllama` | Communicates with the local language model |
| `bind_tools()` | Provides available tool definitions to the model |
| `MessagesState` | Maintains messages during graph execution |
| `StateGraph` | Defines the workflow |
| `ToolNode` | Executes requested tools |
| `tools_condition` | Determines whether another tool call is required |
| `compile()` | Converts the graph into an executable workflow |

The experimental `get_ticket` tool retrieves fictional ticket
information without accessing or modifying PostgreSQL.

### Tool Calling Example

Employee question:

> What is the status of ticket #101?

The model requested the following tool:

```json
{
    "name": "get_ticket",
    "args": {
        "ticket_id": 101
    }
}
```

The application executed the function and returned the ticket
information to the model, which generated a natural-language answer.

The graph state contains the employee's question, the model's
tool request, the tool result and the final answer.

This state exists throughout the graph invocation and is not
persistent conversation memory.

### Verification

| Scenario | Tool behaviour | Result |
| --- | --- | --- |
| Ticket #101 | Retrieved correct ticket | Passed |
| Ticket #102 | Retrieved correct ticket | Passed |
| Ticket #999 | Correctly reported missing ticket | Passed |
| Greeting | Responded without calling a tool | Passed |
| GPU acceleration | 100% GPU | Passed |
| Existing backend tests | 181 passed | Passed |

The experiment confirms that Qwen3.5 can select tools, provide
arguments and interpret tool results through LangGraph.

Further testing is required to evaluate tool selection across
more complex employee requests.

## 5. Implementation Progress

- [x] LangGraph installation and feasibility testing
- [ ] Application tool definitions
- [ ] Ticket draft database model and migration
- [ ] Ticket draft services
- [ ] LangGraph agent orchestration
- [ ] Assistant API integration
- [ ] Ticket confirmation and cancellation
- [ ] Frontend integration
- [ ] Automated testing and final verification