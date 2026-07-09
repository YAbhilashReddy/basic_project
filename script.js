const STORAGE_KEYS = {
  theme: "nova-ai-theme",
  chats: "nova-ai-chats",
  activeChat: "nova-ai-active-chat"
};

const elements = {
  sidebar: document.querySelector(".sidebar"),
  sidebarOverlay: document.getElementById("sidebarOverlay"),
  openSidebarBtn: document.getElementById("openSidebarBtn"),
  closeSidebarBtn: document.getElementById("closeSidebarBtn"),
  sidebarToggleBtn: document.getElementById("sidebarToggleBtn"),
  mobileSidebarToggleBtn: document.getElementById("mobileSidebarToggleBtn"),
  newChatBtn: document.getElementById("newChatBtn"),
  clearHistoryBtn: document.getElementById("clearHistoryBtn"),
  themeToggleBtn: document.getElementById("themeToggleBtn"),
  themeToggleTopBtn: document.getElementById("themeToggleTopBtn"),
  chatSearch: document.getElementById("chatSearch"),
  chatHistoryList: document.getElementById("chatHistoryList"),
  currentChatTitle: document.getElementById("currentChatTitle"),
  welcomeScreen: document.getElementById("welcomeScreen"),
  messagesContainer: document.getElementById("messagesContainer"),
  typingIndicator: document.getElementById("typingIndicator"),
  chatForm: document.getElementById("chatForm"),
  messageInput: document.getElementById("messageInput"),
  sendBtn: document.getElementById("sendBtn")
};

const defaultChats = [
  {
    id: crypto.randomUUID(),
    title: "Product launch ideas",
    updatedAt: Date.now() - 86400000,
    messages: [
      {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "Welcome back. I can help you outline launches, write copy, or generate code. Try asking me for a table, list, or code block.",
        time: new Date(Date.now() - 86400000).toISOString()
      }
    ]
  }
];

let chats = loadChats();
let activeChatId = loadActiveChatId() || chats[0].id;
let isSending = false;

init();

function init() {
  applyTheme(loadTheme());
  ensureActiveChatExists();
  renderSidebar();
  renderActiveChat();
  bindEvents();
  updateSendState();
  autoResizeTextarea();
}

function bindEvents() {
  elements.chatForm.addEventListener("submit", handleSubmit);
  elements.messageInput.addEventListener("input", handleInputChange);
  elements.messageInput.addEventListener("keydown", handleInputKeydown);
  elements.newChatBtn.addEventListener("click", createChat);
  elements.clearHistoryBtn.addEventListener("click", clearChats);
  elements.themeToggleBtn.addEventListener("click", toggleTheme);
  elements.themeToggleTopBtn.addEventListener("click", toggleTheme);
  elements.sidebarToggleBtn.addEventListener("click", openSidebar);
  elements.mobileSidebarToggleBtn.addEventListener("click", openSidebar);
  elements.openSidebarBtn.addEventListener("click", openSidebar);
  elements.closeSidebarBtn.addEventListener("click", closeSidebar);
  elements.sidebarOverlay.addEventListener("click", closeSidebar);
  elements.chatSearch.addEventListener("input", renderSidebar);

  document.addEventListener("click", (event) => {
    const promptButton = event.target.closest("[data-prompt]");
    if (promptButton) {
      elements.messageInput.value = promptButton.dataset.prompt;
      updateSendState();
      autoResizeTextarea();
      elements.messageInput.focus();
      return;
    }

    const actionButton = event.target.closest("[data-action]");
    if (!actionButton) return;

    const messageId = actionButton.closest(".message")?.dataset.messageId;
    if (!messageId) return;

    const chat = getActiveChat();
    const messageIndex = chat.messages.findIndex((message) => message.id === messageId);
    if (messageIndex === -1) return;

    handleMessageAction(actionButton.dataset.action, chat, messageIndex, actionButton);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 980) closeSidebar();
  });
}

