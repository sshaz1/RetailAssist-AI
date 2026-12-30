"""
This script verifies that a locally hosted language model
can operate as a simple AI agent using LangGraph.

- Connect to Qwen3.5 through Ollama.
- Expose a Python function as an AI tool.
- Allow the model to request tool execution.
- Return tool results to the model.
- Generate a final natural-language response.

This experiment uses fictional ticket data and does not
read from or modify PostgreSQL.
"""

import httpx

from langchain_core.messages import (
    AIMessage,
    HumanMessage,
    SystemMessage,
    ToolMessage,
)

from langchain_core.tools import tool
from langchain_ollama import ChatOllama

from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition


# -------------------------------------------------
# 1. Define a tool
# -------------------------------------------------

# The @tool decorator converts an ordinary Python
# function into a tool that a language model can request.
#
# The function's name, docstring and type hints describe
# its purpose and expected arguments to the model.
@tool
def get_ticket(ticket_id: int) -> str:
    """Retrieve the details and current status of a support ticket."""

    # Simulated ticket data for this experiment.
    tickets = {
        101: {
            "title": "Barcode Scanner Failure",
            "category": "Hardware",
            "priority": "Medium",
            "status": "In Progress",
        },
        102: {
            "title": "Employee Login Failure",
            "category": "Access",
            "priority": "High",
            "status": "Resolved",
        },
    }

    ticket = tickets.get(ticket_id)

    if ticket is None:
        return f"Ticket #{ticket_id} was not found."

    return (
        f"Ticket #{ticket_id}\n"
        f"Title: {ticket['title']}\n"
        f"Category: {ticket['category']}\n"
        f"Priority: {ticket['priority']}\n"
        f"Status: {ticket['status']}"
    )


# -------------------------------------------------
# 2. Configure the local language model
# -------------------------------------------------

# ChatOllama provides a LangChain-compatible interface
# for communicating with our existing local Ollama server.
model = ChatOllama(
    model="qwen3.5:9b",
    base_url="http://127.0.0.1:11434",
    temperature=0.1, # Reduces randomness, encouraging more consistent responses.
    num_ctx=8192, # Sets the context window to 8,192 tokens, Tokens are pieces of text, not necessarily complete words.
    num_predict=512, # Limits the number of generated tokens to 512.
    reasoning=False, # Requests that the model disable its separate thinking mode, where supported.

    # Configure requests to the local Ollama server. HTTP client configuration
    client_kwargs={
        "timeout": 120.0, # Configures a 120-second HTTP timeout.
        "trust_env": False, # Prevents the HTTP client from automatically using environment-based settings
         # such as proxy configuration. My Ollama server runs locally so this is good
    },
)


# Register the functions that the model is allowed to request.
tools = [get_ticket]

# Binding tools sends their descriptions and argument
# schemas to the language model.
#
# This does not execute the tools. It allows the model
# to request their execution when needed.
# bind_tools: LangChain method to communicate tool definitions to Ollama
model_with_tools = model.bind_tools(tools)


# -------------------------------------------------
# 3. Define the model node
# -------------------------------------------------

SYSTEM_PROMPT = """
You are a retail employee support assistant.

Use the get_ticket tool whenever an employee requests
information about a specific support ticket.

Never invent ticket information.

Use the returned tool result to answer accurately.
If a ticket does not exist, explain that it was not found.

Respond to ordinary greetings without using a tool.
Keep your answers concise.
"""


def call_model(state: MessagesState):
    """Ask the language model what to do next."""

    # MessagesState is a built-in LangGraph state schema
    # that maintains a list of conversation messages.
    #
    # It includes employee questions, AI responses,
    # tool requests and tool results.
    # invoke() sends messages to the model and waits for its response.
    response = model_with_tools.invoke(
        [
            SystemMessage(content=SYSTEM_PROMPT),
            *state["messages"], # * operator unpacks the existing message list into a new list.
        ]
    )

    # LangGraph appends the new message to the existing
    # state rather than replacing the conversation.
    return {"messages": [response]}


# -------------------------------------------------
# 4. Build the agent graph
# -------------------------------------------------

# StateGraph defines the workflow and the information
# shared between its nodes.
# By providing MessagesState, we tell LangGraph that our workflow maintains a shared list of messages.
builder = StateGraph(MessagesState)

# The assistant node communicates with the model.
builder.add_node("assistant", call_model)

# ToolNode executes registered tools requested by the
# language model and returns their results as messages.
# That message is then merged into the shared state.
builder.add_node("tools", ToolNode(tools))

# Every request begins at the assistant node, defining the starting point
builder.add_edge(START, "assistant")

# tools_condition checks whether the model requested
# a tool in its most recent response.
#
# If a tool was requested, execute the tools node.
# Otherwise, finish the workflow.
builder.add_conditional_edges(
    "assistant",
    tools_condition,
    {
        "tools": "tools", # model requested a tool so execute the tools node
        END: END, # Model did not request a tool so END
    },
)

# After executing a tool, return to the model so it
# can interpret the result and generate an answer.
# This creates a feedback loop, allowing the model to request additional tools if necessary.
builder.add_edge("tools", "assistant")

# Compile the graph into an executable workflow.
agent = builder.compile()


# -------------------------------------------------
# 5. Execute and inspect the agent
# -------------------------------------------------

def run_example(question: str) -> None:
    """Execute the agent and display its messages."""

    print(f"\nQuestion: {question}")
    print("-" * 60)

    # Each invocation begins with a new message state.
    #
    # The recursion limit prevents the agent from
    # repeatedly executing graph steps indefinitely.
    result = agent.invoke(
        {
            "messages": [
                HumanMessage(content=question),
            ]
        },
        config={"recursion_limit": 10},
    )

    # Inspect the messages to verify that the model
    # actually requested a tool instead of guessing.
    for message in result["messages"]:

        if isinstance(message, AIMessage):

            if message.tool_calls:
                for tool_call in message.tool_calls:
                    print(f"Tool requested: {tool_call['name']}")
                    print(f"Arguments: {tool_call['args']}")

            if message.content:
                print(f"Assistant: {message.content}")

        elif isinstance(message, ToolMessage):
            print(f"Tool result:\n{message.content}")


# Only execute these experiments when the script is
# run directly, rather than imported by another file.
if __name__ == "__main__":

    try:
        run_example("What is the status of ticket #101?")

        run_example("Tell me about ticket #102.")

        run_example("What is the status of ticket #999?")

        run_example("Hello!")

    except (ConnectionError, httpx.ConnectError):
        print(
            "\nCannot connect to the local AI server. "
            "Please ensure Ollama is running."
        )
        raise SystemExit(1)

    except httpx.TimeoutException:
        print("\nThe Ollama request timed out.")
        raise SystemExit(1)

    except Exception as exc:
        print(f"\nAgent execution failed: {type(exc).__name__}: {exc}")
        raise SystemExit(1)