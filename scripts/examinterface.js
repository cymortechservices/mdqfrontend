const API_BASE_URL = window.location.origin;

document.addEventListener("DOMContentLoaded", () => {
  const exam = readExamFromStorage();

  if (!exam) {
    renderEmptyState();
    return;
  }

  const savedStartedAt = Number(exam.startedAt);
  exam.startedAt =
    Number.isFinite(savedStartedAt) && savedStartedAt > 0
      ? savedStartedAt
      : Date.now();
  localStorage.setItem("currentExam", JSON.stringify(exam));

  const normalizedExam = normalizeExamData(exam);
  renderExamHeader(normalizedExam);
  renderQuestionGroups(normalizedExam);
  initTimer(normalizedExam.durationMinutes, exam.startedAt);
  bindSubmitHandler(normalizedExam);
  bindGenerateExamButton();
  if (exam.requiresPaymentConfirmation && normalizedExam.questions.length) {
    requestAnimationFrame(() => confirmPaidExamDelivery(exam));
  }
});

async function confirmPaidExamDelivery(exam) {
  const status = document.getElementById("delivery-status");
  const message = document.getElementById("delivery-status-message");
  const retryButton = document.getElementById("retry-delivery-confirmation");
  if (!exam.examId || !status || !message || !retryButton) return;

  retryButton.onclick = () => confirmPaidExamDelivery(exam);
  status.hidden = false;
  status.dataset.state = "info";
  message.textContent = "Saving payment confirmation…";
  retryButton.hidden = true;
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/exams/${encodeURIComponent(exam.examId)}/confirm-delivery`,
      {
        method: "POST",
        credentials: "include",
      },
    );
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Could not confirm exam delivery.");
    }
    localStorage.removeItem(
      `mdqPendingPayment:${String(exam.examType || exam.testType).toLowerCase()}`,
    );
    status.hidden = true;
  } catch (error) {
    console.error("Could not confirm paid exam delivery:", error);
    status.dataset.state = "error";
    message.textContent =
      "Your assessment is ready, but we could not confirm the payment status. Retry confirmation; if it already succeeded, this retry is safe.";
    retryButton.hidden = false;
  }
}

function readExamFromStorage() {
  try {
    const savedExam = localStorage.getItem("currentExam");
    if (!savedExam) {
      return null;
    }

    return JSON.parse(savedExam);
  } catch (error) {
    console.error("Could not parse currentExam from localStorage:", error);
    return null;
  }
}

function normalizeDisplayTitle(title, examType = "exam") {
  const rawTitle = typeof title === "string" ? title.trim() : "";
  const normalizedType = String(examType).toLowerCase();

  if (!rawTitle) {
    return normalizedType === "cat" ? "AT" : "Exam";
  }

  const normalizedTitle = rawTitle.replace(/\s+/g, " ").trim();
  if (normalizedTitle.toLowerCase() === "assessment") {
    return normalizedTitle;
  }

  const genericAssessmentMatch = /^(.*?)(?:\s+MCQ)?\s+Assessment$/i.exec(
    normalizedTitle,
  );
  if (genericAssessmentMatch) {
    const cleanedTitle = genericAssessmentMatch[1].trim();
    if (cleanedTitle) {
      const suffix = normalizedType === "cat" ? "AT" : "Exam";
      return `${cleanedTitle} ${suffix}`;
    }
  }

  const lowerTitle = normalizedTitle.toLowerCase();
  if (lowerTitle.endsWith(" exam") || lowerTitle.endsWith(" at")) {
    return normalizedTitle;
  }

  return normalizedTitle;
}

function normalizeExamData(exam) {
  const examType = String(
    exam?.examType || exam?.testType || exam?.type || "exam",
  )
    .trim()
    .toLowerCase();

  const mcqs = normalizeMcqs(exam?.mcqs || exam?.questions || []);
  const saqs = normalizeSaqs(exam?.saqs || []);
  const essay = normalizeEssay(exam?.essay || []);

  return {
    examId: exam?.examId,
    title: normalizeDisplayTitle(exam?.title || exam?.examTitle, examType),
    subject:
      exam?.subject || exam?.course || exam?.module || "General Medicine",
    year: exam?.year || exam?.studyYear || exam?.yearOfStudy || "N/A",
    examType,
    requiresPaymentConfirmation: Boolean(exam?.requiresPaymentConfirmation),
    durationMinutes: examType === "cat" ? 45 : 135,
    assessmentDate: new Date(),
    sections: buildSections(examType, mcqs, saqs, essay),
    questions: [...mcqs, ...saqs, ...essay],
  };
}

function normalizeMcqs(rawMcqs) {
  if (!Array.isArray(rawMcqs)) return [];

  return rawMcqs.map((item, index) => ({
    id: item?.id ?? `mcq-${index + 1}`,
    type: "mcq",
    prompt: item?.question || `Question ${index + 1}`,
    options: Array.isArray(item?.options) ? item.options : [],
    correctAnswer: item?.correctAnswer || "",
    explanation: item?.explanation || "",
  }));
}

function normalizeSaqs(rawSaqs) {
  if (!Array.isArray(rawSaqs)) return [];

  return rawSaqs.map((item, index) => {
    const subQuestions = Array.isArray(item?.subQuestions)
      ? item.subQuestions
      : [];
    const detailText = subQuestions.length
      ? `\nSub-questions:\n${subQuestions
          .map(
            (sub) =>
              `- ${sub?.question || "Question"} (${sub?.marks ?? ""} marks)`,
          )
          .join("\n")}`
      : "";

    return {
      id: item?.id ?? `saq-${index + 1}`,
      type: "saq",
      prompt: `${item?.question || `Short answer question ${index + 1}`}${detailText}`,
      totalMarks: item?.totalMarks || "",
      subQuestions,
    };
  });
}

function normalizeEssay(rawEssay) {
  if (!Array.isArray(rawEssay)) return [];

  return rawEssay.map((item, index) => ({
    id: item?.id ?? `essay-${index + 1}`,
    type: "essay",
    prompt: item?.question || `Essay question ${index + 1}`,
    correctAnswer: item?.correctAnswer || "",
  }));
}

function buildSections(examType, mcqs, saqs, essay) {
  if (examType === "cat") {
    return [{ title: "MCQs", type: "mcq", questions: mcqs }];
  }

  return [
    { title: "Multiple Choice Questions", type: "mcq", questions: mcqs },
    { title: "Short Answer Questions", type: "saq", questions: saqs },
    { title: "Essay Questions", type: "essay", questions: essay },
  ].filter((section) => section.questions.length > 0);
}

function renderExamHeader(exam) {
  const titleElement = document.getElementById("exam-title");
  const subjectElement = document.getElementById("exam-subject");
  const yearElement = document.getElementById("exam-year");
  const assessmentTypeElement = document.getElementById("exam-assessment-type");
  const dateElement = document.getElementById("exam-date");
  const durationElement = document.getElementById("exam-duration");

  titleElement.textContent = exam.title;
  subjectElement.textContent = exam.subject;
  yearElement.textContent = exam.year;
  assessmentTypeElement.textContent =
    exam.examType === "cat"
      ? "CONTINUOUS ASSESSMENT TEST (CAT)"
      : "EXAMINATION";
  dateElement.textContent = exam.assessmentDate.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  durationElement.textContent =
    exam.durationMinutes >= 60
      ? `${Math.floor(exam.durationMinutes / 60)} hours${exam.durationMinutes % 60 ? ` ${exam.durationMinutes % 60} minutes` : ""}`
      : `${exam.durationMinutes} minutes`;
  renderExamInstructions(exam);
}

function renderExamInstructions(exam) {
  const instructions = document.getElementById("exam-instructions");
  const items =
    exam.examType === "cat"
      ? [
          "Answer all questions.",
          "For each multiple-choice question, select one best answer.",
          "Review your responses before submitting.",
          "Do not refresh this tab. Your exam timer continues running and will not reset.",
        ]
      : [
          "Answer all questions in every section.",
          "For each multiple-choice question, select one best answer.",
          "Enter your short-answer and essay responses in the spaces provided.",
          "Review your responses and manage your time carefully.",
          "Do not refresh this tab. Your exam timer continues running and will not reset.",
        ];

  instructions.replaceChildren(
    ...items.map((item) => {
      const instruction = document.createElement("li");
      instruction.textContent = item;
      return instruction;
    }),
  );
}

function renderEmptyState() {
  const container = document.getElementById("question-list");
  container.innerHTML = `
    <div class="empty-state">
      <h2>No exam found</h2>
      <p>Go back to the exam room and generate a test first.</p>
    </div>
  `;
}

function renderQuestionGroups(exam) {
  const container = document.getElementById("question-list");

  if (!exam.questions.length) {
    renderEmptyState();
    return;
  }

  if (exam.examType === "cat") {
    container.innerHTML = exam.sections[0].questions
      .map((question, index) => buildQuestionCard(question, index, "mcq"))
      .join("");
    return;
  }

  const groupsHtml = exam.sections
    .map((section) => {
      const cards = section.questions
        .map((question, index) =>
          buildQuestionCard(question, index, section.type),
        )
        .join("");

      return `
        <section class="question-section">
          <h2 class="section-title">${section.title}</h2>
          ${cards}
        </section>
      `;
    })
    .join("");

  container.innerHTML = groupsHtml;
}

function buildQuestionCard(question, index, sectionType) {
  const questionNumber = index + 1;
  const tag = question.type.toUpperCase();

  if (question.type === "mcq") {
    const optionMarkup = (question.options || [])
      .map((option, optionIndex) => {
        const optionId = `${question.id}-option-${optionIndex}`;
        return `
          <label class="option-row" for="${optionId}">
            <input
              id="${optionId}"
              type="radio"
              name="${question.id}"
              value="${escapeHtml(option)}"
            />
            <span>${escapeHtml(option)}</span>
          </label>
        `;
      })
      .join("");

    return `
      <article class="question-card" data-question-id="${question.id}" data-question-type="mcq">
        <div class="question-head">
          <span class="question-tag">${tag}</span>
          <span class="question-number">Question ${questionNumber}</span>
        </div>
        <p class="question-prompt">${escapeHtml(question.prompt)}</p>
        <div class="mcq-options">${optionMarkup}</div>
      </article>
    `;
  }

  const subQuestionList =
    Array.isArray(question.subQuestions) && question.subQuestions.length
      ? `
        <ul class="subquestion-list">
          ${question.subQuestions
            .map(
              (sub) =>
                `<li><strong>${escapeHtml(sub?.question || "Question")}</strong> ${sub?.marks ? `(${sub.marks} marks)` : ""}</li>`,
            )
            .join("")}
        </ul>
      `
      : "";

  const placeholder =
    question.type === "saq"
      ? "Write a concise short-answer response..."
      : "Write your essay response here...";

  return `
    <article class="question-card" data-question-id="${question.id}" data-question-type="${question.type}">
      <div class="question-head">
        <span class="question-tag">${tag}</span>
        <span class="question-number">Question ${questionNumber}</span>
      </div>
      <p class="question-prompt">${escapeHtml(question.prompt)}</p>
      ${subQuestionList}
      <textarea
        class="textarea-field"
        name="${question.id}"
        placeholder="${escapeHtml(placeholder)}"
      ></textarea>
    </article>
  `;
}

function bindSubmitHandler(exam) {
  const form = document.getElementById("exam-form");
  const summary = document.getElementById("submit-summary");
  const nameDialog = document.getElementById("name-dialog");
  const nameForm = document.getElementById("name-form");
  const nameInput = document.getElementById("candidate-name");
  const nameError = document.getElementById("name-error");

  function requestDisplayName() {
    nameInput.value = "";
    nameError.hidden = true;
    nameError.textContent = "";
    nameDialog.showModal();
    nameInput.focus();

    return new Promise((resolve) => {
      const onSubmit = (event) => {
        event.preventDefault();
        const displayName = nameInput.value.trim().replace(/\s+/g, " ");
        if (displayName.length < 2 || displayName.length > 120) {
          nameError.textContent = "Enter a name between 2 and 120 characters.";
          nameError.hidden = false;
          nameInput.focus();
          return;
        }
        nameForm.removeEventListener("submit", onSubmit);
        nameDialog.removeEventListener("cancel", onCancel);
        nameDialog.close();
        resolve(displayName);
      };
      const onCancel = (event) => event.preventDefault();
      nameForm.addEventListener("submit", onSubmit);
      nameDialog.addEventListener("cancel", onCancel);
    });
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitButton = form.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    summary.textContent = "Marking your answers...";

    const answers = {};
    const cards = form.querySelectorAll("[data-question-id]");

    cards.forEach((card) => {
      const id = card.dataset.questionId;
      const type = card.dataset.questionType;

      if (type === "mcq") {
        const selected = card.querySelector('input[type="radio"]:checked');
        answers[id] = selected ? selected.value : "";
      } else {
        const textarea = card.querySelector("textarea");
        answers[id] = textarea ? textarea.value.trim() : "";
      }
    });

    localStorage.setItem("currentExamAnswers", JSON.stringify(answers));

    try {
      let result;
      while (true) {
        const response = await fetch(`${API_BASE_URL}/api/submit-exam`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ examId: exam.examId, answers }),
        });
        result = await response.json();
        if (response.status === 428 && result.nameRequired) {
          const displayName = await requestDisplayName();
          const nameResponse = await fetch(`${API_BASE_URL}/api/me/name`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ displayName }),
          });
          const nameResult = await nameResponse.json();
          if (!nameResponse.ok) {
            throw new Error(nameResult.error || "Could not save your name.");
          }
          continue;
        }
        if (!response.ok)
          throw new Error(result.error || "Submission failed.");
        break;
      }

      summary.textContent = `Score: ${result.totalScore}/${result.totalMarks} (MCQs: ${result.mcqScore}/${result.mcqTotal}, written: ${result.writtenScore}/${result.writtenTotal}).`;
      const resultRecord = {
        exam,
        answers,
        result,
        completedAt: new Date().toISOString(),
      };
      localStorage.setItem("currentExamResult", JSON.stringify(resultRecord));
      const history = readResultHistory();
      history.unshift(resultRecord);
      localStorage.setItem("examResults", JSON.stringify(history.slice(0, 20)));
      localStorage.removeItem("currentExam");
      localStorage.removeItem("currentExamAnswers");
      window.location.replace("./performance.html");
    } catch (error) {
      console.error("Could not submit exam:", error);
      summary.textContent =
        "Submission failed. Check that the exam server is running and try again.";
      submitButton.disabled = false;
    }
  });
}

function readResultHistory() {
  try {
    const savedResults = JSON.parse(
      localStorage.getItem("examResults") || "[]",
    );
    return Array.isArray(savedResults) ? savedResults : [];
  } catch {
    return [];
  }
}

function bindGenerateExamButton() {
  const button = document.getElementById("generate-exam-btn");

  if (!button) return;

  button.addEventListener("click", () => {
    window.location.href = "./examroom.html";
  });
}

function initTimer(durationMinutes, startedAt) {
  const timerElement = document.getElementById("timer");
  const deadline = startedAt + durationMinutes * 60 * 1000;
  let timerInterval = null;

  const getRemainingSeconds = () =>
    Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

  const tick = () => {
    const remainingSeconds = getRemainingSeconds();
    const hours = Math.floor(remainingSeconds / 3600);
    const minutes = Math.floor((remainingSeconds % 3600) / 60);
    const seconds = remainingSeconds % 60;
    const formattedMinutes = String(minutes).padStart(2, "0");
    const formattedSeconds = String(seconds).padStart(2, "0");
    timerElement.textContent =
      durationMinutes >= 60
        ? `${String(hours).padStart(2, "0")}:${formattedMinutes}:${formattedSeconds}`
        : `${formattedMinutes}:${formattedSeconds}`;

    if (remainingSeconds <= 0) {
      clearInterval(timerInterval);
      document.getElementById("exam-form").requestSubmit();
      return;
    }
  };

  tick();
  if (getRemainingSeconds() > 0) {
    timerInterval = setInterval(tick, 1000);
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
