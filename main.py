import json
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from openai import OpenAI

from prompts import build_system_prompt, build_user_message

# ---------------------------------------------------------------------------
# Environment & Config
# ---------------------------------------------------------------------------
load_dotenv()
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
if not OPENROUTER_API_KEY:
    raise RuntimeError(
        "OPENROUTER_API_KEY not found. Copy .env.example to .env and add your key."
    )

# OpenRouter uses OpenAI-compatible API — just point base_url at OpenRouter
client = OpenAI(
    base_url="https://openrouter.ai/api/v1",
    api_key=OPENROUTER_API_KEY,
)

# ---------------------------------------------------------------------------
# Load Knowledge Base (once at startup)
# ---------------------------------------------------------------------------
KB_PATH = Path(__file__).parent / "knowledge_base.json"
with open(KB_PATH, "r", encoding="utf-8") as f:
    KNOWLEDGE_BASE: dict = json.load(f)

# ---------------------------------------------------------------------------
# FastAPI App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="StadiumAI",
    description="Multilingual GenAI assistant for FIFA World Cup 2026 stadium ops",
    version="1.0.0",
)

# CORS — allow all origins for local dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Build system prompt (dynamically built per request now)
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# Model — via OpenRouter
# Override with OPENROUTER_MODEL if OpenRouter retires this model
# ---------------------------------------------------------------------------
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "google/gemini-3.5-flash-lite")

# Optional: OpenRouter site headers (recommended for rate limit transparency)
OPENROUTER_HEADERS = {
    "HTTP-Referer": "http://localhost:8000",
    "X-Title": "StadiumAI - FIFA World Cup 2026",
}

# ---------------------------------------------------------------------------
# Request / Response Schemas
# ---------------------------------------------------------------------------
class ChatRequest(BaseModel):
    message: str
    pinned_language: str = "auto"


class ChatResponse(BaseModel):
    reply: str


# ---------------------------------------------------------------------------
# Chat Endpoint
# ---------------------------------------------------------------------------
@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Accepts a user message, calls Gemini via OpenRouter with the KB-grounded
    system prompt, and returns the assistant reply.
    """
    if not request.message or not request.message.strip():
        return JSONResponse(
            status_code=400,
            content={"error": "Message cannot be empty."},
        )

    user_msg = build_user_message(request.message)
    system_prompt = build_system_prompt(KNOWLEDGE_BASE, request.pinned_language)

    try:
        response = client.chat.completions.create(
            model=OPENROUTER_MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user",   "content": user_msg},
            ],
            temperature=0.3,
            max_tokens=512,
            extra_headers=OPENROUTER_HEADERS,
        )

        reply_text = response.choices[0].message.content.strip()
        return ChatResponse(reply=reply_text)

    except Exception as exc:
        error_detail = str(exc)
        print(f"[StadiumAI ERROR] OpenRouter call failed: {error_detail}")
        return JSONResponse(
            status_code=500,
            content={
                "error": "The AI assistant encountered an error. Please try again.",
                "detail": error_detail,
            },
        )


# ---------------------------------------------------------------------------
# Health Check
# ---------------------------------------------------------------------------
@app.get("/health")
async def health():
    return {
        "status": "ok",
        "provider": "openrouter",
        "model": OPENROUTER_MODEL,
        "kb_loaded": True,
    }


# ---------------------------------------------------------------------------
# Serve Static Frontend at Root
# ---------------------------------------------------------------------------
STATIC_DIR = Path(__file__).parent / "static"
app.mount("/", StaticFiles(directory=str(STATIC_DIR), html=True), name="static")
