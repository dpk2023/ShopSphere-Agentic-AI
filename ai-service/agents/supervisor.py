
import re
from typing import TypedDict

from langgraph.graph import StateGraph, START, END
from groq import Groq

from agents.product_agent import product_agent
from agents.order_agent import order_agent
from agents.refund_agent import refund_agent
from agents.support_agent import support_agent

from config import GROQ_API_KEY, GROQ_MODEL

client = Groq(api_key=GROQ_API_KEY)


class AgentState(TypedDict):
    message: str
    agent: str
    reply: str
    authorization: str | None
    history: list[dict]
    ticket_id: str | None


def supervisor(state: AgentState):

    message = state["message"].strip()
    history = state.get("history", [])

    # Explicit transaction confirmations get highest priority.
    if re.search(
        r"\bconfirm\s+refund\s+[a-fA-F0-9]{24}\b",
        message,
        re.IGNORECASE
    ):
        return {"agent": "refund"}

    if re.search(
        r"\bconfirm\s+(?:replacement|return)\s+[a-fA-F0-9]{24}\b",
        message,
        re.IGNORECASE
    ):
        return {"agent": "refund"}

    if re.search(
        r"\bconfirm\s+cancel\s+[a-fA-F0-9]{24}\b",
        message,
        re.IGNORECASE
    ):
        return {"agent": "order"}

    # Continue an active support ticket conversation
    # only when the message is not an explicit transaction command.
    if state.get("ticket_id"):
        return {"agent": "support"}

    conversation = "\n".join(
        f"{item.get('role', 'user')}: {item.get('text', '')}"
        for item in history[-10:]
    )

    # General policy questions go to Support Agent.
    policy_pattern = (
        r"\b(policy|policies|guidelines|rules|terms|"
        r"time frame|timeframe|cancellation charges|"
        r"shipping policy|refund policy|return policy)\b"
    )

    transaction_pattern = (
        r"\b(my order|order id|track my order|tracking|"
        r"status of my order|cancel my order|cancel order|"
        r"refund my order|return my order|replace my order|"
        r"initiate|submit|process my refund|"
        r"i want a refund|i want a replacement)\b"
    )

    is_policy_question = re.search(
        policy_pattern, message, re.IGNORECASE
    )

    is_actual_transaction = re.search(
        transaction_pattern, message, re.IGNORECASE
    )

    if is_policy_question and not is_actual_transaction:
        return {"agent": "support"}

    # Classify remaining customer messages using Groq.
    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {
                "role": "system",
                "content": """
You are the Supervisor Agent of ShopSphere.

Identify the customer's intent using recent conversation
history and the current message.

Choose exactly ONE agent:

product:
- Product search
- Product recommendations
- Product comparisons
- Product details

order:
- Actual order tracking
- Order status enquiries
- Cancelling an order
- Questions about a specific order

refund:
- Actual refund requests
- Actual return requests
- Replacement requests
- Refund or replacement transactions

support:
- General store policies
- Cancellation, refund and return policy questions
- Shipping and delivery FAQs
- Customer complaints
- Human support requests
- Support ticket conversations

ROUTING RULES:

1. General cancellation policy -> support
2. General refund policy -> support
3. General return policy -> support
4. Cancel my order -> order
5. Where is my order? -> order
6. I want a refund -> refund
7. I want a replacement -> refund
8. Customer complaint -> support
9. Human support request -> support
10. Use conversation history for follow-up questions.
11. Current message has priority over history.
12. Never route a general policy question to a transaction agent.

Return ONLY one label:
product, order, refund, or support.
"""
            },
            {
                "role": "user",
                "content": f"""
Recent conversation:
{conversation}

Current customer message:
{message}
"""
            }
        ],
        temperature=0
    )

    agent = response.choices[0].message.content.strip().lower()

    if agent not in ["product", "order", "refund", "support"]:
        agent = "support"

    return {"agent": agent}


def route_agent(state: AgentState):
    return state["agent"]


graph_builder = StateGraph(AgentState)

graph_builder.add_node("supervisor", supervisor)
graph_builder.add_node("product", product_agent)
graph_builder.add_node("order", order_agent)
graph_builder.add_node("refund", refund_agent)
graph_builder.add_node("support", support_agent)

graph_builder.add_edge(START, "supervisor")

graph_builder.add_conditional_edges(
    "supervisor",
    route_agent,
    {
        "product": "product",
        "order": "order",
        "refund": "refund",
        "support": "support"
    }
)

graph_builder.add_edge("product", END)
graph_builder.add_edge("order", END)
graph_builder.add_edge("refund", END)
graph_builder.add_edge("support", END)

supervisor_graph = graph_builder.compile()
