// MindBridge Dashboard

const API = "http://localhost:8000";

const EMOTION_COLORS = {
  joy: "#5a7a52",
  sadness: "#4a6a8a",
  anger: "#c0524a",
  fear: "#8a6a4a",
  disgust: "#6a7a4a",
  surprise: "#7a5a8a",
  neutral: "#8a7a6a"
};

const EMOJI = {
  joy: "😊", sadness: "😢", anger: "😠",
  fear: "😰", disgust: "😣", surprise: "😲", neutral: "😐"
};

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

async function loadDashboard() {
  const sessionId = localStorage.getItem("mb_session");
  if (!sessionId) return;

  try {
    const res = await fetch(`${API}/analytics/${sessionId}`);
    if (!res.ok) return;
    const data = await res.json();

    document.getElementById("no-session").style.display = "none";
    document.getElementById("dashboard-content").style.display = "block";

    // Metrics
    document.getElementById("d-total").textContent = data.total_messages;
    document.getElementById("d-distress").textContent = Math.round(data.avg_distress * 100) + "%";
    document.getElementById("d-session").textContent = sessionId.slice(0, 8) + "...";

    const topEmotion = Object.entries(data.emotion_distribution).sort((a, b) => b[1] - a[1])[0];
    document.getElementById("d-top-emotion").textContent = `${EMOJI[topEmotion[0]] || ""} ${topEmotion[0]}`;

    renderEmotionChart(data.emotion_distribution);
    renderDistressChart(data.timeline);
    renderTimeline(data.timeline);

  } catch (err) {
    console.error("Dashboard error:", err);
  }
}

function renderEmotionChart(distribution) {
  const labels = Object.keys(distribution);
  const values = Object.values(distribution);
  const colors = labels.map(l => EMOTION_COLORS[l] || "#8a7a6a");

  new Chart(document.getElementById("emotion-chart"), {
    type: "doughnut",
    data: {
      labels: labels.map(l => l.charAt(0).toUpperCase() + l.slice(1)),
      datasets: [{
        data: values,
        backgroundColor: colors,
        borderColor: "#faf7f2",
        borderWidth: 3,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            font: { family: "DM Sans", size: 12 },
            color: "#6b5e4a",
            padding: 16,
          }
        }
      }
    }
  });
}

function renderDistressChart(timeline) {
  const labels = timeline.map((_, i) => `Msg ${i + 1}`);
  const values = timeline.map(t => Math.round(t.distress_score * 100));

  new Chart(document.getElementById("distress-chart"), {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Distress %",
        data: values,
        borderColor: "#5a7a52",
        backgroundColor: "rgba(90,122,82,0.08)",
        borderWidth: 2,
        pointBackgroundColor: "#5a7a52",
        pointRadius: 4,
        tension: 0.4,
        fill: true,
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: {
            callback: v => v + "%",
            font: { family: "DM Sans", size: 11 },
            color: "#9c8c76",
          },
          grid: { color: "#e4ddd0" }
        },
        x: {
          ticks: {
            font: { family: "DM Sans", size: 11 },
            color: "#9c8c76",
          },
          grid: { color: "#e4ddd0" }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

function renderTimeline(timeline) {
  const list = document.getElementById("timeline-list");
  list.innerHTML = "";

  timeline.slice().reverse().forEach(entry => {
    const item = document.createElement("div");
    item.className = "timeline-item";

    const time = new Date(entry.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    item.innerHTML = `
      <div class="timeline-emotion">${EMOJI[entry.emotion] || ""} ${entry.emotion}</div>
      <div class="timeline-text">${entry.message_preview}${entry.message_preview.length >= 50 ? "..." : ""}</div>
      <div class="timeline-score">${Math.round(entry.distress_score * 100)}% distress &nbsp; ${time}</div>
    `;

    list.appendChild(item);
  });
}

checkHealth();
loadDashboard();
