/* ============================================================
   StadiumAI — Frontend Application Logic
   ============================================================ */

"use strict";

// ── DOM refs ──────────────────────────────────────────────────
const messagesEl    = document.getElementById("messages");
const welcomeEl     = document.getElementById("welcome");
const typingEl      = document.getElementById("typing-indicator");
const inputEl       = document.getElementById("user-input");
const sendBtn       = document.getElementById("send-btn");
const micBtn        = document.getElementById("mic-btn");
const inputForm     = document.getElementById("input-form");
const chipsContainer= document.getElementById("chips-container");
const langSelect    = document.getElementById("lang-select");

// ── State ─────────────────────────────────────────────────────
let isLoading = false;
let recognition = null;
let micListening = false;

// ── Language detection (lightweight heuristic) ────────────────
/**
 * Returns a human-readable language label from the reply text.
 * Detects common Unicode script ranges for a UX badge.
 */
function detectLanguage(text) {
  if (!text) return null;
  // Hindi / Devanagari
  if (/[\u0900-\u097F]/.test(text)) return { code: "HI", color: "#f59e0b" }; // orange
  // Arabic
  if (/[\u0600-\u06FF]/.test(text)) return { code: "AR", color: "#10b981" };
  // CJK (Chinese/Japanese/Korean)
  if (/[\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/.test(text)) return { code: "CJK", color: "#ef4444" };
  // Cyrillic (Russian etc.)
  if (/[\u0400-\u04FF]/.test(text)) return { code: "RU", color: "#8ba3c7" };
  // Greek
  if (/[\u0370-\u03FF]/.test(text)) return { code: "EL", color: "#8ba3c7" };
  // Thai
  if (/[\u0E00-\u0E7F]/.test(text)) return { code: "TH", color: "#8ba3c7" };
  // Spanish markers
  if (/\b(el|la|los|las|de|que|en|es|para|con|por)\b/i.test(text) && /[áéíóúñ¿¡]/i.test(text)) return { code: "ES", color: "#2563eb" }; // blue
  // French markers
  if (/\b(le|la|les|de|du|que|est|pour|avec|vous)\b/i.test(text) && /[àâéèêëîïôùûü]/i.test(text)) return { code: "FR", color: "#06b6d4" }; // cyan
  // Portuguese markers
  if (/[ãõçà]/i.test(text) && /\b(o|a|os|as|de|que|em|é|para|com)\b/i.test(text)) return { code: "PT", color: "#f59e0b" }; // yellow
  // German markers
  if (/\b(der|die|das|und|in|ist|für|mit|Sie|nicht)\b/.test(text) && /[äöüß]/.test(text)) return { code: "DE", color: "#10b981" };
  // Default
  return { code: "EN", color: "#10b981" }; // green
}

// ── Timestamp util ────────────────────────────────────────────
function getTimestamp() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// ── Minimal markdown renderer ─────────────────────────────────
/**
 * Converts a small subset of markdown to safe HTML for bot replies.
 * Handles **bold**, *italic*, bullet lists, and newlines.
 */
function renderMarkdown(text) {
  // Escape HTML to prevent XSS
  let safeText = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Bullet lists: lines starting with * or - or •
  const lines = safeText.split("\n");
  const result = [];
  let inList = false;
  
  for (const line of lines) {
    const trimmed = line.trim();
    const listMatch = trimmed.match(/^[\*\-•]\s+(.*)$/);
    if (listMatch) {
      if (!inList) { result.push("<ul>"); inList = true; }
      // Apply inline styles to the list item content
      let content = listMatch[1];
      content = content.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
      content = content.replace(/\*(.*?)\*/g, "<em>$1</em>");
      result.push(`<li>${content}</li>`);
    } else {
      if (inList) { result.push("</ul>"); inList = false; }
      if (trimmed === "") {
        result.push("<br/>");
      } else {
        let content = line;
        content = content.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
        content = content.replace(/\*(.*?)\*/g, "<em>$1</em>");
        result.push(`<span>${content}</span><br/>`);
      }
    }
  }
  if (inList) result.push("</ul>");

  return result.join("");
}

// ── Append a message bubble ───────────────────────────────────
function appendMessage(role, text, { isError = false } = {}) {
  // Hide welcome screen on first message
  if (welcomeEl) {
    welcomeEl.style.display = "none";
  }

  const row = document.createElement("div");
  row.className = `message-row ${role}`;

  const contentWrap = document.createElement("div");
  contentWrap.className = "msg-content";

  const bubble = document.createElement("div");
  bubble.className = `bubble${isError ? " error" : ""}`;

  if (role === "bot") {
    bubble.innerHTML = renderMarkdown(text);
  } else {
    // User text — plain, escaped
    bubble.textContent = text;
  }

  const meta = document.createElement("div");
  meta.className = "msg-meta";
  meta.innerHTML = `<span>${getTimestamp()}</span>`;

  // Language badge for bot replies
  if (role === "bot" && !isError) {
    const pinned = langSelect && langSelect.value !== "auto" ? langSelect.value : null;
    let langInfo = null;

    if (pinned) {
      const labels = {
        en: { code: "EN", color: "#10b981" },
        es: { code: "ES", color: "#2563eb" },
        hi: { code: "HI", color: "#f59e0b" },
        pt: { code: "PT", color: "#f59e0b" },
        ja: { code: "JA", color: "#ef4444" },
        fr: { code: "FR", color: "#06b6d4" },
        ar: { code: "AR", color: "#10b981" }
      };
      langInfo = labels[pinned] || { code: pinned.toUpperCase(), color: "#8ba3c7" };
      langInfo.code = "📌 " + langInfo.code;
    } else {
      langInfo = detectLanguage(text);
    }

    if (langInfo) {
      const badge = document.createElement("span");
      badge.className = "lang-badge";
      badge.setAttribute("aria-label", `Reply language: ${langInfo.code}`);
      
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.backgroundColor = langInfo.color;
      
      const textNode = document.createTextNode(` ${langInfo.code}`);
      
      badge.appendChild(dot);
      badge.appendChild(textNode);
      meta.appendChild(badge);
    }
  }

  contentWrap.appendChild(bubble);
  contentWrap.appendChild(meta);

  if (role === "bot") {
    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "⚽";
    row.appendChild(avatar);
  }

  row.appendChild(contentWrap);

  // Insert BEFORE the typing indicator
  messagesEl.insertBefore(row, typingEl);
  scrollToBottom();

  return row;
}

// ── Typing indicator ──────────────────────────────────────────
function showTyping() {
  typingEl.classList.add("visible");
  scrollToBottom();
}

function hideTyping() {
  typingEl.classList.remove("visible");
}

// ── Scroll to bottom ──────────────────────────────────────────
function scrollToBottom() {
  messagesEl.scrollTo({ top: messagesEl.scrollHeight, behavior: "smooth" });
}

// ── Set loading state ─────────────────────────────────────────
function setLoading(loading) {
  isLoading = loading;
  sendBtn.disabled = loading;
  inputEl.disabled = loading;
  if (loading) {
    showTyping();
  } else {
    hideTyping();
  }
}

// ── Send message to /chat ─────────────────────────────────────
async function sendMessage(text) {
  const trimmed = text.trim();
  if (!trimmed || isLoading) return;

  // Clear input, reset height
  inputEl.value = "";
  inputEl.style.height = "auto";

  // Render user message
  appendMessage("user", trimmed);
  setLoading(true);

  try {
    const payload = { 
      message: trimmed,
      pinned_language: langSelect ? langSelect.value : "auto"
    };

    const response = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      const errMsg = data.error || `Server error ${response.status}`;
      appendMessage("bot", `⚠️ ${errMsg}`, { isError: true });
    } else {
      appendMessage("bot", data.reply || "Sorry, I received an empty response.");
    }
  } catch (err) {
    appendMessage(
      "bot",
      "⚠️ Could not reach StadiumAI. Please check your connection and try again.",
      { isError: true }
    );
    console.error("[StadiumAI] Fetch error:", err);
  } finally {
    setLoading(false);
    inputEl.focus();
  }
}

