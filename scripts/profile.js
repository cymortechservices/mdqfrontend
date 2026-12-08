const status = document.getElementById("profile-status");
const email = document.getElementById("student-email");
const whatsapp = document.getElementById("whatsapp-number");
const createdAt = document.getElementById("created-at");
const logoutButton = document.getElementById("logout");

async function loadProfile() {
  const response = await window.mdqFetch("/api/me");
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "Could not load your profile.");

  email.textContent = data.user.studentEmail;
  whatsapp.textContent = data.user.whatsAppNumber;
  createdAt.textContent = new Date(data.user.createdAt).toLocaleDateString();
  status.textContent = "Your account details";
}

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;
  await window.mdqFetch("/logout", { method: "POST" });
  window.location.href = "./login.html";
});

loadProfile().catch((error) => {
  status.textContent = error.message;
});
