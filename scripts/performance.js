document.addEventListener("DOMContentLoaded", () => {
  renderPerformance();
});

async function renderPerformance() {
  const container = document.getElementById("performance-list");
  let records;

  try {
    const response = await fetch(`${window.location.origin}/api/exams`, {
      credentials: "include",
    });
    const data = await response.json();
    if (!response.ok)
      throw new Error(data.error || "Could not load assessments.");
    records = (data.exams || []).map(normalizeHistoryRecord);
  } catch (error) {
    console.error("Could not load saved assessments:", error);
    container.innerHTML = `
      <section class="empty-state">
        <h2>Assessments could not be loaded</h2>
        <p>${escapeHtml(error.message)}</p>
      </section>
    `;
    return;
  }

  if (!records.length) {
    container.innerHTML = `
      <section class="empty-state">
        <h2>No saved assessments yet</h2>
        <p>Generated CATs and exams will be saved here.</p>
      </section>
    `;
    return;
  }

  const completedRecords = records.filter((record) => record.result);
  if (completedRecords.length) {
    renderInsights(completedRecords);
  } else {
    document.getElementById("performance-insights").innerHTML = "";
  }
  updateFilterCounts(records);
  renderRecords(records, "all");
  document.querySelectorAll(".history-filter").forEach((filterButton) => {
    filterButton.addEventListener("click", () => {
      document.querySelectorAll(".history-filter").forEach((button) => {
        button.classList.toggle("is-active", button === filterButton);
      });
      renderRecords(records, filterButton.dataset.filter);
    });
  });
  document.querySelectorAll("[data-close-review]").forEach((element) => {
    element.addEventListener("click", closeReview);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeReview();
  });
}

function renderInsights(records) {
  const subjectStats = new Map();
  let mcqScore = 0;
  let mcqTotal = 0;
  let writtenScore = 0;
  let writtenTotal = 0;

  records.forEach((record) => {
    const result = record.result || {};
    const subject = record.exam?.subject || "General Medicine";
    const current = subjectStats.get(subject) || { score: 0, total: 0 };
    current.score += Number(result.totalScore) || 0;
    current.total += Number(result.totalMarks) || 0;
    subjectStats.set(subject, current);
    mcqScore += Number(result.mcqScore) || 0;
    mcqTotal += Number(result.mcqTotal) || 0;
    writtenScore += Number(result.writtenScore) || 0;
    writtenTotal += Number(result.writtenTotal) || 0;
  });

  const subjects = [...subjectStats.entries()]
    .map(([name, stats]) => ({
      name,
      percentage: stats.total ? (stats.score / stats.total) * 100 : 0,
    }))
    .sort((first, second) => second.percentage - first.percentage);
  const areas = [
    { name: "MCQs", percentage: mcqTotal ? (mcqScore / mcqTotal) * 100 : 0 },
    {
      name: "SAQs and essays",
      percentage: writtenTotal ? (writtenScore / writtenTotal) * 100 : 0,
    },
  ].sort((first, second) => second.percentage - first.percentage);
  const weakestSubject = subjects[subjects.length - 1];
  const weakestArea = areas[areas.length - 1];
  const strengths = [
    ...subjects
      .filter((subject) => subject.percentage >= 70)
      .map((subject) => subject.name),
    ...areas.filter((area) => area.percentage >= 70).map((area) => area.name),
  ];
  const weaknesses = [
    ...subjects
      .filter((subject) => subject.percentage < 70)
      .map((subject) => subject.name),
    ...areas.filter((area) => area.percentage < 70).map((area) => area.name),
  ];
  const nextFocus =
    weakestSubject && weakestSubject.percentage <= weakestArea.percentage
      ? `${weakestSubject.name} (${formatPercentage(weakestSubject.percentage)}).`
      : `${weakestArea.name} (${formatPercentage(weakestArea.percentage)}).`;

  document.getElementById("performance-insights").innerHTML = `
    <div class="insight-heading">
      <div><p class="eyebrow">Progress guide</p><h2>Strengths and areas to improve</h2></div>
      <span class="insight-count">Based on ${records.length} completed ${records.length === 1 ? "assessment" : "assessments"}</span>
    </div>
    <div class="insight-grid">
      <article class="insight-card strength-card">
        <span class="insight-label">Strengths</span>
        <strong>${escapeHtml(strengths.length ? strengths.join(" · ") : "Keep building your baseline")}</strong>
        <p>${subjects[0] ? `${escapeHtml(subjects[0].name)} leads at ${formatPercentage(subjects[0].percentage)}.` : "Complete more assessments to identify your strongest areas."}</p>
      </article>
      <article class="insight-card weakness-card">
        <span class="insight-label">Needs review</span>
        <strong>${escapeHtml(weaknesses.length ? weaknesses.join(" · ") : "No critical gaps yet")}</strong>
        <p>Focus next on ${escapeHtml(nextFocus)}</p>
      </article>
    </div>
  `;
}