function loadChats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.chats));
    if (Array.isArray(saved) && saved.length) return saved;
  } catch (error) {
    console.warn("Failed to parse chats, using defaults.", error);
  }
  saveChats(defaultChats);
  return structuredClone(defaultChats);
}

function saveChats(nextChats) {
  localStorage.setItem(STORAGE_KEYS.chats, JSON.stringify(nextChats));
}

function loadActiveChatId() {
  return localStorage.getItem(STORAGE_KEYS.activeChat);
}

function saveActiveChatId(id) {
  localStorage.setItem(STORAGE_KEYS.activeChat, id);
}

function loadTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  if (savedTheme === "dark" || savedTheme === "light") return savedTheme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(STORAGE_KEYS.theme, theme);
}

function toggleTheme() {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
}

function ensureActiveChatExists() {
  if (!chats.some((chat) => chat.id === activeChatId)) {
    activeChatId = chats[0].id;
  }
  saveActiveChatId(activeChatId);
}

function getActiveChat() {
  return chats.find((chat) => chat.id === activeChatId) || chats[0];
}

function createChat() {
  const newChat = {
    id: crypto.randomUUID(),
    title: "New chat",
    updatedAt: Date.now(),
    messages: []
  };

  chats = [newChat, ...chats];
  activeChatId = newChat.id;
  saveChats(chats);
  saveActiveChatId(activeChatId);
  renderSidebar();
  renderActiveChat();
  closeSidebar();
}

function clearChats() {
  chats = [
    {
      id: crypto.randomUUID(),
      title: "New chat",
      updatedAt: Date.now(),
      messages: []
    }
  ];
  activeChatId = chats[0].id;
  saveChats(chats);
  saveActiveChatId(activeChatId);
  renderSidebar();
  renderActiveChat();
}

function renderSidebar() {
  const query = elements.chatSearch.value.trim().toLowerCase();
  elements.chatHistoryList.innerHTML = "";

  const filteredChats = chats.filter((chat) => {
    if (!query) return true;
    return [chat.title, ...chat.messages.map((message) => message.content)].join(" ").toLowerCase().includes(query);
  });

  if (!filteredChats.length) {
    elements.chatHistoryList.innerHTML = '<li class="chat-history__meta">No chats matched your search.</li>';
    return;
  }

  filteredChats.forEach((chat) => {
    const latestMessage = chat.messages.at(-1);
    const item = document.createElement("li");
    item.className = chat.id === activeChatId ? "is-active" : "";
    item.innerHTML = `
      <button type="button" class="chat-history__title" data-chat-id="${chat.id}">
        <strong>${escapeHtml(chat.title)}</strong>
        <span>${escapeHtml(latestMessage ? latestMessage.content : "Empty conversation")}</span>
      </button>
      <span class="chat-history__meta">${formatRelativeTime(chat.updatedAt)}</span>
    `;
    elements.chatHistoryList.appendChild(item);
  });

  elements.chatHistoryList.querySelectorAll("[data-chat-id]").forEach((button) => {
    button.addEventListener("click", () => {
      activeChatId = button.dataset.chatId;
      saveActiveChatId(activeChatId);
      renderSidebar();
      renderActiveChat();
      closeSidebar();
    });
  });
}

function renderActiveChat() {
  const chat = getActiveChat();
  elements.currentChatTitle.textContent = chat.title;
  elements.messagesContainer.innerHTML = "";
  elements.welcomeScreen.hidden = chat.messages.length > 0;

  chat.messages.forEach((message) => appendMessage(message, false));
  scrollToBottom(false);
}

