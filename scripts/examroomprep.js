const testForm = document.getElementById("test-request-form");
const startButton = document.getElementById("start-exam");
const generationStatus = document.getElementById("generation-status");
const API_BASE_URL = window.location.origin;

testForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!testForm.reportValidity()) return;

  const testType = testForm.elements["test-type"].value;
  const promoCode = String(testForm.elements.promoCode.value || "").trim();
  startButton.disabled = true;
  startButton.textContent = promoCode
    ? "CHECKING PROMO CODE..."
    : "CHECKING FREE TRIAL...";
  showGenerationStatus(
    "Checking access and payment status before starting your assessment.",
    "info",
  );

  let paidPaymentConfirmed = false;
  try {
    let promoValid = false;
    let paymentId = null;
    let existingPaymentPending = false;
    let trials = { available: {} };
    if (promoCode) {
      const promoResponse = await fetch(
        `${API_BASE_URL}/api/promo-codes/validate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ code: promoCode }),
        },
      );
      const promo = await readJsonResponse(promoResponse);
      if (!promoResponse.ok)
        throw new Error(promo.error || "Promo code could not be checked.");
      if (!promo.valid) throw new Error("That promo code is not valid.");
      if (!promo.available)
        throw new Error(
          "That promo code is generating another test. Try shortly.",
        );
      promoValid = true;
    } else {
      const pendingKey = pendingPaymentStorageKey(testType);
      const pendingPaymentId = localStorage.getItem(pendingKey);
      if (pendingPaymentId) {
        startButton.textContent = "CHECKING YOUR EXISTING PAYMENT...";
        const pendingResponse = await fetch(
          `${API_BASE_URL}/api/payments/${encodeURIComponent(pendingPaymentId)}/status`,
          { credentials: "include" },
        );
        const pendingStatus = await readJsonResponse(pendingResponse);
        if (!pendingResponse.ok) {
          throw new Error(
            pendingStatus.error || "Your existing payment could not be checked.",
          );
        }
        if (
          pendingStatus.status === "paid" &&
          !pendingStatus.used &&
          pendingStatus.testType === testType
        ) {
          paymentId = pendingPaymentId;
          paidPaymentConfirmed = true;
        } else if (
          pendingStatus.status === "pending" &&
          pendingStatus.testType === testType
        ) {
          existingPaymentPending = true;
          if (await waitForPayment(pendingPaymentId)) {
            paymentId = pendingPaymentId;
            paidPaymentConfirmed = true;
          } else {
            const latestResponse = await fetch(
              `${API_BASE_URL}/api/payments/${encodeURIComponent(pendingPaymentId)}/status`,
              { credentials: "include" },
            );
            const latestStatus = await readJsonResponse(latestResponse);
            if (
              latestResponse.ok &&
              ["failed", "expired", "cancelled"].includes(latestStatus.status)
            ) {
              localStorage.removeItem(pendingKey);
              existingPaymentPending = false;
            }
          }
        } else if (
          pendingStatus.used ||
          ["failed", "expired", "cancelled"].includes(pendingStatus.status)
        ) {
          localStorage.removeItem(pendingKey);
        }
      }
      if (existingPaymentPending && !paymentId) {
        throw new Error(
          "Your M-Pesa payment is still being confirmed. Press START again shortly; you will not be charged again.",
        );
      }
      if (!paymentId) {
        const reusableResponse = await fetch(
          `${API_BASE_URL}/api/payments/reusable/${encodeURIComponent(testType)}`,
          { credentials: "include" },
        );
        const reusable = await readJsonResponse(reusableResponse);
        if (!reusableResponse.ok) {
          throw new Error(
            reusable.error || "Previous payment status could not be checked.",
          );
        }
        if (reusable.checkoutRequestId) {
          paymentId = reusable.checkoutRequestId;
          paidPaymentConfirmed = true;
          localStorage.setItem(pendingKey, paymentId);
        }
      }
      if (!paymentId) {
        const trialResponse = await fetch(`${API_BASE_URL}/api/exam-trials`, {
          credentials: "include",
        });
        trials = await readJsonResponse(trialResponse);
        if (!trialResponse.ok)
          throw new Error(
            trials.error || "Free trial status could not be checked.",
          );
      }
    }

    if (promoValid) {
      startButton.textContent = "GENERATING WITH PROMO CODE...";
    } else if (paymentId) {
      startButton.textContent = "RESUMING YOUR PAID ASSESSMENT...";
    } else if (trials.available?.[testType]) {
      startButton.textContent = "GENERATING FREE TRIAL...";
    } else {
      const amount = testType === "cat" ? 30 : 99;
      const assessmentName = testType === "cat" ? "CAT" : "full exam";
      const wantsToPay = window.confirm(
        `Do you want to pay KES ${amount} to MDQ for this ${assessmentName}?`,
      );
      if (!wantsToPay) return;

      const phoneNumber = window.prompt(
        "Enter the Kenyan M-Pesa number that should receive the payment prompt (e.g. 0712345678 or 0117696933):",
      );
      if (!phoneNumber) return;

      startButton.textContent = "WAITING FOR PAYMENT...";
      const paymentResponse = await fetch(
        `${API_BASE_URL}/api/payments/stk-push`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ phoneNumber, testType }),
        },
      );
      const payment = await readJsonResponse(paymentResponse);
      if (!paymentResponse.ok)
        throw new Error(payment.error || "Payment could not be started.");

      localStorage.setItem(
        pendingPaymentStorageKey(testType),
        payment.checkoutRequestId,
      );
      showGenerationStatus(
        "Payment prompt sent. Approve it on your phone; we will confirm it here.",
        "info",
      );
      const paid = await waitForPayment(payment.checkoutRequestId);
      if (!paid) {
        const latestStatusResponse = await fetch(
          `${API_BASE_URL}/api/payments/${encodeURIComponent(payment.checkoutRequestId)}/status`,
          { credentials: "include" },
        );
        const latestStatus = await readJsonResponse(latestStatusResponse);
        if (
          latestStatusResponse.ok &&
          ["failed", "expired", "cancelled"].includes(latestStatus.status)
        ) {
          localStorage.removeItem(pendingPaymentStorageKey(testType));
        }
        throw new Error("Payment was not completed. Please try again.");
      }
      paymentId = payment.checkoutRequestId;
      paidPaymentConfirmed = true;
      startButton.textContent = "GENERATING ASSESSMENT...";
    }

    if (paymentId) {
      showGenerationStatus(
        "Payment successful. Preparing your assessment.",
        "success",
      );
      startButton.textContent = "PAYMENT SUCCESSFUL...";
      await new Promise((resolve) => setTimeout(resolve, 1500));
      startButton.textContent = "GENERATING ASSESSMENT...";
    }

    showGenerationStatus(
      "Generating your assessment. This may take a few minutes; please keep this page open.",
      "info",
    );
    const formData = new FormData(testForm);
    if (paymentId) formData.append("paymentId", paymentId);
    const response = await fetch(`${API_BASE_URL}/api/generate-test`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    const exam = await readJsonResponse(response);
    if (!response.ok)
      throw new Error(exam.error || `HTTP Error status:${response.status}`);
    exam.year = exam.year || formData.get("year");
    exam.subject = exam.subject || formData.get("subject");
    localStorage.setItem("currentExam", JSON.stringify(exam));
    showGenerationStatus("", "info");

    window.location.href = "./examinterface.html";
  } catch (error) {
    console.error("Could not start paid exam:", error);
    const message = paidPaymentConfirmed
      ? `${error.message} Your payment is confirmed and saved. Press START to retry; you will not be charged again.`
      : error.message;
    showGenerationStatus(message, "error");
  } finally {
    startButton.disabled = false;
    startButton.textContent = "START";
  }
});

function pendingPaymentStorageKey(testType) {
  return `mdqPendingPayment:${String(testType).toLowerCase()}`;
}

function showGenerationStatus(message, state) {
  if (!generationStatus) return;
  generationStatus.textContent = message;
  generationStatus.dataset.state = state;
  generationStatus.setAttribute(
    "role",
    state === "error" ? "alert" : "status",
  );
  generationStatus.hidden = !message;
}

async function waitForPayment(checkoutRequestId) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const response = await fetch(
      `${API_BASE_URL}/api/payments/${checkoutRequestId}/status`,
      { credentials: "include" },
    );
    const status = await readJsonResponse(response);
    if (!response.ok)
      throw new Error(status.error || "Could not check payment status.");
    if (status.status === "paid") return true;
    if (["failed", "expired"].includes(status.status)) return false;
  }
  return false;
}

async function readJsonResponse(response) {
  const responseText = await response.text();
  try {
    return responseText ? JSON.parse(responseText) : {};
  } catch {
    const message = response.headers.get("content-type")?.includes("text/html")
      ? `The server returned an HTML error (HTTP ${response.status}). Check the backend logs and try again.`
      : `The server returned an invalid response (HTTP ${response.status}).`;
    throw new Error(message);
  }
}
