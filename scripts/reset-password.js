const form = document.getElementById("reset-form");
const status = document.getElementById("status");
const token = new URLSearchParams(window.location.search).get("token");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = document.getElementById("password").value;
  const confirmation = document.getElementById("confirm-password").value;
  if (!token || password !== confirmation) {
    status.textContent =
      "The passwords must match and the reset link must be valid.";
    return;
  }
  const response = await fetch(`${window.location.origin}/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, password }),
  });
  const data = await response.json();
  if (!response.ok) {
    status.textContent = data.error || "Could not reset your password.";
    return;
  }
  status.textContent = "Password reset. Redirecting to login...";
  window.setTimeout(() => {
    window.location.href = "./login.html";
  }, 800);
});