function appendMessage(message, shouldScroll = true) {
  const messageEl = document.createElement("article");
  messageEl.className = `message message--${message.role}`;
  messageEl.dataset.messageId = message.id;

  const timestamp = message.time ? formatClock(message.time) : formatClock(new Date());
  const content = renderMarkdown(message.content);

  messageEl.innerHTML = `
    <div class="message__bubble">
      <div class="message__content">${content}</div>
    </div>
    <div class="message__meta">
      <span>${message.role === "user" ? "You" : "Nova AI"}</span>
      <span>•</span>
      <span>${timestamp}</span>
      ${message.role === "assistant" ? `
        <div class="message__actions">
          <button class="message__action-btn" type="button" data-action="copy" aria-label="Copy message">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 9V7.5A2.5 2.5 0 0 1 11.5 5h5A2.5 2.5 0 0 1 19 7.5v5A2.5 2.5 0 0 1 16.5 15H15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><rect x="5" y="9" width="10" height="10" rx="2" stroke="currentColor" stroke-width="1.7"/></svg>
          </button>
          <button class="message__action-btn" type="button" data-action="regenerate" aria-label="Regenerate response">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 12a8 8 0 1 1-2.2-5.5M20 5v4h-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button class="message__action-btn" type="button" data-action="like" aria-label="Like message">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7 21V10M3 13h4.2a2 2 0 0 0 1.8-1.1l3-5.9a2 2 0 0 1 3.8.8V11h4.8a2 2 0 0 1 2 2.2l-.7 5a2 2 0 0 1-2 1.8H9.2A2.2 2.2 0 0 1 7 17.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button class="message__action-btn" type="button" data-action="dislike" aria-label="Dislike message">
            <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7 3v11M3 11h4.2a2 2 0 0 1 1.8 1.1l3 5.9a2 2 0 0 0 3.8-.8V13h4.8a2 2 0 0 0 2-2.2l-.7-5A2 2 0 0 0 19.9 4H9.2A2.2 2.2 0 0 0 7 6.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
      ` : ""}
    </div>
  `;

  elements.messagesContainer.appendChild(messageEl);
  if (shouldScroll) scrollToBottom(true);
}

async function handleSubmit(event) {
  event.preventDefault();
  const text = elements.messageInput.value.trim();
  if (!text || isSending) return;

  const chat = getActiveChat();
  if (!chat.messages.length) {
    chat.title = createTitle(text);
    elements.currentChatTitle.textContent = chat.title;
  }

  const userMessage = {
    id: crypto.randomUUID(),
    role: "user",
    content: text,
    time: new Date().toISOString()
  };

  chat.messages.push(userMessage);
  chat.updatedAt = Date.now();
  saveChats(chats);
  renderSidebar();
  appendMessage(userMessage);

  elements.messageInput.value = "";
  updateSendState();
  autoResizeTextarea();

  isSending = true;
  showTyping(true);

  const assistantMessage = await generateAssistantReply(text, chat.messages);
  showTyping(false);

  chat.messages.push(assistantMessage);
  chat.updatedAt = Date.now();
  saveChats(chats);
  renderSidebar();
  appendMessage(assistantMessage);

  isSending = false;
  updateSendState();
}

function handleInputChange() {
  updateSendState();
  autoResizeTextarea();
}

function handleInputKeydown(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    elements.chatForm.requestSubmit();
  }
}

function updateSendState() {
  elements.sendBtn.disabled = !elements.messageInput.value.trim() || isSending;
}

function autoResizeTextarea() {
  const textarea = elements.messageInput;
  textarea.style.height = "auto";
  textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
}

function showTyping(visible) {
  elements.typingIndicator.hidden = !visible;
  if (visible) scrollToBottom(true);
}

