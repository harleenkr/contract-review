// n8n test URLs: each answers one request after you click "Execute workflow" in n8n.
// For everyday use, publish the workflows and change /webhook-test/ to /webhook/.
const { INGEST_URL, CHAT_URL } = window.APP_CONFIG || {}; // set in config.js
const TIMEOUT_MS = 120000;

const fileInput = document.getElementById("file-input");
const dropZone = document.getElementById("drop-zone");
const contractBody = document.getElementById("contract-body");
const pdfViewer = document.getElementById("pdf-viewer");
const fileInfo = document.getElementById("file-info");
const fileName = document.getElementById("file-name");
const uploadError = document.getElementById("upload-error");
const indexStatus = document.getElementById("index-status");
const replaceBtn = document.getElementById("replace-btn");
const removeBtn = document.getElementById("remove-btn");

const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const sendBtn = document.getElementById("send-btn");
const messages = document.getElementById("messages");
const emptyState = document.getElementById("empty-state");

// ---------- Upload ----------

// The preview uses a local object URL; a copy is uploaded for indexing as soon as it is added.
let pdfUrl = null;
let isIndexing = false;
let isIndexed = false; // true once the backend has the current contract
let isWaiting = false;
let contractName = "Untitled contract"; // used to group saved chats

function isPdf(file) {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

function showError(text) {
  uploadError.textContent = text;
  uploadError.hidden = !text;
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// File name without its extension.
function contractNameFrom(file) {
  return file.name.replace(/\.[^.]+$/, "").trim() || "Untitled contract";
}

// The chat opens only when the current contract has been indexed.
function updateControls() {
  chatInput.disabled = !isIndexed;
  indexStatus.hidden = !isIndexing;
  // One upload at a time: a slow earlier one could overwrite a newer one in the shared store.
  replaceBtn.disabled = isIndexing;
  removeBtn.disabled = isIndexing;
  updateSendButton();
}

async function ingest(file) {
  const body = new FormData();
  body.append("data", file, file.name);

  isIndexing = true;
  updateControls();
  try {
    const reply = await fetch(INGEST_URL, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!reply.ok) throw new Error(`Indexing failed (${reply.status}).`);
    isIndexed = true;
  } catch (error) {
    let reason = 'Could not reach the indexing service.';
    if (error.name === "TimeoutError") reason = "Indexing took too long.";
    else if (error.message.startsWith("Indexing failed")) reason = error.message;
    showError(`${reason} In n8n, click "Execute workflow" (test URL), then click Replace to upload again.`);
  }
  isIndexing = false;
  updateControls();
  if (isIndexed) chatInput.focus();
}

function loadFile(file) {
  if (!file || isIndexing) return;

  if (!isPdf(file)) {
    showError(`"${file.name}" is not a PDF. Please choose a PDF file.`);
    return;
  }

  showError("");
  clearPdf();
  pdfUrl = URL.createObjectURL(file);
  // Viewer hints: hide the thumbnail sidebar and fit the page to the column width.
  pdfViewer.src = `${pdfUrl}#navpanes=0&view=FitH`;
  pdfViewer.hidden = false;
  dropZone.hidden = true;
  fileName.textContent = `${file.name} · ${formatSize(file.size)}`;
  fileName.title = file.name;
  fileInfo.hidden = false;
  contractName = contractNameFrom(file);
  window.chatHistory?.restore(contractName);
  ingest(file);
}

function clearPdf() {
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = null;
  isIndexed = false;
  pdfViewer.removeAttribute("src");
  pdfViewer.hidden = true;
  dropZone.hidden = false;
  fileInfo.hidden = true;
  fileName.textContent = "";
  fileName.title = "";
  updateControls();
}

dropZone.addEventListener("click", () => fileInput.click());
replaceBtn.addEventListener("click", () => fileInput.click());
removeBtn.addEventListener("click", () => {
  clearPdf();
  showError("");
});

fileInput.addEventListener("change", () => {
  loadFile(fileInput.files[0]);
  fileInput.value = ""; // allows re-selecting the same file
});

// Stop the browser from opening a file that is dropped outside the upload area.
window.addEventListener("dragover", (event) => event.preventDefault());
window.addEventListener("drop", (event) => {
  event.preventDefault();
  contractBody.classList.remove("dragging");
});

window.addEventListener("dragenter", () => contractBody.classList.add("dragging"));
window.addEventListener("dragend", () => contractBody.classList.remove("dragging"));
window.addEventListener("dragleave", (event) => {
  // relatedTarget is null when the drag leaves the window.
  if (!event.relatedTarget) contractBody.classList.remove("dragging");
});

contractBody.addEventListener("drop", (event) => {
  loadFile(event.dataTransfer.files[0]);
});

// ---------- Chat ----------

function addMessage(text, role, container = messages) {
  const message = document.createElement("div");
  message.className = `message ${role}`;
  if (role === "assistant") {
    const label = document.createElement("span");
    label.className = "message-label";
    label.textContent = "Assistant";
    message.appendChild(label);
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text; // textContent keeps user input and webhook text from running as HTML
  message.appendChild(bubble);
  container.appendChild(message);
  container.scrollTop = container.scrollHeight;
  return message;
}

function addElement(parent, tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  parent.appendChild(element);
  return element;
}

// Puts the answer in the pending message, with citations and reasoning beneath it.
function showAnswer(message, answer) {
  message.querySelector(".bubble").textContent = answer.response;

  if (answer.citation.length) {
    const block = addElement(message, "div", "evidence");
    addElement(block, "p", "evidence-title", "Citations");
    const list = addElement(block, "ul", "citations");
    answer.citation.forEach((item) => addElement(list, "li", "citation", item));
  }

  if (answer.reasoning) {
    const block = addElement(message, "div", "evidence");
    addElement(block, "p", "evidence-title", "Reasoning");
    addElement(block, "p", "reasoning", answer.reasoning);
  }
}

// ---------- Webhook ----------

async function askWebhook(question) {
  const body = new FormData();
  body.append("message", question);

  let reply;
  let text;
  try {
    // No Content-Type header: the browser adds the multipart boundary itself.
    reply = await fetch(CHAT_URL, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS) });
    text = await reply.text();
  } catch (error) {
    if (error.name === "TimeoutError") {
      throw new Error("The review service took too long to answer. Please try again.");
    }
    throw new Error("Could not reach the review service. In n8n, click \"Execute workflow\" (test URL), then send again. Also check your connection.");
  }

  if (reply.status === 404) {
    throw new Error('The webhook is not listening (404). In n8n, click "Execute workflow", then send again.');
  }
  if (!reply.ok) {
    throw new Error(`The review service returned an error (${reply.status}). Check the execution in n8n.`);
  }

  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    answer = null;
  }
  const valid =
    answer !== null &&
    typeof answer.response === "string" &&
    typeof answer.reasoning === "string" &&
    Array.isArray(answer.citation) &&
    answer.citation.every((item) => typeof item === "string");
  if (!valid) {
    throw new Error("The review service replied in an unexpected format. Check the workflow's final response node.");
  }
  return answer;
}

