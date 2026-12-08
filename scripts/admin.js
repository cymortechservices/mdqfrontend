const dashboardStatus = document.getElementById("dashboard-status");
const deletionFeedback = document.getElementById("deletion-feedback");
const userList = document.getElementById("user-list");
const searchInput = document.getElementById("user-search");
const adminLogout = document.getElementById("admin-logout");
let users = [];
let adminUserId = null;
let verificationStats = { recentlyDeleted: 0 };

function textCell(value, className = "") {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = value || "—";
  return cell;
}

function displayName(user) {
  if (user.displayName) return user.displayName;
  const email = String(user.studentEmail || "");
  const localPart = email.split("@")[0] || "";
  const idLikePart = localPart.replace(/[._-]/g, "");
  if (/^[a-z\d]+$/i.test(idLikePart) && /\d/.test(idLikePart)) {
    return "Name not provided";
  }
  return localPart
    .replace(/[._-]+/g, " ")
    .replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase()) || "—";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

function creationDateGroup(user) {
  if (!user.createdAt) {
    return { key: "unknown", label: "Date unavailable" };
  }
  const date = new Date(user.createdAt);
  if (Number.isNaN(date.getTime())) {
    return { key: "unknown", label: "Date unavailable" };
  }
  return {
    key: `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`,
    label: date.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
  };
}

function createAssessmentList(assessments, userId) {
  const cell = document.createElement("td");
  if (!assessments.length) {
    cell.textContent = "None completed";
    return cell;
  }

  const listId = `completed-assessments-${userId}`;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "assessment-toggle";
  toggle.textContent = `Show completed (${assessments.length})`;
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", listId);
  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    toggle.textContent = `${expanded ? "Show" : "Hide"} completed (${assessments.length})`;
    list.hidden = expanded;
  });

  const list = document.createElement("ul");
  list.className = "assessment-list";
  list.id = listId;
  list.hidden = true;
  assessments.forEach((assessment) => {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = [
      String(assessment.testType || "Assessment").toUpperCase(),
      assessment.title || assessment.subject,
    ]
      .filter(Boolean)
      .join(" · ");
    item.append(title);

    const details = [
      assessment.subject && assessment.title
        ? assessment.subject
        : null,
      assessment.year ? `Year ${assessment.year}` : null,
      formatDate(assessment.completedAt),
      assessment.score != null || assessment.totalMarks != null
        ? `${assessment.score ?? "—"}/${assessment.totalMarks ?? "—"}`
        : null,
    ].filter(Boolean);
    const detailText = document.createElement("span");
    detailText.textContent = details.join(" · ");
    item.append(detailText);
    list.append(item);
  });
  cell.append(toggle, list);
  return cell;
}

function renderUsers() {
  const term = searchInput.value.trim().toLowerCase();
  const filteredUsers = users.filter((user) =>
    [
      displayName(user),
      user.studentEmail,
      user.whatsAppNumber,
    ].some((value) => String(value || "").toLowerCase().includes(term)),
  );
  userList.replaceChildren();

  const usersByCreationDate = new Map();
  filteredUsers.forEach((user) => {
    const dateGroup = creationDateGroup(user);
    if (!usersByCreationDate.has(dateGroup.key)) {
      usersByCreationDate.set(dateGroup.key, {
        label: dateGroup.label,
        users: [],
      });
    }
    usersByCreationDate.get(dateGroup.key).users.push(user);
  });

  usersByCreationDate.forEach(({ label, users: dateUsers }) => {
    const groupRow = document.createElement("tr");
    groupRow.className = "creation-date-row";
    const groupHeading = document.createElement("th");
    groupHeading.scope = "rowgroup";
    groupHeading.colSpan = 7;
    groupHeading.textContent = `${label} · ${dateUsers.length} new account${dateUsers.length === 1 ? "" : "s"}`;
    groupRow.append(groupHeading);
    userList.append(groupRow);

    dateUsers.forEach((user) => {
      const row = document.createElement("tr");
      row.append(
        textCell(displayName(user)),
        textCell(user.studentEmail),
        textCell(user.whatsAppNumber),
      );

      const verification = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = user.emailVerified
        ? "status-badge is-verified"
        : "status-badge is-unverified";
      badge.textContent = user.emailVerified ? "Verified" : "Not verified";
      verification.append(badge);
      row.append(
        verification,
        textCell(formatDate(user.createdAt)),
        createAssessmentList(
          Array.isArray(user.assessments) ? user.assessments : [],
          user.id,
        ),
      );
      const actions = document.createElement("td");
      if (String(user.id) === String(adminUserId)) {
        actions.textContent = "Current admin";
      } else {
        showDeleteButton(user, actions);
      }
      row.append(actions);
      userList.append(row);
    });
  });

  dashboardStatus.textContent = term
    ? `${filteredUsers.length} of ${users.length} accounts shown.`
    : `${users.length} account${users.length === 1 ? "" : "s"} shown.`;
  if (!filteredUsers.length) {
    const emptyRow = document.createElement("tr");
    const emptyCell = document.createElement("td");
    emptyCell.colSpan = 7;
    emptyCell.className = "empty-state";
    emptyCell.textContent = term
      ? "No accounts match your search."
      : "No accounts found.";
    emptyRow.append(emptyCell);
    userList.append(emptyRow);
  }
}