function formatPercentage(value) {
  return `${Math.round(value)}%`;
}

function renderRecords(records, filter) {
  const container = document.getElementById("performance-list");
  const filteredRecords = records.filter((record) => {
    if (filter === "all") return true;
    return getExamType(record) === filter;
  });

  container.innerHTML = filteredRecords.length
    ? filteredRecords
        .map((record) => buildResultCard(record, records.indexOf(record)))
        .join("")
    : `<section class="empty-state"><h2>No ${filter === "cat" ? "CAT" : "exam"} results yet</h2><p>Completed assessments in this category will appear here.</p></section>`;

  container.querySelectorAll(".result-card").forEach((card) => {
    const record = records[Number(card.dataset.recordIndex)];
    card.addEventListener("click", () => openSavedAssessment(record));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openSavedAssessment(record);
      }
    });
  });
}

function normalizeHistoryRecord(savedRecord) {
  const generatedExam = savedRecord.exam || {};
  const mcqs = Array.isArray(generatedExam.mcqs) ? generatedExam.mcqs : [];
  const saqs = Array.isArray(generatedExam.saqs) ? generatedExam.saqs : [];
  const essays = Array.isArray(generatedExam.essay)
    ? generatedExam.essay
    : generatedExam.essay
      ? [generatedExam.essay]
      : [];
  const questions = [
    ...mcqs.map((question, index) => ({
      ...question,
      id: question.id ?? `mcq-${index + 1}`,
      type: "mcq",
      prompt: question.prompt || question.question || `Question ${index + 1}`,
    })),
    ...saqs.map((question, index) => ({
      ...question,
      id: question.id ?? `saq-${index + 1}`,
      type: "saq",
      prompt:
        question.prompt || question.question || `Short answer ${index + 1}`,
    })),
    ...essays.map((question, index) => ({
      ...question,
      id: question.id ?? `essay-${index + 1}`,
      type: "essay",
      prompt: question.prompt || question.question || `Essay ${index + 1}`,
    })),
  ];

  return {
    exam: {
      ...generatedExam,
      examId: savedRecord.examId,
      examType: savedRecord.testType || generatedExam.examType || "exam",
      title: savedRecord.title || generatedExam.title,
      subject: savedRecord.subject || generatedExam.subject,
      year: savedRecord.year || generatedExam.year,
      questions,
    },
    answers: savedRecord.answers || {},
    result: savedRecord.result || null,
    attemptId: savedRecord.attemptId,
    completedAt: savedRecord.completedAt,
    generatedAt: savedRecord.generatedAt,
  };
}

function openSavedAssessment(record) {
  if (!record.result) {
    localStorage.setItem("currentExam", JSON.stringify(record.exam));
    localStorage.removeItem("currentExamAnswers");
    window.location.href = "./examinterface.html";
    return;
  }
  openReview(record);
}