async function generateAssistantReply(userText, history) {
  await wait(950);
  const lowered = userText.toLowerCase();

  let content = `Here is a polished response for: ${escapeMarkdown(userText)}`;

  if (lowered.includes("table")) {
    content = [
      "Here is a structured summary:",
      "",
      "| Item | Details |",
      "| --- | --- |",
      "| Goal | Deliver a premium UI |",
      "| Focus | Clarity, speed, and polish |",
      "| Result | A responsive assistant experience |",
      "",
      "- Responsive layout",
      "- Smooth interactions",
      "- Strong visual hierarchy"
    ].join("\n");
  } else if (lowered.includes("code") || lowered.includes("javascript") || lowered.includes("function")) {
    content = [
      "You can use a lightweight utility like this:",
      "",
      "```js",
      "function debounce(fn, wait) {",
      "  let timerId;",
      "  return (...args) => {",
      "    clearTimeout(timerId);",
      "    timerId = setTimeout(() => fn(...args), wait);",
      "  };",
      "}",
      "```",
      "",
      "Use it to reduce repeated work while keeping the UX smooth."
    ].join("\n");
  } else if (lowered.includes("checklist") || lowered.includes("bullet")) {
    content = [
      "A simple checklist works well:",
      "",
      "- Define the goal",
      "- Break it into clear steps",
      "- Keep the interface responsive",
      "- Add subtle motion",
      "- Validate the final result"
    ].join("\n");
  } else if (lowered.includes("plan") || lowered.includes("launch")) {
    content = [
      "Launch outline:",
      "",
      "1. Polish the core experience",
      "2. Test across desktop and mobile",
      "3. Collect feedback from early users",
      "4. Track retention and response quality",
      "5. Iterate on the highest-friction steps"
    ].join("\n");
  } else if (lowered.includes("css grid")) {
    content = [
      "CSS Grid is ideal for two-dimensional layouts.",
      "",
      "| Feature | Benefit |",
      "| --- | --- |",
      "| Rows and columns | Control both axes |",
      "| Gap | Consistent spacing |",
      "| minmax() | Flexible responsive tracks |",
      "",
      "```css",
      "display: grid;",
      "grid-template-columns: repeat(3, minmax(0, 1fr));",
      "gap: 16px;",
      "```",
      "",
      "Use it when you need structured card layouts or dashboards."
    ].join("\n");
  } else if (history.length > 2) {
    content = "I can help with that. Try asking for a table, a code block, a bullet list, or a concise plan, and I’ll format the reply accordingly.";
  }

  return {
    id: crypto.randomUUID(),
    role: "assistant",
    content,
    time: new Date().toISOString()
  };
}

function handleMessageAction(action, chat, messageIndex, button) {
  const message = chat.messages[messageIndex];

  if (action === "copy") {
    navigator.clipboard.writeText(stripMarkdown(message.content));
    pulseButton(button, "Copied");
    return;
  }

  if (action === "like" || action === "dislike") {
    message.feedback = message.feedback === action ? null : action;
    saveChats(chats);
    updateReactionButtons(message.id, message.feedback);
    return;
  }

  if (action === "regenerate") {
    const latestUserMessage = [...chat.messages].reverse().find((item) => item.role === "user");
    if (!latestUserMessage) return;
    regenerateAssistantReply(chat, messageIndex, latestUserMessage.content);
  }
}

async function regenerateAssistantReply(chat, messageIndex, userText) {
  showTyping(true);
  isSending = true;
  updateSendState();

  const replacement = await generateAssistantReply(userText, chat.messages);
  showTyping(false);

  chat.messages.splice(messageIndex, 1, replacement);
  chat.updatedAt = Date.now();
  saveChats(chats);
  renderSidebar();
  renderActiveChat();

  isSending = false;
  updateSendState();
}

function updateReactionButtons(messageId, feedback) {
  const messageEl = document.querySelector(`[data-message-id="${messageId}"]`);
  if (!messageEl) return;

  const likeBtn = messageEl.querySelector('[data-action="like"]');
  const dislikeBtn = messageEl.querySelector('[data-action="dislike"]');
  likeBtn?.classList.toggle("is-active-like", feedback === "like");
  dislikeBtn?.classList.toggle("is-active-dislike", feedback === "dislike");
}

function pulseButton(button, label) {
  const originalLabel = button.getAttribute("aria-label");
  button.setAttribute("aria-label", label);
  button.style.transform = "scale(0.94)";
  setTimeout(() => {
    button.style.transform = "";
    button.setAttribute("aria-label", originalLabel);
  }, 700);
}

function openSidebar() {
  elements.sidebar.classList.add("is-open");
  elements.sidebarOverlay.hidden = false;
}

function closeSidebar() {
  elements.sidebar.classList.remove("is-open");
  elements.sidebarOverlay.hidden = true;
}

