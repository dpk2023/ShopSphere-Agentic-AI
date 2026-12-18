
import os
from dotenv import load_dotenv

load_dotenv()

MERN_API_URL = os.getenv("MERN_API_URL", "http://localhost:5000")
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

if not GROQ_API_KEY:
    raise ValueError("GROQ_API_KEY is missing in .env file")
