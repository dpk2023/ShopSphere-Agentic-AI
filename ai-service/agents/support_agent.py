
import httpx
import re
from groq import Groq

from config import GROQ_API_KEY, GROQ_MODEL, MERN_API_URL
from rag.retriever import retrieve_context

client = Groq(api_key=GROQ_API_KEY)


def support_agent(state):
    authorization = state.get("authorization")
    message = state["message"].strip()
    history = state.get("history", [])
    ticket_id = state.get("ticket_id")

    conversation = "\n".join(
        f"{item.get('role', 'user')}: {item.get('text', '')}"
        for item in history[-10:]
    )

    try:
        # Continue an existing human-support conversation
        if ticket_id:

            if not authorization:
                return {
                    "reply": "Please log in first to continue your support conversation.",
                    "ticket_id": ticket_id
                }

            response = httpx.post(
                f"{MERN_API_URL}/api/support/tickets/{ticket_id}/replies",
                headers={
                    "Authorization": authorization
                },
                json={
                    "message": message
                },
                timeout=15
            )

            response.raise_for_status()

            return {
                "reply": "Your message has been sent to our human support team.",
                "ticket_id": ticket_id
            }

        # Check whether the customer is explicitly requesting human support
        ticket_keywords = re.search(
            r"\b(create|raise|open|submit|contact|connect|speak|talk|"
            r"human|agent|representative|complaint|complain|ticket)\b",
            message,
            re.IGNORECASE
        )

        # Retrieve relevant knowledge-base information
        context = retrieve_context(message, top_k=3)

        # Handle general FAQ questions using RAG
        is_question = (
            message.endswith("?")
            or re.match(
                r"^(what|how|when|where|why|can|do|does|is|are|"
                r"will|should|which)\b",
                message,
                re.IGNORECASE
            )
        )

        if context and is_question and not ticket_keywords:

            result = client.chat.completions.create(
                model=GROQ_MODEL,
                messages=[
                    {
                        "role": "system",
                        "content": """
                        You are ShopSphere's Customer Support Assistant.

                        Answer the customer's question using ONLY
                        the provided knowledge-base context.

                        Rules:
                        - Do not invent policies or information.
                        - If the answer is not available in the context, clearly say that you don't have that information.
                        - Use recent conversation history when relevant.
                        - Keep answers short, clear and helpful.
                        - Do not claim that a ticket was created.
                        - Never mention customer order IDs, personal order details, or information from previous order transactions.
                        - Answer general policy questions using only the knowledge base.
                        - Cancellation is allowed only for Placed or Processing orders.
                        - Never promise that an order will be cancelled.
                        - Explain that actual cancellation eligibility is verified by the backend.
                        """
                    },
                    {
                        "role": "user",
                        "content": f"""
                        Knowledge-base context:
                        {context}

                        Current customer question:
                        {message}
                        """
                    }
                ],
                temperature=0.2
            )

            return {
                "reply": result.choices[0].message.content.strip(),
                "ticket_id": None
            }

        # Ticket creation requires authentication
        if not authorization:
            return {
                "reply": "Please log in first to contact ShopSphere Support.",
                "ticket_id": None
            }

        # Understand the customer's issue using conversation history
        result = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": """
                    You are ShopSphere's Customer Support Agent.

                    Create a concise support ticket message.

                    Rules:
                    - Include the customer's current issue.
                    - Use relevant context from previous messages.
                    - Do not invent missing information.
                    - Do not include unrelated conversation details.
                    - Return only the ticket message.
                    """
                },
                {
                    "role": "user",
                    "content": f"""
                    Previous conversation:
                    {conversation}

                    Current customer issue:
                    {message}
                    """
                }
            ],
            temperature=0.2
        )

        ticket_message = result.choices[0].message.content.strip()

        response = httpx.post(
            f"{MERN_API_URL}/api/support/tickets",
            headers={
                "Authorization": authorization
            },
            json={
                "subject": "Support request through AI Assistant",
                "message": ticket_message,
                "category": "Other",
                "priority": "Medium"
            },
            timeout=15
        )

        response.raise_for_status()
        data = response.json()

        ticket = data.get("ticket", data.get("data", {}))
        ticket_id = ticket.get("_id", data.get("ticketId"))

        if not ticket_id:
            raise ValueError("Ticket ID missing from backend response")

        return {
            "reply": (
                "Your support ticket has been created successfully! "
                f"Ticket ID: {ticket_id}. "
                "Our support team can follow up on your issue."
            ),
            "ticket_id": str(ticket_id)
        }

    except httpx.HTTPStatusError as e:
        print("Support API Error:", e.response.text)
        return {
            "reply": "I could not create or update your support ticket. Please try again.",
            "ticket_id": ticket_id
        }

    except Exception as e:
        print("Support Agent Error:", str(e))
        return {
            "reply": "Something went wrong while processing your support request.",
            "ticket_id": ticket_id
        }
