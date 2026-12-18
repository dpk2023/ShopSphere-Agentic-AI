
import httpx
import json
import re
from groq import Groq

from config import GROQ_API_KEY, GROQ_MODEL, MERN_API_URL

client = Groq(api_key=GROQ_API_KEY)


def order_agent(state):
    authorization = state.get("authorization")

    if not authorization:
        return {"reply": "Please log in first to access your orders."}

    headers = {"Authorization": authorization}

    try:
        response = httpx.get(
            f"{MERN_API_URL}/api/orders",
            headers=headers,
            timeout=15
        )

        if response.status_code in [401, 403]:
            return {"reply": "Your session has expired. Please log in again."}

        response.raise_for_status()

        data = response.json()
        orders = data if isinstance(data, list) else data.get("orders", [])

        message = state["message"].strip()

        # Handle explicit cancellation confirmation
        confirmation = re.search(
            r"confirm\s+cancel\s+([a-fA-F0-9]{24})",
            message,
            re.IGNORECASE
        )

        if confirmation:
            order_id = confirmation.group(1)

            order = next(
                (o for o in orders if str(o.get("_id")) == order_id),
                None
            )

            if not order:
                return {"reply": "I could not find that order in your account."}

            if order.get("orderStatus") not in ["Placed", "Processing"]:
                return {
                    "reply": f"This order cannot be cancelled. Its current status is {order.get('orderStatus')}."
                }

            cancel_response = httpx.put(
                f"{MERN_API_URL}/api/orders/{order_id}/cancel",
                headers=headers,
                timeout=15
            )

            cancel_response.raise_for_status()

            return {
                "reply": f"Your order {order_id} has been cancelled successfully."
            }

        # Check cancellation eligibility
        if re.search(r"\bcancel\b", message, re.IGNORECASE):
            eligible = [
                o for o in orders
                if o.get("orderStatus") in ["Placed", "Processing"]
            ]

            if not eligible:
                return {
                    "reply": "You have no orders currently eligible for cancellation."
                }

            details = "\n".join(
                f"Order ID: {o.get('_id')} | Status: {o.get('orderStatus')}"
                for o in eligible
            )

            return {
                "reply": (
                    "These orders are eligible for cancellation:\n"
                    f"{details}\n\n"
                    "To confirm cancellation, type exactly:\n"
                    f"confirm cancel {eligible[0].get('_id')}"
                )
            }

        if not orders:
            return {"reply": "You currently have no orders."}

        safe_orders = []

        for order in orders:
            safe_orders.append({
                "order_id": str(order.get("_id")),
                "status": order.get("orderStatus", "Unknown"),
                "payment_status": order.get("paymentStatus", "Unknown"),
                "items": order.get("items", []),
                "total_amount": order.get("totalAmount"),
                "created_at": order.get("createdAt")
            })

        # Read recent conversation history
        history = state.get("history", [])

        conversation = "\n".join(
            f"{item.get('role', 'user')}: {item.get('text', '')}"
            for item in history[-10:]
        )

        result = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=[
                {
                    "role": "system",
                    "content": """
                    You are ShopSphere's Order Agent.

                    Use recent conversation history to understand
                    follow-up questions and references to previous orders.

                    Rules:
                    - Answer using only supplied order data.
                    - Never invent order details or delivery dates.
                    - Clearly mention order ID and current status.
                    - Distinguish multiple orders.
                    - Never claim an order is cancelled or delivered
                      unless the supplied data confirms it.
                    - Keep replies concise and conversational.
                    """
                },
                {
                    "role": "user",
                    "content": f"""
                    Recent conversation:
                    {conversation}

                    Current customer question:
                    {message}

                    Customer orders:
                    {json.dumps(safe_orders, default=str)}
                    """
                }
            ],
            temperature=0.2
        )

        return {"reply": result.choices[0].message.content}

    except httpx.HTTPError as e:
        print("Order API Error:", str(e))
        return {
            "reply": "I could not process your order request. Please try again."
        }

    except Exception as e:
        print("Order Agent Error:", str(e))
        return {
            "reply": "Something went wrong while processing your order."
        }
