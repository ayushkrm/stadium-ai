# ⚽ StadiumAI — Multilingual GenAI Assistant for FIFA World Cup 2026

A working prototype of an AI-powered stadium operations assistant for the **FIFA World Cup 2026** at MetLife Stadium, New Jersey. Built with **FastAPI + Google Gemini + vanilla HTML/JS**.

---

## 📁 Project Structure

```
stadium-assistant/
├── main.py               # FastAPI backend + /chat endpoint
├── knowledge_base.json   # Mock stadium data (gates, food, transport, FAQs)
├── prompts.py            # Gemini system prompt builder
├── static/
│   ├── index.html        # Chat UI (dark theme, responsive)
│   └── app.js            # Frontend logic (fetch, voice input, lang detection)
├── requirements.txt      # Python dependencies
├── .env.example          # Environment variable template
└── README.md             # This file
```

---

## 🚀 Setup (under 5 minutes)

### 1. Install dependencies

```bash
cd stadium-assistant
pip install -r requirements.txt
```

### 2. Configure your Gemini API key

```bash
# Copy the example env file
copy .env.example .env        # Windows
# cp .env.example .env        # macOS/Linux

# Edit .env and paste your key:
# GEMINI_API_KEY=AIza...your_key_here
```

Get a free key at: https://aistudio.google.com/app/apikey

### 3. Run the server

```bash
uvicorn main:app --reload
```

### 4. Open the app

Navigate to: **http://localhost:8000**

---

## ✨ Features

| Feature | Details |
|---|---|
| **Multilingual** | Auto-detects user language and replies in the same language |
| **KB-grounded** | Answers only from `knowledge_base.json` — no hallucination |
| **Voice Input** | Mic button uses Web Speech API (Chrome/Edge supported) |
| **Language Badge** | Detects and shows reply language (Hindi, Arabic, Spanish, etc.) |
| **Quick Chips** | One-click sample queries including Hindi and Spanish |
| **Error Handling** | Graceful 500 errors from Gemini with user-friendly messages |

---

## 🧪 Test the /chat Endpoint Directly

```bash
# English query
curl -X POST http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Which gate should I use for Section 121?"}'

# Hindi query
curl -X POST http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "मुझे Section 320 कैसे पहुँचना है?"}'

# Spanish query
curl -X POST http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "¿Dónde puedo encontrar comida halal en el estadio?"}'
```

---

## 🏗️ Architecture

```
Browser (index.html + app.js)
        │  POST /chat {"message": "..."}
        ▼
FastAPI (main.py)
        │  Loads knowledge_base.json
        │  Builds system prompt (prompts.py)
        │  Calls Gemini API (gemini-2.0-flash)
        ▼
Google Gemini API
        │  Returns grounded reply in user's language
        ▼
Frontend renders reply + language badge
```

---

## 📋 Knowledge Base Coverage

- **5 Gates** (A–E) with opening times, accessibility, and section assignments
- **10 Sections** (Lower Bowl, Club Level, Upper Deck) with nearest gate/restroom/food
- **10 Food Stalls** with menus, halal and vegan options
- **10 Restrooms** with accessibility and family room info
- **4 Medical/First Aid Stations**
- **4 Accessible Routes** with step-by-step directions
- **Transport**: NJ Transit rail, 3 shuttle routes, 4 parking lots, rideshare zone
- **5 FAQs**: Prohibited items, children, lost & found, cashless policy, weather emergencies

---

## ⚙️ Tech Stack

- **Backend**: Python 3.9+ · FastAPI · Uvicorn
- **AI**: Google Gemini 2.0 Flash (`gemini-2.0-flash`)
- **Frontend**: Vanilla HTML5 · CSS3 · JavaScript (ES2022)
- **Fonts**: Inter (Google Fonts)
- **Voice**: Web Speech API (browser-native, no library needed)

---

## 🔒 Constraints

- No auth, no database — pure in-memory + JSON
- No build tools — single HTML file + single JS file
- Gemini key loaded from `.env` via `python-dotenv`
- CORS enabled for `*` (local dev only — restrict in production)
