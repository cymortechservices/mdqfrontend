const form = document.getElementById("verify-form");
const email = document.getElementById("email");
const status = document.getElementById("status");
const resendButton = document.getElementById("resend");
const apiBase = window.MDQ_API || window.location.origin;
const params = new URLSearchParams(window.location.search);
email.value = params.get("email") || "";

if (params.get("created") === "1") {
  const emailStatus = params.get("emailStatus");
  status.textContent =
    emailStatus === "sent"
      ? `Your account has been created. We are sending a verification code to ${email.value}. Check your inbox and spam folder, then enter the six-digit code below.`
      : `Your account has been created, but we could not start the verification email for ${email.value}. Use the button below to request a code.`;
  if (emailStatus === "sent") {
    resendButton.disabled = true;
    window.setTimeout(() => {
      resendButton.disabled = false;
      status.textContent =
        "If the code has not arrived, check your spam folder or request a new one below.";
    }, 10000);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const response = await fetch(`${apiBase}/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        studentEmail: email.value,
        code: document.getElementById("code").value,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      status.textContent = data.error || "Verification failed.";
      return;
    }
    const loginUrl = new URL("/login", window.location.origin);
    loginUrl.searchParams.set("verified", "1");
    const sharedCat = params.get("sharedCat");
    if (sharedCat && /^[0-9a-f-]{36}$/i.test(sharedCat)) {
      loginUrl.searchParams.set("sharedCat", sharedCat);
    }
    window.location.href = loginUrl;
  } catch {
    status.textContent =
      "Unable to connect right now. Check your connection and try again.";
  }
});

resendButton.addEventListener("click", async () => {
  if (!email.reportValidity()) return;
  status.textContent = "Sending a new verification code...";
  resendButton.disabled = true;
  try {
    const response = await fetch(`${apiBase}/resend-verification`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentEmail: email.value }),
    });
    const data = await response.json();
    status.textContent =
      data.message || data.error || "Could not resend the verification email.";
  } catch {
    status.textContent =
      "Unable to connect right now. Check your connection and try again.";
  } finally {
    resendButton.disabled = false;
  }
});