function openReview(record) {
  const modal = document.getElementById("review-modal");
  const content = document.getElementById("review-content");
  const exam = record.exam || {};
  const result = record.result || {};
  const resultById = new Map(
    [...(result.mcqResults || []), ...(result.writtenResults || [])].map(
      (item) => [String(item.id), item],
    ),
  );

  content.innerHTML = `
    <p class="eyebrow">${escapeHtml(getExamType(record).toUpperCase())} review</p>
    <h2 id="review-title">${escapeHtml(exam.title || "Medical Examination")}</h2>
    <p class="muted">${escapeHtml(exam.subject || "General Medicine")} · Year ${escapeHtml(exam.year || "N/A")} · ${formatDate(record.completedAt)}</p>
    <div class="modal-score">Score: <strong>${result.totalScore ?? 0}/${result.totalMarks ?? 0}</strong></div>
    ${getExamType(record) === "cat" && record.attemptId ? `<div class="cat-share-actions"><button class="share-cat-button" type="button" data-attempt-id="${escapeHtml(record.attemptId)}">Share result</button><p class="share-cat-status" role="status" aria-live="polite"></p><input class="share-cat-url" aria-label="CAT share link" readonly hidden /></div>` : ""}
    <div class="review-list">
      ${(exam.questions || []).map((question, index) => buildQuestionReview(question, index, record.answers || {}, resultById)).join("")}
    </div>
  `;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  modal.querySelector(".close-review").focus();
  const shareButton = content.querySelector(".share-cat-button");
  if (shareButton) {
    shareButton.addEventListener("click", () => shareCatResult(shareButton));
  }
}

async function shareCatResult(button) {
  const status = button.parentElement.querySelector(".share-cat-status");
  const linkField = button.parentElement.querySelector(".share-cat-url");
  button.disabled = true;
  status.textContent = "Creating your share link...";
  try {
    const response = await fetch(`${window.location.origin}/api/cat-shares`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ attemptId: button.dataset.attemptId }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not create a share link.");

    const shareUrl = new URL("/shared-cat", window.location.origin);
    shareUrl.searchParams.set("token", data.token);
    linkField.value = shareUrl.href;
    linkField.hidden = false;
    linkField.select();
    if (navigator.share) {
      try {
        await navigator.share({
          title: "My CAT result",
          text: "I took this CAT. Can you beat my score?",
          url: shareUrl.href,
        });
        status.textContent = "Share link ready.";
        return;
      } catch (error) {
        if (error.name === "AbortError") {
          status.textContent = "Share link ready to copy.";
          return;
        }
        console.error("Could not open the share sheet:", error);
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl.href);
      status.textContent = "Link copied. Drop it in your class WhatsApp group.";
    } catch (error) {
      console.error("Could not copy CAT share link:", error);
      status.textContent = "Copy the share link below and send it to your class.";
    }
  } catch (error) {
    console.error("Could not share CAT result:", error);
    status.textContent = error.message || "Could not create a share link.";
  } finally {
    button.disabled = false;
  }
}

function closeReview() {
  document.getElementById("review-modal").hidden = true;
  document.body.classList.remove("modal-open");
}

function getExamType(record) {
  return String(record?.exam?.examType || record?.exam?.type || "exam")
    .trim()
    .toLowerCase() === "cat"
    ? "cat"
    : "exam";
}

function updateFilterCounts(records) {
  document.getElementById("all-count").textContent = records.length;
  document.getElementById("cat-count").textContent = records.filter(
    (record) => getExamType(record) === "cat",
  ).length;
  document.getElementById("exam-count").textContent = records.filter(
    (record) => getExamType(record) === "exam",
  ).length;
}

