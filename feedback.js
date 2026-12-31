// Feedback dialog. Kept apart from app.js so it cannot affect upload or chat.
(() => {
  const dialog = document.getElementById("feedback-dialog");
  const form = document.getElementById("feedback-form");
  const fields = document.getElementById("feedback-fields");
  const success = document.getElementById("feedback-success");
  const failure = document.getElementById("feedback-failure");
  const submitBtn = document.getElementById("feedback-submit");
  const comment = document.getElementById("feedback-comment");
  const email = document.getElementById("feedback-email");

  let isSubmitting = false;

  // Temporary stand-in until a backend is connected: nothing is sent or saved.
  // Open the page with ?mock=error to try the error state.
  function submitFeedback(feedback) {
    const shouldFail = new URLSearchParams(location.search).get("mock") === "error";
    return new Promise((resolve, reject) => {
      setTimeout(() => (shouldFail ? reject(new Error("Mock failure")) : resolve(feedback)), 1200);
    });
  }

  function setFieldError(name, message) {
    const error = document.getElementById(`feedback-${name}-error`);
    error.textContent = message;
    error.hidden = !message;
    form.querySelectorAll(`[name="${name}"]`).forEach((input) => {
      input.setAttribute("aria-invalid", message ? "true" : "false");
    });
  }

  // Returns the message for one field, or "" when it is valid.
  const rules = {
    rating: () => (form.elements.rating.value ? "" : "Choose a rating from 1 to 5."),
    comment: () => (comment.value.trim() ? "" : "Enter your feedback."),
    email: () =>
      !email.value.trim() || email.validity.valid ? "" : "Enter a valid email address, or leave it blank.",
  };

  function setSubmitting(value) {
    isSubmitting = value;
    fields.disabled = value;
    submitBtn.disabled = value;
    submitBtn.classList.toggle("is-loading", value);
    submitBtn.textContent = value ? "Sending…" : "Submit feedback";
  }

  function resetForm() {
    form.reset();
    Object.keys(rules).forEach((name) => setFieldError(name, ""));
    failure.hidden = true;
    success.hidden = true;
    form.hidden = false;
  }

  document.getElementById("feedback-btn").addEventListener("click", () => {
    if (!success.hidden) resetForm(); // start fresh after a sent response
    dialog.showModal();
  });

  dialog.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => dialog.close());
  });

  // Clear a field's error as soon as the user fixes it.
  ["input", "change"].forEach((type) => {
    form.addEventListener(type, (event) => {
      const rule = rules[event.target.name];
      if (rule && event.target.getAttribute("aria-invalid") === "true" && !rule()) {
        setFieldError(event.target.name, "");
      }
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const invalid = Object.keys(rules).filter((name) => {
      const message = rules[name]();
      setFieldError(name, message);
      return message;
    });
    if (invalid.length) {
      form.querySelector(`[name="${invalid[0]}"]`).focus();
      return;
    }

    const feedback = {
      rating: Number(form.elements.rating.value),
      comment: comment.value.trim(),
      name: form.elements.name.value.trim() || null,
      email: email.value.trim() || null,
    };

    failure.hidden = true;
    setSubmitting(true);
    try {
      await submitFeedback(feedback);
      form.hidden = true;
      success.hidden = false;
      document.getElementById("feedback-done").focus();
    } catch {
      failure.hidden = false; // the typed values stay, so the user can retry
    }
    setSubmitting(false);
  });
})();
