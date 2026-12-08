const submitButton = document.getElementById("login");
const errorMessage = document.getElementById("login-error");
const apiBase = window.MDQ_API || window.location.origin;
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const form = document.getElementById("login-form");
const allowedDomain = [
  "students.jkuat.ac.ke",
  "students.uonbi.ac.ke",
  "students.mku.ac.ke",
  "students.mu.ac.ke",
  "students.ku.ac.ke",
  "kisiiuniversity.ac.ke",
  "student.maseno.ac.ke",
  "uzimauniversity.ac.ke",
  "student.egerton.ac.ke",
  "student.kemu.ac.ke",
  "student.mmust.ac.ke",
  "school.pu.ac.ke",
  "students.tum.ac.ke",
  "karimique.com",
  "gmail.com",
];
const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+$/;
const passwordRegex =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[#$%\^&\(\)?\/@~_{}\[\]\\\-])[A-Za-z0-9#$%\^&\(\)?\/@~_{}\[\]\\\-]{8,}$/;

function isValidEmail(email) {
  const cleanEmail = email.trim().toLowerCase();
  const emailDomain = cleanEmail.split("@")[1];
  return {
    cleanEmail,
    isValidEmail:
      emailRegex.test(cleanEmail) && allowedDomain.includes(emailDomain),
  };
}

function isValidPassword(password) {
  return { validPassword: passwordRegex.test(password) };
}

const loginParams = new URLSearchParams(window.location.search);
if (loginParams.get("verified") === "1") {
  errorMessage.textContent = "Email verified. You can now log in.";
  errorMessage.classList.add("form-success");
  errorMessage.hidden = false;
}

emailInput.addEventListener("change", () => {
  const { cleanEmail, isValidEmail: valid } = isValidEmail(emailInput.value);
  if (!valid && cleanEmail) {
    emailInput.classList.add("invalid");
    submitButton.classList.add("disabled");
    emailInput.setCustomValidity("You must use your student email");
    emailInput.reportValidity();
  } else {
    emailInput.classList.remove("invalid");
    submitButton.classList.remove("disabled");
    emailInput.setCustomValidity("");
  }
});

passwordInput.addEventListener("change", () => {
  const cleanPassword = passwordInput.value.trim();
  const { validPassword } = isValidPassword(cleanPassword);
  if (!validPassword && cleanPassword) {
    passwordInput.classList.add("invalid");
    submitButton.classList.add("disabled");
    passwordInput.setCustomValidity(
      "Please ensure your password is at least 8 characters long and includes uppercase, lowercase, number, and symbol characters.",
    );
    passwordInput.reportValidity();
  } else {
    passwordInput.classList.remove("invalid");
    submitButton.classList.remove("disabled");
    passwordInput.setCustomValidity("");
  }
});

function processForm() {
  const formData = new FormData(form);
  const { cleanEmail, isValidEmail: validEmail } = isValidEmail(
    emailInput.value,
  );
  if (validEmail) {
    formData.delete("email");
    formData.set("studentEmail", cleanEmail);
  }
  const cleanPassword = passwordInput.value.trim();
  if (isValidPassword(cleanPassword).validPassword) {
    formData.set("password", cleanPassword);
  }
  return Object.fromEntries(formData);
}

function addResendAction(studentEmail) {
  const resendStatus = document.createElement("span");
  resendStatus.textContent = "Verify your student email before logging in.";
  const resendButton = document.createElement("button");
  resendButton.type = "button";
  resendButton.textContent = "Resend verification email";
  resendButton.addEventListener("click", async () => {
    resendButton.disabled = true;
    resendStatus.textContent = "Sending a new verification code...";
    try {
      const response = await fetch(`${apiBase}/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentEmail }),
      });
      const data = await response.json();
      if (response.ok) {
        window.location.href = `/verify-email?email=${encodeURIComponent(studentEmail)}`;
      } else {
        resendStatus.textContent =
          data.error || "Could not resend the verification email.";
      }
    } catch {
      resendStatus.textContent =
        "Unable to connect right now. Check your connection and try again.";
    } finally {
      resendButton.disabled = false;
    }
  });
  errorMessage.replaceChildren(
    resendStatus,
    document.createElement("br"),
    resendButton,
  );
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  errorMessage.hidden = true;
  errorMessage.classList.remove("form-success");
  errorMessage.replaceChildren();
  const formObject = processForm();
  try {
    const response = await fetch(`${apiBase}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(formObject),
    });
    const responseData = await response.json();
    if (!response.ok) {
      if (
        response.status === 403 &&
        responseData.error === "Verify your student email before logging in."
      ) {
        addResendAction(formObject.studentEmail);
      } else {
        errorMessage.textContent =
          responseData.error || "Could not log you in.";
        if (response.status === 404) {
          const signupLink = document.createElement("a");
          signupLink.href = "/signup";
          signupLink.textContent = " Create an account";
          errorMessage.append(signupLink);
        }
      }
      errorMessage.hidden = false;
    } else {
      const sharedCat = loginParams.get("sharedCat");
      window.location.href =
        sharedCat && /^[0-9a-f-]{36}$/i.test(sharedCat)
          ? `/shared-cat?token=${encodeURIComponent(sharedCat)}`
          : "/portal";
    }
  } catch {
    errorMessage.textContent =
      "Unable to connect right now. Check your connection and try again.";
    errorMessage.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});