function scrollToBottom(smooth) {
  elements.messagesContainer.parentElement.scrollTo({
    top: elements.messagesContainer.parentElement.scrollHeight,
    behavior: smooth ? "smooth" : "auto"
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatClock(dateValue) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(dateValue));
}

function formatRelativeTime(dateValue) {
  const diff = Date.now() - Number(dateValue);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function createTitle(text) {
  return text.replace(/\s+/g, " ").trim().split(" ").slice(0, 6).join(" ");
}

function renderMarkdown(input) {
  const lines = input.replace(/\r/g, "").split("\n");
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (line.startsWith("```")) {
      const codeLines = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }
      blocks.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      index += 1;
      continue;
    }

    if (/^\|.*\|$/.test(line) && index + 1 < lines.length && /^\|[\s\-:|]+\|$/.test(lines[index + 1])) {
      const tableLines = [line];
      index += 2;
      while (index < lines.length && /^\|.*\|$/.test(lines[index])) {
        tableLines.push(lines[index]);
        index += 1;
      }
      blocks.push(renderTable(tableLines));
      continue;
    }

    if (/^[-*] /.test(line)) {
      const items = [];
      while (index < lines.length && /^[-*] /.test(lines[index])) {
        items.push(`<li>${formatInline(lines[index].replace(/^[-*] /, ""))}</li>`);
        index += 1;
      }
      blocks.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\d+\. /.test(line)) {
      const items = [];
      while (index < lines.length && /^\d+\. /.test(lines[index])) {
        items.push(`<li>${formatInline(lines[index].replace(/^\d+\. /, ""))}</li>`);
        index += 1;
      }
      blocks.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    if (line.startsWith("> ")) {
      const quoteLines = [];
      while (index < lines.length && lines[index].startsWith("> ")) {
        quoteLines.push(formatInline(lines[index].replace(/^> /, "")));
        index += 1;
      }
      blocks.push(`<blockquote>${quoteLines.join("<br>")}</blockquote>`);
      continue;
    }

    if (/^### /.test(line)) {
      blocks.push(`<h3>${formatInline(line.replace(/^### /, ""))}</h3>`);
      index += 1;
      continue;
    }

    if (/^## /.test(line)) {
      blocks.push(`<h2>${formatInline(line.replace(/^## /, ""))}</h2>`);
      index += 1;
      continue;
    }

    if (/^# /.test(line)) {
      blocks.push(`<h1>${formatInline(line.replace(/^# /, ""))}</h1>`);
      index += 1;
      continue;
    }

    const paragraph = [];
    while (index < lines.length && lines[index].trim() && !lines[index].startsWith("```") && !/^\|.*\|$/.test(lines[index]) && !/^[-*] /.test(lines[index]) && !/^\d+\. /.test(lines[index]) && !lines[index].startsWith("> ") && !/^#{1,3} /.test(lines[index])) {
      paragraph.push(formatInline(lines[index]));
      index += 1;
    }
    blocks.push(`<p>${paragraph.join("<br>")}</p>`);
  }

  return blocks.join("");
}

function renderTable(lines) {
  const rows = lines.map((line) => line.split("|").filter(Boolean).map((cell) => cell.trim()));
  const headers = rows[0] || [];
  const bodyRows = rows.slice(2);
  const headHtml = headers.map((header) => `<th>${formatInline(header)}</th>`).join("");
  const bodyHtml = bodyRows.map((row) => `<tr>${row.map((cell) => `<td>${formatInline(cell)}</td>`).join("")}</tr>`).join("");
  return `<table><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`;
}

function formatInline(text) {
  const escaped = escapeHtml(text);
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(?<!\*)\*(.+?)\*(?!\*)/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function escapeMarkdown(value) {
  return value.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\*/g, "\\*").replace(/_/g, "\\_");
}

function stripMarkdown(value) {
  return value.replace(/```([\s\S]*?)```/g, "$1").replace(/<[^>]+>/g, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").replace(/`(.+?)`/g, "$1").trim();
}