const form = document.querySelector("#lead-form");
const statusBox = document.querySelector("#form-status");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true;
  button.innerHTML = "Sending…";
  statusBox.className = "";
  statusBox.textContent = "";

  try {
    const response = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    form.reset();
    statusBox.className = "success";
    statusBox.innerHTML = `<strong>You're all set.</strong> ${result.message} <a href="/dashboard.html">View it in the dashboard →</a>`;
  } catch (error) {
    statusBox.className = "error";
    statusBox.textContent = error.message || "We couldn't submit the form. Please try again.";
  } finally {
    button.disabled = false;
    button.innerHTML = "Send my inquiry <span>→</span>";
  }
});