function showDeleteButton(user, actionsCell) {
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-user-button";
  deleteButton.textContent = "Delete user";
  deleteButton.addEventListener("click", () =>
    showDeleteConfirmation(user, actionsCell),
  );
  actionsCell.replaceChildren(deleteButton);
}

function showDeleteConfirmation(user, actionsCell) {
  const confirmation = document.createElement("div");
  confirmation.className = "delete-confirmation";

  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent = `Permanently delete ${user.studentEmail} and all associated records?`;

  const confirmButton = document.createElement("button");
  confirmButton.type = "button";
  confirmButton.className = "delete-user-button";
  confirmButton.textContent = "Confirm delete";
  confirmButton.addEventListener("click", () =>
    deleteUser(user, actionsCell, confirmButton),
  );

  const cancelButton = document.createElement("button");
  cancelButton.type = "button";
  cancelButton.className = "cancel-delete-button";
  cancelButton.textContent = "Cancel";
  cancelButton.addEventListener("click", () =>
    showDeleteButton(user, actionsCell),
  );

  confirmation.append(message, confirmButton, cancelButton);
  actionsCell.replaceChildren(confirmation);
  confirmButton.focus();
}

async function deleteUser(user, actionsCell, confirmButton) {
  confirmButton.disabled = true;
  confirmButton.textContent = "Deleting...";
  setDeletionFeedback(
    `Deleting ${user.studentEmail} and associated records...`,
    "pending",
  );
  try {
    const response = await window.mdqFetch(
      `/api/admin/users/${encodeURIComponent(user.id)}`,
      { method: "DELETE" },
    );
    const responseText = await response.text();
    let result = {};
    if (responseText) {
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(
          `The server returned an unreadable response (HTTP ${response.status}).`,
        );
      }
    }
    if (!response.ok) {
      throw new Error(
        result.error || `The server rejected the request (HTTP ${response.status}).`,
      );
    }
    users = users.filter((entry) => String(entry.id) !== String(user.id));
    updateSummaryCounts();
    renderUsers();
    setDeletionFeedback(
      `Successfully deleted ${user.studentEmail} and all associated records.`,
      "success",
    );
  } catch (error) {
    setDeletionFeedback(
      `Deletion failed for ${user.studentEmail}: ${error.message}`,
      "error",
    );
    showDeleteButton(user, actionsCell);
  }
}

function updateSummaryCounts() {
  document.getElementById("total-users").textContent = String(users.length);
  document.getElementById("verified-users").textContent = String(
    users.filter((user) => user.emailVerified).length,
  );
  document.getElementById("pending-verification-users").textContent = String(
    users.filter((user) => !user.emailVerified).length,
  );
  document.getElementById("recently-deleted-users").textContent = String(
    verificationStats.recentlyDeleted ?? 0,
  );
  document.getElementById("completed-assessments").textContent = String(
    users.reduce(
      (total, user) =>
        total +
        (Array.isArray(user.assessments) ? user.assessments.length : 0),
      0,
    ),
  );
}

function setDeletionFeedback(message, state) {
  deletionFeedback.textContent = message;
  deletionFeedback.className = `deletion-feedback is-${state}`;
  deletionFeedback.hidden = false;
}

async function loadUsers() {
  const response = await window.mdqFetch("/api/admin/users");
  if (response.status === 403) {
    throw new Error("Your account is not authorized to view this dashboard.");
  }
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || "Could not load the user dashboard.");
  }
  users = Array.isArray(result.users) ? result.users : [];
  adminUserId = result.adminUserId;
  verificationStats = result.verificationStats || verificationStats;
  updateSummaryCounts();
  renderUsers();
}

searchInput.addEventListener("input", renderUsers);

adminLogout.addEventListener("click", async () => {
  adminLogout.disabled = true;
  try {
    await window.mdqFetch("/logout", { method: "POST" });
  } finally {
    window.location.href = "./login.html";
  }
});

loadUsers().catch((error) => {
  dashboardStatus.textContent = error.message;
  userList.replaceChildren();
});