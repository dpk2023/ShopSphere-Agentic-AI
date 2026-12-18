
import httpx
import re
from groq import Groq

from config import GROQ_API_KEY, GROQ_MODEL, MERN_API_URL
from rag.retriever import retrieve_context

client = Groq(api_key=GROQ_API_KEY)


def refund_agent(state):

    authorization = state.get("authorization")
    message = state["message"].strip()
    history = state.get("history", [])

    conversation = "\n".join(
        f"{item.get('role', 'user')}: {item.get('text', '')}"
        for item in history[-10:]
    )

    try:

        # 1. Explicit refund/replacement confirmation
        confirmation = re.search(
            r"confirm\s+(refund|replacement)\s+([a-fA-F0-9]{24})",
            message,
            re.IGNORECASE
        )

        if confirmation:

            if not authorization:
                return {
                    "reply": "Please log in first to access your orders."
                }

            request_type = confirmation.group(1).capitalize()
            order_id = confirmation.group(2)

            response = httpx.get(
                f"{MERN_API_URL}/api/orders",
                headers={"Authorization": authorization},
                timeout=15
            )
            response.raise_for_status()

            data = response.json()
            orders = data if isinstance(data, list) else data.get("orders", [])

            order = next(
                (o for o in orders if str(o.get("_id")) == order_id),
                None
            )

            if not order:
                return {
                    "reply": "I could not find that order in your account."
                }

            if order.get("orderStatus") != "Delivered":
                return {
                    "reply": "Refund or replacement requests are only allowed for Delivered orders."
                }

            result = httpx.post(
                f"{MERN_API_URL}/api/orders/{order_id}/return-request",
                headers={"Authorization": authorization},
                json={
                    "type": request_type,
                    "reason": "Customer requested through ShopSphere AI Assistant."
                },
                timeout=15
            )

            result.raise_for_status()

            return {
                "reply": (
                    f"Your {request_type.lower()} request for "
                    f"order {order_id} has been submitted successfully."
                )
            }

        # 2. Detect an actual request to initiate a refund/return
        transaction_intent = re.search(
            r"\b("
            r"request|initiate|submit|process|"
            r"claim|apply for"
            r")\b.{0,40}\b(refund|return|replacement)\b"
            r"|\b(refund|return|replacement)\b.{0,40}\b("
            r"request|initiate|submit|process|"
            r"claim"
            r")\b"
            r"|\bi want (a )?(refund|return|replacement)\b"
            r"|\brefund my order\b"
            r"|\breturn my order\b"
            r"|\breplace my order\b",
            message,
            re.IGNORECASE
        )

        if transaction_intent:

            if not authorization:
                return {
                    "reply": "Please log in first to access your orders."
                }

            response = httpx.get(
                f"{MERN_API_URL}/api/orders",
                headers={"Authorization": authorization},
                timeout=15
            )
            response.raise_for_status()

            data = response.json()
            orders = data if isinstance(data, list) else data.get("orders", [])

            eligible = [
                o for o in orders
                if o.get("orderStatus") == "Delivered"
            ]

            if not eligible:
                return {
                    "reply": "You currently have no Delivered orders eligible for a return or refund request."
                }

            details = "\n".join(
                f"Order ID: {o.get('_id')} | Amount: ₹{o.get('totalAmount', 0)}"
                for o in eligible
            )

            return {
                "reply": (
                    f"Your Delivered orders:\n{details}\n\n"
                    "To request a refund, type:\n"
                    f"confirm refund {eligible[0].get('_id')}\n\n"
                    "For replacement, type:\n"
                    f"confirm replacement {eligible[0].get('_id')}"
                )
            }

        # 3. Retrieve relevant policy information from ChromaDB
        context = retrieve_context(message, top_k=3)

        if not context:
            return {
                "reply": "I could not find relevant information in ShopSphere's refund policies. Please contact customer support for assistance."
            }

        # 4. Generate a grounded answer using retrieved context
        result = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": """
                    You are ShopSphere's Refund and Returns Agent.

                    Answer customer questions using ONLY the
                    retrieved ShopSphere policy information.

                    Rules:
                    - Use conversation history to understand follow-up questions.
                    - Never invent refund policies or conditions.
                    - If the retrieved information does not answer
                      the question, clearly say so.
                    - Explain refund and replacement eligibility.
                    - Do not claim a refund has been processed.
                    - Do not submit any transaction from a policy question.
                    - Keep responses concise and conversational.
                    """
                },
                {
                    "role": "user",
                    "content": f"""
                    Recent conversation:
                    {conversation}

                    Current customer question:
                    {message}

                    Retrieved ShopSphere policy information:
                    {context}
                    """
                }
            ],
            temperature=0.2
        )

        return {
            "reply": result.choices[0].message.content
        }

    except httpx.HTTPError as e:
        print("Refund API Error:", str(e))
        return {
            "reply": "Your request could not be processed. Please try again."
        }

    except Exception as e:
        print("Refund Agent Error:", str(e))
        return {
            "reply": "Something went wrong while processing your refund request."
        }
