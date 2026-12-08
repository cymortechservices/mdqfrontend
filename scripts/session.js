window.MDQ_API = window.location.origin;

window.mdqFetch = function mdqFetch(path, options = {}) {
  return fetch(`${window.MDQ_API}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });
};

async function requireSession() {
  const response = await window.mdqFetch("/api/me");
  if (!response.ok) {
    window.location.href = "./login.html";
  }
}

if (document.body.dataset.authRequired === "true") {
  requireSession().catch(() => {
    window.location.href = "./login.html";
  });
}
