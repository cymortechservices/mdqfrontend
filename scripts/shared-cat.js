const token = new URLSearchParams(window.location.search).get("token");
const validToken =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    token || "",
  );

document.addEventListener("DOMContentLoaded", loadSharedCat);

async function loadSharedCat() {
  const status = document.getElementById("share-status");
  if (!validToken) {
    status.textContent = "This CAT share link is invalid.";
    return;
  }

  try {
    const response = await fetch(
      `${window.location.origin}/api/cat-shares/${encodeURIComponent(token)}`,
    );
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load CAT result.");

    const cat = data.cat;
    document.getElementById("shared-subject").textContent =
      `${cat.title || "CAT"} · ${cat.subject || "Medical studies"} · Year ${cat.year || "N/A"}`;
    document.getElementById("shared-score").textContent =
      `${cat.totalScore}/${cat.totalMarks}`;
    document.getElementById("shared-details").textContent =
      `${cat.questionCount} questions · Continuous Assessment Test`;
    document.getElementById("shared-result").hidden = false;
    document.getElementById("share-actions").hidden = false;
    status.textContent = "";
    configureActions();
  } catch (error) {
    console.error("Could not load shared CAT result:", error);
    status.textContent = error.message || "Could not load CAT result.";
  }
}

function configureActions() {
  const signupLink = document.getElementById("signup-link");
  const loginLink = document.getElementById("login-link");
  for (const link of [signupLink, loginLink]) {
    const url = new URL(link.href, window.location.origin);
    url.searchParams.set("sharedCat", token);
    link.href = url.pathname + url.search;
  }

  fetch(`${window.location.origin}/api/me`, { credentials: "include" })
    .then(async (response) => {
      if (response.status === 401) return;
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not verify session.");
      signupLink.hidden = true;
      loginLink.hidden = true;
      document.getElementById("share-invitation").textContent =
        "Take the same CAT your classmate completed. Their answers and feedback remain private.";
      document.getElementById("claim-cat").hidden = false;
    })
    .catch((error) => {
      console.error("Could not check shared CAT session:", error);
      document.getElementById("share-status").textContent =
        "Your CAT result is visible, but we could not check your sign-in status. Refresh to try again.";
    });

  document
    .getElementById("claim-cat")
    .addEventListener("click", takeSharedCat);
}

async function takeSharedCat() {
  const button = document.getElementById("claim-cat");
  const status = document.getElementById("share-status");
  button.disabled = true;
  status.textContent = "Adding the CAT to your account...";
  try {
    const response = await fetch(
      `${window.location.origin}/api/cat-shares/${encodeURIComponent(token)}/claim`,
      {
        method: "POST",
        credentials: "include",
      },
    );
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not add this CAT.");
    localStorage.setItem("currentExam", JSON.stringify(data.exam));
    localStorage.removeItem("currentExamAnswers");
    window.location.href = "/pages/examinterface.html";
  } catch (error) {
    console.error("Could not start shared CAT:", error);
    status.textContent = error.message || "Could not add this CAT to your account.";
    button.disabled = false;
  }
}