// ── Form submit ───────────────────────────────────────────────
inputForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendMessage(inputEl.value);
});

// Send on Enter (Shift+Enter = newline)
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage(inputEl.value);
  }
});

// Auto-resize textarea
inputEl.addEventListener("input", () => {
  inputEl.style.height = "auto";
  inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + "px";
});

// ── Quick chips ───────────────────────────────────────────────
chipsContainer.addEventListener("click", (e) => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  const query = chip.dataset.query;
  if (query) {
    inputEl.value = query;
    sendMessage(query);
  }
});

// ── Web Speech API (voice input) ──────────────────────────────
function initMic() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    micBtn.disabled = true;
    micBtn.title = "Voice input not supported in this browser";
    console.warn("[StadiumAI] Web Speech API not available.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = ""; // Empty = auto-detect language from browser settings

  recognition.onstart = () => {
    micListening = true;
    micBtn.classList.add("listening");
    micBtn.title = "Listening… click to stop";
    micBtn.setAttribute("aria-label", "Stop voice input");
    micBtn.textContent = "⏹️";
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    inputEl.value = transcript;
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + "px";
    sendMessage(transcript);
  };

  recognition.onerror = (event) => {
    console.warn("[StadiumAI] Speech recognition error:", event.error);
    if (event.error !== "no-speech" && event.error !== "aborted") {
      appendMessage("bot", "🎙️ Voice input error: " + event.error + ". Please type your question instead.", { isError: true });
    }
  };

  recognition.onend = () => {
    micListening = false;
    micBtn.classList.remove("listening");
    micBtn.title = "Voice input";
    micBtn.setAttribute("aria-label", "Start voice input");
    micBtn.textContent = "🎙️";
  };
}

micBtn.addEventListener("click", () => {
  if (!recognition) return;
  if (micListening) {
    recognition.stop();
  } else {
    try {
      recognition.start();
    } catch (err) {
      console.warn("[StadiumAI] Could not start mic:", err);
    }
  }
});

// ── Init ──────────────────────────────────────────────────────
initMic();
inputEl.focus();
