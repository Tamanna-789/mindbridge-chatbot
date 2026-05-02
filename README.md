# MindBridge - Mental Health Chatbot

A full-stack mental health support chatbot that detects emotional distress using NLP
and responds empathetically using an LLM. Built with FastAPI, HuggingFace Transformers,
and Groq API.

---

## Project Structure

```
mental-health-chatbot/
 backend/
   main.py              FastAPI backend with NLP + LLM
   requirements.txt
 frontend/
   index.html           Chat UI
   dashboard.html       Analytics dashboard
   css/style.css
   js/app.js
   js/dashboard.js
```

---

## Tech Stack

| Layer      | Tech                                          |
|------------|-----------------------------------------------|
| NLP Model  | j-hartmann/emotion-english-distilroberta-base |
| LLM        | Groq API with llama3-8b-8192                  |
| Backend    | FastAPI + Uvicorn                             |
| Frontend   | HTML + CSS + Vanilla JS + Chart.js            |

---

## Setup

### Step 1 - Backend

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt --prefer-binary
```

### Step 2 - Get a free Groq API key (optional but recommended)

1. Go to https://console.groq.com
2. Sign up for free
3. Create an API key
4. Set it as an environment variable:

```powershell
$env:GROQ_API_KEY = "your_key_here"
```

Without the key the chatbot still works using built-in fallback responses.

### Step 3 - Start the server

```powershell
uvicorn main:app --port 8000
```

### Step 4 - Open the frontend

Open your browser and go to:
```
http://localhost:8000
```

---

## Features

- Real-time emotion detection (joy, sadness, anger, fear, disgust, surprise)
- Distress scoring with visual indicator
- Empathetic LLM responses tailored to detected emotion
- Session analytics dashboard with charts
- Conversation history per session
- Mental health resources panel
- Works without Groq key using fallback responses

---

## API Endpoints

| Method | Endpoint                  | Description              |
|--------|---------------------------|--------------------------|
| POST   | /chat                     | Send a message           |
| GET    | /analytics/{session_id}   | Get session analytics    |
| GET    | /health                   | Check API status         |
| GET    | /docs                     | Swagger UI               |

---

## Sample API Request

```bash
curl -X POST http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "I have been feeling really anxious lately", "session_id": ""}'
```
