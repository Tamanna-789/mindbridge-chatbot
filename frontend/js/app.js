// MindBridge Chat App

const API = "http://localhost:8000";
let sessionId = localStorage.getItem("mb_session") || "";
let msgCount = 0;
let totalDistress = 0;
let emotionCounts = {};

const chatWindow = document.getElementById("chat-window");
const msgInput = document.getElementById("msg-input");
const sendBtn = document.getElementById("send-btn");

// Emotion emoji map
const EMOJI = {
  joy: "😊", sadness: "😢", anger: "😠",
  fear: "😰", disgust: "😣", surprise: "😲", neutral: "😐"
};

const COLORS = {
  joy: "#5a7a52", sadness: "#4a6a8a", anger: "#c0524a",
  fear: "#8a6a4a", disgust: "#6a7a4a", surprise: "#7a5a8a", neutral: "#8a7a6a"
};

// Check API health
async function checkHealth() {
  try {
    const res = await fetch(`${API}/health`);
    if (res.ok) {
      document.getElementById("status-dot").className = "status-dot online";
      document.getElementById("status-text").textContent = "Connected";
    } else throw new Error();
  } catch {
    document.getElementById("status-dot").className = "status-dot offline";
    document.getElementById("status-text").textContent = "API offline";
  }
}

// Auto resize textarea
msgInput.addEventListener("input", () => {
  msgInput.style.height = "auto";
  msgInput.style.height = Math.min(msgInput.scrollHeight, 120) + "px";
});

// Enter to send
msgInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Append message bubble
function appendMessage(text, type, emotion = null, distress = null, time = null) {
  const welcome = chatWindow.querySelector(".welcome-msg");
  if (welcome) welcome.remove();

  const row = document.createElement("div");
  row.className = `msg-row ${type}`;

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = type === "bot" ? "☀" : "You"[0];

  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  bubble.textContent = text;

  const meta = document.createElement("div");
  meta.className = "msg-meta";

  const timeStr = time ? new Date(time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  if (type === "bot" && emotion) {
    const tag = document.createElement("div");
    tag.className = "emotion-tag";
    tag.textContent = `${EMOJI[emotion] || "🙂"} ${emotion}`;
    if (distress !== null) tag.textContent += `  ${Math.round(distress * 100)}% distress`;
    bubble.appendChild(tag);
    meta.textContent = timeStr;
  } else {
    meta.textContent = timeStr;
  }

  row.appendChild(avatar);
  const msgWrap = document.createElement("div");
  msgWrap.appendChild(bubble);
  msgWrap.appendChild(meta);
  row.appendChild(msgWrap);

  chatWindow.appendChild(row);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

// Show typing indicator
function showTyping() {
  const row = document.createElement("div");
  row.className = "msg-row bot";
  row.id = "typing-row";

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = "☀";

  const indicator = document.createElement("div");
  indicator.className = "typing-indicator";
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement("div");
    dot.className = "typing-dot";
    indicator.appendChild(dot);
  }

  row.appendChild(avatar);
  row.appendChild(indicator);
  chatWindow.appendChild(row);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

function removeTyping() {
  const row = document.getElementById("typing-row");
  if (row) row.remove();
}

// Update sidebar stats
function updateSidebar(emotion, distress) {
  document.getElementById("emotion-emoji").textContent = EMOJI[emotion] || "🙂";
  document.getElementById("emotion-label").textContent = emotion;

  const pct = Math.round(distress * 100);
  document.getElementById("distress-fill").style.width = pct + "%";
  document.getElementById("distress-pct").textContent = pct + "%";

  // Color distress bar
  const fill = document.getElementById("distress-fill");
  if (pct >= 70) fill.style.background = "#c0524a";
  else if (pct >= 40) fill.style.background = "#b87a30";
  else fill.style.background = "#5a7a52";

  // Update stats
  msgCount++;
  totalDistress += distress;
  emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;

  document.getElementById("msg-count").textContent = msgCount;
  document.getElementById("avg-distress").textContent = Math.round((totalDistress / msgCount) * 100) + "%";

  const topEmotion = Object.entries(emotionCounts).sort((a, b) => b[1] - a[1])[0][0];
  document.getElementById("top-emotion").textContent = topEmotion;
}

// Send message
async function sendMessage() {
  const text = msgInput.value.trim();
  if (!text) return;

  sendBtn.disabled = true;
  msgInput.value = "";
  msgInput.style.height = "auto";

  appendMessage(text, "user");
  showTyping();

  try {
    const res = await fetch(`${API}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, session_id: sessionId }),
    });

    if (!res.ok) throw new Error("API error");
    const data = await res.json();

    sessionId = data.session_id;
    localStorage.setItem("mb_session", sessionId);

    removeTyping();
    appendMessage(data.reply, "bot", data.emotion, data.distress_score, data.timestamp);
    updateSidebar(data.emotion, data.distress_score);

  } catch (err) {
    removeTyping();
    appendMessage("Sorry, I'm having trouble connecting. Please make sure the backend is running.", "bot");
  }

  sendBtn.disabled = false;
  msgInput.focus();
}

// Init
checkHealth();
setInterval(checkHealth, 15000);
