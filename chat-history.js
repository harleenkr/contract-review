// Saves answered questions, restores a contract's thread and shows the history dialog.
// Uses addMessage, addElement and showAnswer from app.js so saved chats look like live ones.
window.chatHistory = (() => {
  const TABLE = "chat_messages";
  const THREAD_LIMIT = 200;
  const PAGE = 1000;

  const dialog = document.getElementById("history-dialog");
  const body = document.getElementById("history-body");
  const title = document.getElementById("history-title");
  const backBtn = document.getElementById("history-back");

  let pendingSaves = Promise.resolve();
  let threadName = null; // contract whose saved messages are in the live chat
  let view = 0; // newest dialog request; older replies are ignored

  // Never throws and is never awaited by the chat: a failed save stays silent.
  function save(contractName, question, answer) {
    pendingSaves = pendingSaves
      .then(() =>
        db.insert(TABLE, {
          contract_name: contractName.slice(0, 300),
          question,
          response: answer.response,
          citation: answer.citation.length ? answer.citation : null,
          reasoning: answer.reasoning || null,
        })
      )
      .catch((error) => console.warn("Chat message was not saved:", error.message));
  }

  // The latest messages of one contract, oldest first.
  async function fetchThread(contractName) {
    await pendingSaves;
    const rows = await db.select(TABLE, {
      select: "question,response,citation,reasoning",
      contract_name: `eq.${contractName}`,
      order: "created_at.desc",
      limit: THREAD_LIMIT,
    });
    return rows.reverse();
  }

  function renderThread(rows) {
    const holder = document.createElement("div");
    rows.forEach((row) => {
      addMessage(row.question, "user", holder);
      showAnswer(addMessage("", "assistant", holder), {
        response: row.response,
        citation: row.citation || [],
        reasoning: row.reasoning || "",
      });
    });
    return [...holder.children];
  }

  // Called when a PDF is added. Re-adding the same contract keeps the thread as it is.
  async function restore(contractName) {
    if (contractName === threadName) return;
    threadName = contractName;
    messages.querySelectorAll(".message").forEach((message) => message.remove());
    emptyState.hidden = false;
    try {
      const rows = await fetchThread(contractName);
      if (threadName !== contractName || !rows.length) return;
      // Anything asked while this was loading stays below the saved messages.
      const firstLive = messages.querySelector(".message");
      renderThread(rows).forEach((node) => messages.insertBefore(node, firstLive));
      emptyState.hidden = true;
      messages.scrollTop = messages.scrollHeight;
    } catch (error) {
      threadName = null; // try again the next time the contract is added
      console.warn("Saved chat was not loaded:", error.message);
    }
  }

  // One entry per contract, most recently used first.
  async function fetchContracts() {
    await pendingSaves;
    const contracts = new Map();
    for (let offset = 0; offset < PAGE * 20; offset += PAGE) {
      const rows = await db.select(TABLE, {
        select: "contract_name,created_at",
        order: "created_at.desc",
        limit: PAGE,
        offset,
      });
      rows.forEach((row) => {
        const entry = contracts.get(row.contract_name);
        if (entry) entry.count += 1;
        else contracts.set(row.contract_name, { name: row.contract_name, count: 1, last: row.created_at });
      });
      if (rows.length < PAGE) break;
    }
    return [...contracts.values()];
  }

  function showLoading() {
    body.textContent = "";
    const skeleton = addElement(body, "div", "history-list");
    skeleton.setAttribute("role", "status");
    skeleton.setAttribute("aria-label", "Loading chat history");
    for (let i = 0; i < 3; i += 1) addElement(skeleton, "div", "skeleton");
  }

  function showEmpty() {
    body.textContent = "";
    const state = addElement(body, "div", "empty-state");
    addElement(state, "p", "empty-title", "No chat history yet");
    addElement(state, "p", "empty-hint", "Questions you ask about a contract appear here.");
  }

  function showFailure(retry) {
    body.textContent = "";
    const state = addElement(body, "div", "empty-state");
    addElement(state, "p", "error banner", "Chat history could not be loaded. Check your connection.").setAttribute("role", "alert");
    const button = addElement(state, "button", "btn-secondary", "Retry");
    button.type = "button";
    button.addEventListener("click", retry);
  }

  async function load(fetcher, render, retry) {
    const request = ++view;
    showLoading();
    try {
      const data = await fetcher();
      if (request !== view) return;
      if (data.length) render(data);
      else showEmpty();
    } catch (error) {
      if (request !== view) return;
      console.warn("Chat history was not loaded:", error.message);
      showFailure(retry);
    }
  }

  function openList() {
    title.textContent = "Chat history";
    backBtn.hidden = true;
    load(
      fetchContracts,
      (contracts) => {
        body.textContent = "";
        const list = addElement(body, "ul", "history-list");
        contracts.forEach((contract) => {
          const button = addElement(addElement(list, "li", ""), "button", "history-item");
          button.type = "button";
          addElement(button, "span", "history-name", contract.name);
          const when = new Date(contract.last).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
          const count = `${contract.count} ${contract.count === 1 ? "question" : "questions"}`;
          addElement(button, "span", "field-note", `${count} · Last message ${when}`);
          button.addEventListener("click", () => openContract(contract.name));
        });
      },
      openList
    );
  }

  function openContract(contractName) {
    title.textContent = contractName;
    backBtn.hidden = false;
    backBtn.focus();
    load(
      () => fetchThread(contractName),
      (rows) => {
        body.textContent = "";
        const thread = addElement(body, "div", "messages");
        thread.tabIndex = 0;
        if (rows.length === THREAD_LIMIT) {
          addElement(thread, "p", "field-note", `Showing the latest ${THREAD_LIMIT} questions.`);
        }
        thread.append(...renderThread(rows));
      },
      () => openContract(contractName)
    );
  }

  document.getElementById("history-btn").addEventListener("click", () => {
    dialog.showModal();
    openList();
  });
  backBtn.addEventListener("click", openList);
  document.getElementById("history-close").addEventListener("click", () => dialog.close());

  return { save, restore };
})();
