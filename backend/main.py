from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from transformers import pipeline
from groq import Groq
import os, logging, uuid
from datetime import datetime
from collections import defaultdict

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="MindBridge Chatbot API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

logger.info("Loading emotion detection model...")
emotion_classifier = pipeline(
    "text-classification",
    model="j-hartmann/emotion-english-distilroberta-base",
    top_k=None
)
logger.info("Emotion model loaded.")

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
groq_client = Groq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None

sessions = defaultdict(list)
session_analytics = defaultdict(list)

DISTRESS_EMOTIONS = {"sadness", "fear", "anger", "disgust"}
POSITIVE_EMOTIONS = {"joy", "surprise"}

SYSTEM_PROMPT = """You are MindBridge, a compassionate and empathetic mental health support chatbot.
Your role is to:
- Listen actively and validate feelings
- Provide emotional support and encouragement
- Suggest healthy coping strategies when appropriate
- Recommend professional help when distress is severe
- Never diagnose or prescribe medication
- Keep responses concise, warm, and human

The user's detected emotion will be provided. Use this to tailor your response appropriately.
Always respond with care, never be dismissive."""


class ChatRequest(BaseModel):
    message: str
    session_id: str = ""


class ChatResponse(BaseModel):
    reply: str
    emotion: str
    distress_score: float
    session_id: str
    timestamp: str


class AnalyticsResponse(BaseModel):
    session_id: str
    total_messages: int
    emotion_distribution: dict
    avg_distress: float
    timeline: list


def detect_emotion(text: str):
    results = emotion_classifier(text[:512])
    scores = {r["label"]: round(r["score"], 4) for r in results[0]}
    top_emotion = max(scores, key=scores.get)
    distress_score = sum(scores.get(e, 0) for e in DISTRESS_EMOTIONS)
    return top_emotion, round(distress_score, 4), scores


def generate_response(message: str, emotion: str, distress_score: float, history: list) -> str:
    if not groq_client:
        return fallback_response(emotion, distress_score)

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    for turn in history[-6:]:
        messages.append({"role": "user", "content": turn["user"]})
        messages.append({"role": "assistant", "content": turn["bot"]})

    user_prompt = f"[Detected emotion: {emotion}, distress level: {round(distress_score * 100)}%]\n\nUser: {message}"
    messages.append({"role": "user", "content": user_prompt})

    try:
        response = groq_client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=messages,
            max_tokens=300,
            temperature=0.7,
        )
        return response.choices[0].message.content
    except Exception as e:
        logger.error(f"Groq error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def fallback_response(emotion: str, distress_score: float) -> str:
    if distress_score > 0.7:
        return ("I can hear that you're going through something really difficult right now. "
                "Your feelings are completely valid. Please consider reaching out to a mental health "
                "professional or a trusted person in your life. You don't have to face this alone.")
    if emotion == "sadness":
        return ("It sounds like you're feeling sad. That's okay. Sometimes we all need to sit with "
                "those feelings. Would you like to talk about what's on your mind?")
    if emotion == "anger":
        return ("It sounds like something has frustrated or upset you. That's a completely natural "
                "response. Take a deep breath. I'm here to listen.")
    if emotion == "fear":
        return ("Feeling anxious or scared can be really overwhelming. You're safe here. "
                "Let's take this one step at a time together.")
    if emotion == "joy":
        return ("It's wonderful to hear something positive! Holding onto these moments matters. "
                "What's making you feel good today?")
    return ("Thank you for sharing that with me. I'm here to listen and support you. "
            "Would you like to tell me more about how you're feeling?")


@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    session_id = req.session_id or str(uuid.uuid4())
    emotion, distress_score, all_scores = detect_emotion(req.message)
    reply = generate_response(req.message, emotion, distress_score, sessions[session_id])

    timestamp = datetime.now().isoformat()
    sessions[session_id].append({"user": req.message, "bot": reply})
    session_analytics[session_id].append({
        "timestamp": timestamp,
        "emotion": emotion,
        "distress_score": distress_score,
        "scores": all_scores,
        "message_preview": req.message[:50]
    })

    return ChatResponse(
        reply=reply,
        emotion=emotion,
        distress_score=distress_score,
        session_id=session_id,
        timestamp=timestamp,
    )


@app.get("/analytics/{session_id}", response_model=AnalyticsResponse)
async def get_analytics(session_id: str):
    data = session_analytics.get(session_id, [])
    if not data:
        raise HTTPException(status_code=404, detail="Session not found")

    emotion_counts = defaultdict(int)
    total_distress = 0.0
    for entry in data:
        emotion_counts[entry["emotion"]] += 1
        total_distress += entry["distress_score"]

    return AnalyticsResponse(
        session_id=session_id,
        total_messages=len(data),
        emotion_distribution=dict(emotion_counts),
        avg_distress=round(total_distress / len(data), 4),
        timeline=data,
    )


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "model": "j-hartmann/emotion-english-distilroberta-base",
        "llm": "groq/llama-3.1-8b-instant" if groq_client else "fallback mode (no API key)"
    }


@app.get("/app", response_class=HTMLResponse)
async def serve_app():
    frontend_path = os.path.join(os.path.dirname(__file__), "..", "frontend", "index.html")
    with open(frontend_path, "r") as f:
        return f.read()


@app.get("/dashboard", response_class=HTMLResponse)
async def serve_dashboard():
    frontend_path = os.path.join(os.path.dirname(__file__), "..", "frontend", "dashboard.html")
    with open(frontend_path, "r") as f:
        return f.read()