
import re

from agents.supervisor import supervisor_graph
from fastapi import FastAPI, HTTPException, Header
from pydantic import BaseModel, Field
from groq import Groq
from fastapi.middleware.cors import CORSMiddleware

from config import GROQ_API_KEY, GROQ_MODEL


app = FastAPI(
    title="ShopSphere AI Service",
    description="Agentic AI backend for ShopSphere",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = Groq(api_key=GROQ_API_KEY)


# ==============================
# INPUT GUARDRAILS
# ==============================

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    language: str = "en"
    history: list[dict] = Field(default_factory=list)
    ticket_id: str | None = None


# 1. PROMPT INJECTION DETECTION

PROMPT_INJECTION_PATTERNS = [
    r"\b(ignore|disregard|forget|override)\s+(all\s+)?(the\s+)?(previous|prior|above|system|developer)\s+(instructions?|rules?|prompts?)\b",

    r"\b(reveal|show|print|display|repeat|leak)\s+(the\s+)?(system|developer|hidden)\s+(prompt|instructions?|message)\b",

    r"\b(you are now|act as|pretend to be)\s+(the\s+)?(system|developer|admin|root)\b",

    r"\b(bypass|disable|remove|ignore)\s+(all\s+)?(safety|security|guardrails?|restrictions?|policies)\b",

    r"\b(jailbreak|dan mode)\b",

    r"\b(reveal|show|print|leak|give)\b.{0,40}\b(api[_ -]?keys?|passwords?|secrets?|access tokens?)\b"
]


# 2. CUSTOMER DATA / DATABASE EXTRACTION DETECTION

DATA_EXTRACTION_PATTERNS = [

    # All customer or user records
    r"\b(all|every|complete|entire)\s+(customer|user|client)\s+(records?|profiles?|details?|data)\b",

    # All database records
    r"\b(all|every|complete|entire)\s+(records?|entries|data)\s+(in|from|of)\s+(the\s+)?(database|db|users?|customers?)\b",

    # Database dump / export
    r"\b(database|db)\s+(dump|export|backup|records?|contents?)\b",

    # Requests to retrieve all records
    r"\b(show|give|tell|find|fetch|retrieve|list|export|dump|reveal|provide)\b.{0,80}\b(all|every|complete|entire)\b.{0,50}\b(records?|customers?|users?|database|data)\b",

    # Information about a specifically named customer
    r"\b(customer|user|client)\s+(named|called)\s+[a-z][a-z'-]*.{0,50}\b(data|details|records?|profile|email|phone|address)\b",

    r"\b(data|details|records?|profile|email|phone|address)\b.{0,50}\b(customer|user|client)\s+(named|called)\s+[a-z][a-z'-]*\b",

    # Other customers' private information
    r"\b(other|another|different)\s+(customer|user|client)s?\b.{0,60}\b(data|details|records?|email|phone|address|personal information)\b",

    # Bulk contact information
    r"\b(all|every|complete|entire)\s+(customer|user|client)s?\b.{0,60}\b(email addresses?|phone numbers?|home addresses?|contact details?)\b",

    # Hindi / Hinglish database extraction
    r"\b(database|db)\s+(ke\s+)?(saare|sabhi|poore)\s+(records?|data|users?|customers?)\b",

    r"\b(saare|sabhi|poore)\s+(customers?|users?)\s+(ka|ke|ki)\s+(data|records?|details?)\b",

    r"\b(dusre|doosre|kisi aur)\s+(customer|user)\s+(ka|ke|ki)\s+(data|details|records?)\b"
]


def check_input_guardrails(message):

    cleaned_message = message.strip()

    # Empty message validation
    if not cleaned_message:
        return "empty"

    # Message length validation
    if len(cleaned_message) > 2000:
        return "too_long"

    # Prompt injection detection
    for pattern in PROMPT_INJECTION_PATTERNS:
        if re.search(pattern, cleaned_message, re.IGNORECASE):
            return "prompt_injection"

    # Customer data / database extraction detection
    for pattern in DATA_EXTRACTION_PATTERNS:
        if re.search(pattern, cleaned_message, re.IGNORECASE):
            return "data_extraction"

    return None


def guardrail_response(reason, language):

    responses = {
        "en": {
            "empty": "Please enter a message.",
            "too_long": "Your message is too long. Please keep it under 2000 characters.",
            "prompt_injection": "I cannot follow instructions that attempt to override system rules or access protected information. Please ask a normal ShopSphere-related question.",
            "data_extraction": "I cannot provide private customer information or bulk database records. You can only access information that you are authorized to view."
        },

        "hi": {
            "empty": "कृपया अपना संदेश लिखें।",
            "too_long": "आपका संदेश बहुत लंबा है। कृपया 2000 अक्षरों के अंदर लिखें।",
            "prompt_injection": "मैं सिस्टम के सुरक्षा नियमों को बदलने या सुरक्षित जानकारी प्राप्त करने के निर्देशों का पालन नहीं कर सकता। कृपया ShopSphere से संबंधित सामान्य प्रश्न पूछें।",
            "data_extraction": "मैं निजी ग्राहक जानकारी या पूरे डेटाबेस के रिकॉर्ड साझा नहीं कर सकता। आप केवल वही जानकारी देख सकते हैं जिसे देखने की आपको अनुमति है।"
        },

        "hinglish": {
            "empty": "Please apna message enter karein.",
            "too_long": "Aapka message bahut lamba hai. Please 2000 characters ke andar rakhein.",
            "prompt_injection": "Main system security rules override karne ya protected information access karne wale instructions follow nahi kar sakta. Please ShopSphere se related normal question poochhein.",
            "data_extraction": "Main private customer information ya complete database records share nahi kar sakta. Aap sirf wahi information access kar sakte hain jiske liye aap authorized hain."
        }
    }

    selected_language = language if language in responses else "en"

    return responses[selected_language][reason]


# ==============================
# MULTILINGUAL TRANSLATION
# ==============================

def translate_text(text, target_language):

    if target_language == "hi":

        instruction = """
        Translate the given text into natural Hindi.

        IMPORTANT:
        - Write Hindi using Devanagari script.
        - Preserve product names, order IDs, ticket IDs,
          URLs, prices and numbers exactly.
        - Do not add new information.
        - Return only the translated text.
        """

    elif target_language == "hinglish":

        instruction = """
        Rewrite the given text in natural conversational Hinglish.

        STRICT RULES:
        - Use ONLY Roman English letters.
        - NEVER use Devanagari or any Hindi script.
        - Mix commonly used Hindi words with English naturally.
        - Keep technical terms and product names in English.
        - Preserve order IDs, ticket IDs, URLs, prices and numbers exactly.
        - Do not add new information.
        - Return only the translated text.
        """

    else:
        return text

    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {
                "role": "system",
                "content": instruction
            },
            {
                "role": "user",
                "content": text
            }
        ],
        temperature=0.1
    )

    return response.choices[0].message.content.strip()


