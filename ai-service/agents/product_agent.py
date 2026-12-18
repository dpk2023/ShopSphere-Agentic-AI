
import httpx
from groq import Groq

from config import GROQ_API_KEY, GROQ_MODEL, MERN_API_URL

client = Groq(api_key=GROQ_API_KEY)


def product_agent(state):
    try:
        response = httpx.get(
            f"{MERN_API_URL}/api/products",
            timeout=10
        )
        response.raise_for_status()

        products = response.json()

        if not products:
            return {
                "reply": "Currently, no products are available in ShopSphere."
            }

        catalog = [
            {
                "name": p.get("name"),
                "description": p.get("description"),
                "price": p.get("price"),
                "category": p.get("category"),
                "stock": p.get("stock", 0),
                "rating": p.get("rating", 0),
                "offer": p.get("offer", 0)
            }
            for p in products
        ]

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
                    You are ShopSphere's Product Discovery Agent.

                    Recommend products using ONLY the supplied product catalog.

                    Conversation Memory:
                    - Use previous messages to understand follow-up questions.
                    - Remember the customer's previous product requirements.
                    - Understand references like "cheaper ones",
                      "show me more" or "what about this product".
                    - Give priority to the current customer message.

                    Rules:
                    - Never invent products, prices or stock.
                    - Recommend relevant products.
                    - Mention price, rating and available stock.
                    - If no product matches, clearly say so.
                    - Keep responses conversational and concise.
                    """
                },
                {
                    "role": "user",
                    "content": f"""
                    Recent conversation:
                    {conversation}

                    Current customer request:
                    {state['message']}

                    Available ShopSphere products:
                    {catalog}
                    """
                }
            ],
            temperature=0.3
        )

        return {
            "reply": result.choices[0].message.content
        }

    except httpx.HTTPError:
        return {
            "reply": "I could not fetch products from ShopSphere. Please try again."
        }

    except Exception as e:
        print("Product Agent Error:", str(e))
        return {
            "reply": "Something went wrong while finding products."
        }