function buildResultCard(record, index) {
  const exam = record.exam || {};
  const result = record.result;
  const date = record.completedAt || record.generatedAt;

  return `
    <article class="result-card" data-record-index="${index}" data-exam-type="${getExamType(record)}" tabindex="0" role="button">
      <div class="result-card-header">
        <div>
          <p class="result-date">${formatDate(date, record.completedAt ? "Completed" : "Generated")}</p>
          <h2>${escapeHtml(exam.title || "Medical Examination")}</h2>
          <p class="muted">${escapeHtml(exam.subject || "General Medicine")} · Year ${escapeHtml(exam.year || "N/A")}</p>
        </div>
        <div class="score-block">
          <strong>${result ? `${result.totalScore ?? 0}/${result.totalMarks ?? 0}` : "Not taken"}</strong>
          <span>${result ? "Final score" : "Saved assessment"}</span>
        </div>
      </div>
      <div class="score-breakdown">
        ${result ? `<span>MCQs: ${result.mcqScore ?? 0}/${result.mcqTotal ?? 0}</span><span>Written: ${result.writtenScore ?? 0}/${result.writtenTotal ?? 0}</span>` : "<span>Open this saved assessment to take it.</span>"}
      </div>
      <p class="card-hint">${result ? "Click to open full review" : "Click to reopen assessment"}</p>
    </article>
  `;
}

function buildQuestionReview(question, index, answers, resultById) {
  const questionId = String(question.id);
  const marking = resultById.get(questionId) || {};
  const prompt =
    question.prompt || question.question || `Question ${index + 1}`;
  const submittedAnswer = answers[question.id] || "No answer submitted";

  if (question.type === "mcq") {
    const correctAnswer = question.correctAnswer || "Not provided";
    const readableCorrectAnswer = resolveOptionAnswer(
      correctAnswer,
      question.options,
    );
    const readableSubmittedAnswer = resolveOptionAnswer(
      submittedAnswer,
      question.options,
    );
    return `
      <article class="question-review ${marking.correct ? "is-correct" : "is-incorrect"}">
        <div class="question-review-heading"><span>MCQ ${index + 1}</span><strong>${marking.correct ? "Correct" : "Incorrect"}</strong></div>
        <p>${escapeHtml(prompt)}</p>
        <dl><dt>Your answer</dt><dd>${escapeHtml(readableSubmittedAnswer)}</dd><dt>Correct answer</dt><dd>${escapeHtml(readableCorrectAnswer)}</dd><dt>Explanation</dt><dd>${escapeHtml(marking.explanation || question.explanation || "No explanation provided.")}</dd></dl>
        ${renderSourceReferences(question)}
      </article>
    `;
  }

  return `
    <article class="question-review written-review">
      <div class="question-review-heading"><span>${escapeHtml(String(question.type || "Written").toUpperCase())} ${index + 1}</span><strong>${marking.score ?? 0}/${marking.maxScore ?? (question.type === "essay" ? 20 : question.totalMarks || 15)}</strong></div>
      <p>${escapeHtml(prompt)}</p>
      <dl><dt>Your answer</dt><dd>${escapeHtml(submittedAnswer)}</dd><dt>Feedback</dt><dd>${escapeHtml(marking.feedback || "No feedback returned.")}</dd></dl>
      ${renderSourceReferences(question)}
    </article>
  `;
}

function renderSourceReferences(question) {
  if (!Array.isArray(question.sourceEvidence) || !question.sourceEvidence.length) {
    return "";
  }
  const references = question.sourceEvidence
    .map(
      (source) => `
        <li>
          <strong>${escapeHtml(source.title || "Source")}</strong>
          <code>${escapeHtml(source.reference || source.type || "Source")}</code>
          <blockquote>${escapeHtml(source.quote || "")}</blockquote>
        </li>
      `,
    )
    .join("");
  return `
    <details class="verified-sources">
      <summary>Verified source passages</summary>
      <ul>${references}</ul>
    </details>
  `;
}

function resolveOptionAnswer(answer, options) {
  const value = String(answer || "");
  if (!Array.isArray(options) || !/^[a-z]$/i.test(value.trim())) return value;

  const optionIndex = value.trim().toUpperCase().charCodeAt(0) - 65;
  return options[optionIndex] || value;
}

function formatDate(value, prefix = "Completed") {
  if (!value) return `${prefix} exam`;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? `${prefix} exam`
    : `${prefix} ${date.toLocaleString()}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