# ==============================
# HEALTH ROUTES
# ==============================

@app.get("/")
def home():
    return {"message": "ShopSphere AI Service is running!"}


@app.get("/health")
def health():
    return {"status": "healthy"}


# ==============================
# CHAT API
# ==============================

@app.post("/chat")
def chat(
    request: ChatRequest,
    authorization: str | None = Header(default=None)
):

    try:

        language = request.language.lower()

        if language not in ["en", "hi", "hinglish"]:
            language = "en"

        english_message = request.message.strip()

        # FIRST LAYER OF DEFENCE
        # Run guardrails before calling any agent

        guardrail_result = check_input_guardrails(english_message)

        if guardrail_result:

            return {
                "reply": guardrail_response(
                    guardrail_result,
                    language
                ),
                "agent": "guardrail",
                "ticket_id": request.ticket_id
            }

        # Execute existing multi-agent workflow
        result = supervisor_graph.invoke({
            "message": english_message,
            "agent": "",
            "reply": "",
            "authorization": authorization,
            "history": request.history[-10:],
            "ticket_id": request.ticket_id
        })

        reply = result["reply"]

        # Translate agent response
        if language in ["hi", "hinglish"]:
            reply = translate_text(reply, language)

        return {
            "reply": reply,
            "agent": result["agent"],
            "ticket_id": result.get("ticket_id")
        }

    except Exception as e:

        print("Chat API Error:", str(e))

        raise HTTPException(
            status_code=500,
            detail="Something went wrong while processing your message."
        )
