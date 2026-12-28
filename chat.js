(() => {
  const panel = document.querySelector("#chat-panel");
  const launcher = document.querySelector("[data-chat-open]");
  const closeButton = document.querySelector("[data-chat-close]");
  const form = document.querySelector("#chat-form");
  const input = document.querySelector("#chat-input");
  const messagesElement = document.querySelector("#chat-messages");
  const sendButton = form.querySelector("button[type='submit']");
  const messages = [];

  function addMessage(content, role) {
    const messageElement = document.createElement("div");
    messageElement.className = `chat-message${role === "user" ? " user" : ""}`;
    messageElement.textContent = content;
    messagesElement.append(messageElement);
    messagesElement.scrollTop = messagesElement.scrollHeight;
    return messageElement;
  }

  function setOpen(isOpen) {
    panel.hidden = !isOpen;
    launcher.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) input.focus();
    else launcher.focus();
  }

  launcher.addEventListener("click", () => {
    setOpen(panel.hidden);
    if (messages.length === 0) {
      addMessage("Hi! Ask me about library collections, research, online safety, or any other topic.", "assistant");
      messages.push({ role: "assistant", content: "Hi! Ask me about library collections, research, online safety, or any other topic." });
    }
  });
  closeButton.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) setOpen(false);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || sendButton.disabled) return;

    const questionElement = addMessage(question, "user");
    messages.push({ role: "user", content: question });
    input.value = "";
    sendButton.disabled = true;

    const statusElement = addMessage("Thinking...", "status");
    try {
      const endpoint = window.DIGITAL_SHIELD_CHAT_API;
      if (!endpoint) throw new Error("The AI chat is not connected yet. Deploy the Worker and add its URL to chat-config.js.");

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: messages.slice(-12) }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.error || `The assistant could not answer (HTTP ${response.status}). Please try again.`);
      }
      if (typeof result?.answer !== "string" || !result.answer.trim()) {
        throw new Error("The assistant returned an empty answer. Please try again.");
      }
      statusElement.remove();
      addMessage(result.answer, "assistant");
      messages.push({ role: "assistant", content: result.answer });
    } catch (error) {
      statusElement.remove();
      questionElement.remove();
      addMessage(error instanceof Error ? error.message : "Unable to reach the assistant. Please try again.", "status");
      messages.pop();
      input.value = question;
    } finally {
      sendButton.disabled = false;
      input.focus();
    }
  });
})();