// ---------- Composer ----------

function updateSendButton() {
  sendBtn.disabled = !isIndexed || isWaiting || !chatInput.value.trim();
}

chatInput.addEventListener("input", updateSendButton);

// Enter sends; Shift+Enter adds a new line.
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text || isWaiting) return;

  if (!isIndexed) {
    showError("Upload a PDF contract before sending a question.");
    return;
  }
  showError("");

  emptyState.hidden = true;
  addMessage(text, "user");
  const pending = addMessage("Reviewing the contract...", "assistant");
  pending.classList.add("pending");

  chatInput.value = "";
  isWaiting = true;
  updateSendButton();
  chatInput.focus();

  const askedAbout = contractName; // the contract may be replaced while waiting
  try {
    const answer = await askWebhook(text);
    showAnswer(pending, answer);
    window.chatHistory?.save(askedAbout, text, answer); // not awaited
  } catch (error) {
    pending.classList.add("failed");
    pending.querySelector(".bubble").textContent = error.message;
    if (!chatInput.value) chatInput.value = text; // lets the user resend without retyping
  }

  pending.classList.remove("pending");
  isWaiting = false;
  updateSendButton();
  // Show the start of the answer, even when the citations are long.
  pending.scrollIntoView({ block: "nearest" });
  if (pending.offsetHeight > messages.clientHeight) pending.scrollIntoView({ block: "start" });
});

updateControls(); // chat starts disabled
