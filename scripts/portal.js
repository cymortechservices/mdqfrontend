const toggleSidebarButton = document.getElementById("toggle-sidebar");
const leftSidebar = document.getElementById("left-sidebar");
const mainContent = document.getElementById("main");

toggleSidebarButton?.addEventListener("click", () => {
  leftSidebar?.classList.toggle("hide-show");
  mainContent?.classList.toggle("main2");
});

document.addEventListener("DOMContentLoaded", loadPortal);

async function loadPortal() {
  const greeting = document.getElementById("greeting");
  const feed = document.getElementById("completed-exams");
  const subjects = document.getElementById("subject-performance");

  try {
    const [userResponse, examsResponse] = await Promise.all([
      window.mdqFetch("/api/me"),
      window.mdqFetch("/api/exams"),
    ]);
    const [userData, examData] = await Promise.all([
      userResponse.json(),
      examsResponse.json(),
    ]);
    if (!userResponse.ok || !examsResponse.ok) {
      throw new Error(
        userData.error || examData.error || "Could not load your overview.",
      );
    }

    const records = (examData.exams || []).map(normalizeRecord);
    greeting.textContent = `${getGreeting()}, ${getLastName(userData.user?.studentEmail)}.`;
    renderSummary(records);
    renderCompletedFeed(records, feed);
    renderSubjectProgress(records, subjects);
  } catch (error) {
    console.error("Could not load the portal overview:", error);
    greeting.textContent = "Your overview could not be loaded.";
    feed.innerHTML = `<p class="portal-message">${escapeHtml(error.message)}</p>`;
    subjects.innerHTML = `<p class="portal-message">${escapeHtml(error.message)}</p>`;
    document.getElementById("readiness-note").textContent =
      "Assessment data is temporarily unavailable";
  }
}

function normalizeRecord(record) {
  return {
    ...record,
    exam: record.exam || {},
    answers: record.answers || {},
    result: record.result || null,
  };
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function getLastName(email) {
  const localPart = String(email || "").split("@")[0];
  const lastName = localPart.split(".").slice(1).join(" ").trim();
  if (!lastName) return "there";
  return lastName.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function completedRecords(records) {
  return records
    .filter((record) => record.completedAt && record.result)
    .sort(
      (first, second) =>
        new Date(second.completedAt) - new Date(first.completedAt),
    );
}

function renderSummary(records) {
  const completed = completedRecords(records);
  const scoreTotals = completed.reduce(
    (totals, record) => ({
      score: totals.score + (Number(record.result.totalScore) || 0),
      marks: totals.marks + (Number(record.result.totalMarks) || 0),
    }),
    { score: 0, marks: 0 },
  );
  const answeredQuestions = completed.reduce(
    (count, record) =>
      count + Object.values(record.answers).filter(hasAnswer).length,
    0,
  );

  document.getElementById("readiness-value").textContent = scoreTotals.marks
    ? `${Math.round((scoreTotals.score / scoreTotals.marks) * 100)}%`
    : "--";
  document.getElementById("readiness-note").textContent = scoreTotals.marks
    ? `Across ${completed.length} completed ${completed.length === 1 ? "assessment" : "assessments"}`
    : "Complete an assessment to establish your baseline";
  document.getElementById("questions-value").textContent =
    answeredQuestions.toLocaleString();
}

function hasAnswer(answer) {
  if (answer == null) return false;
  if (Array.isArray(answer)) return answer.some(hasAnswer);
  if (typeof answer === "object") return Object.values(answer).some(hasAnswer);
  return String(answer).trim().length > 0;
}

function renderCompletedFeed(records, container) {
  const latest = completedRecords(records).slice(0, 4);
  if (!latest.length) {
    container.innerHTML = `
      <div class="portal-empty">
        <h3>No completed assessments yet</h3>
        <p>Your completed CATs and exams will appear here.</p>
        <a href="./examroom.html">Start your first test</a>
      </div>
    `;
    return;
  }

  container.innerHTML = latest
    .map((record) => {
      const exam = record.exam;
      const type = getAssessmentType(record);
      const score = Number(record.result.totalScore) || 0;
      const marks = Number(record.result.totalMarks) || 0;
      return `
      <article class="assessment-tile">
        <div class="assessment-topline">
          <span class="assessment-type">${type}</span>
          <time datetime="${escapeHtml(record.completedAt)}">${formatDate(record.completedAt)}</time>
        </div>
        <h3>${escapeHtml(record.title || exam.title || "Medical assessment")}</h3>
        <p class="assessment-subject">${escapeHtml(record.subject || exam.subject || "General Medicine")}${record.year || exam.year ? ` · Year ${escapeHtml(record.year || exam.year)}` : ""}</p>
        <p class="assessment-score">${score}<span> / ${marks}</span></p>
        <p class="score-caption">Score</p>
      </article>
    `;
    })
    .join("");
}

function renderSubjectProgress(records, container) {
  const bySubject = new Map();
  completedRecords(records).forEach((record) => {
    const marks = Number(record.result.totalMarks) || 0;
    if (!marks) return;
    const subject = record.subject || record.exam.subject || "General Medicine";
    const history = bySubject.get(subject) || [];
    history.push({
      percentage: (Number(record.result.totalScore) / marks) * 100,
      date: record.completedAt,
    });
    bySubject.set(subject, history);
  });

  if (!bySubject.size) {
    container.innerHTML = `<p class="portal-message">Complete and submit a CAT or exam to see your subject scores.</p>`;
    return;
  }

  container.innerHTML = [...bySubject.entries()]
    .sort((first, second) => first[0].localeCompare(second[0]))
    .map(([subject, history]) => {
      const current = history[0].percentage;
      const previous = history[1]?.percentage;
      const change = previous == null ? null : Math.round(current - previous);
      const movement =
        change == null
          ? "First recorded result"
          : `${change > 0 ? "+" : ""}${change} pts since last result`;
      const movementClass =
        change == null
          ? "progress-change"
          : `progress-change ${change > 0 ? "is-up" : change < 0 ? "is-down" : "is-steady"}`;
      return `
        <article class="subject-row">
          <div class="subject-row-heading">
            <h3>${escapeHtml(subject)}</h3>
            <strong>${Math.round(current)}%</strong>
          </div>
          <div class="progress-track" role="meter" aria-label="${escapeHtml(subject)} score" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(current)}">
            <span style="width: ${Math.max(0, Math.min(100, current))}%"></span>
          </div>
          <p class="${movementClass}">${movement}</p>
        </article>
      `;
    })
    .join("");
}

function getAssessmentType(record) {
  const type = String(
    record.testType || record.exam.examType || record.exam.type || "exam",
  );
  return type.toLowerCase() === "cat" ? "CAT" : "Exam";
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}
