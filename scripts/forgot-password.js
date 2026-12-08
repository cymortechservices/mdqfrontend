const form = document.getElementById("forgot-form");
const status = document.getElementById("status");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const response = await fetch(
    `${window.location.origin}/request-password-reset`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentEmail: document.getElementById("email").value,
      }),
    },
  );
  const data = await response.json();
  status.textContent = data.message || data.error || "Request completed.";
});
