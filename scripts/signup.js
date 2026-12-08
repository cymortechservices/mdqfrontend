//=======FORM SUBMISSION BUTTOM
const submitButton = document.getElementById("create-account");
const errorMessage = document.getElementById("signup-error");
const apiBase = window.MDQ_API || window.location.origin;

//==============EMAIL VERIFICATION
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
const emailInput = document.getElementById("email");
const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+$/;

function isValidEmail(email) {
  const cleanEmail = email.trim().toLowerCase();
  const emailDomain = cleanEmail.split("@")[1];
  const isValidEmail =
    emailRegex.test(cleanEmail) && allowedDomain.includes(emailDomain);

  return { cleanEmail, isValidEmail };
}

emailInput.addEventListener("change", () => {
  const emailValue = emailInput.value;
  const { cleanEmail, isValidEmail: isEmailValid } = isValidEmail(emailValue);

  if (!isEmailValid && cleanEmail !== null) {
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

//=============WHATSAPP NUMBER VERIFICATION
const whatsAppNumberInput = document.getElementById("whatsappnumber");
const whatsAppNumberRegex = /^\+?(\d{3})?0?\d{9}$/;

function isValidWhatsAppNumber(whatsAppNumber) {
  const cleanWhatsAppNumber = whatsAppNumber.trim();
  const validWhatsAppNumber = whatsAppNumberRegex.test(cleanWhatsAppNumber);
  return {
    cleanWhatsAppNumber,
    validWhatsAppNumber,
  };
}

whatsAppNumberInput.addEventListener("change", () => {
  const rawNumber = whatsAppNumberInput.value;
  const { cleanWhatsAppNumber, validWhatsAppNumber: isNumberValid } =
    isValidWhatsAppNumber(rawNumber);

  if (!isNumberValid && cleanWhatsAppNumber !== null) {
    whatsAppNumberInput.classList.add("invalid");
    submitButton.classList.add("disabled");
    whatsAppNumberInput.setCustomValidity(
      "Please enter a valid WhatsApp Number",
    );
    whatsAppNumberInput.reportValidity();
  } else {
    whatsAppNumberInput.classList.remove("invalid");
    submitButton.classList.remove("disabled");
    whatsAppNumberInput.setCustomValidity("");
  }
});

//=============PASSWORD VERIFICATION
const newPasswordEle = document.getElementById("new-password");
const confirmPassword = document.getElementById("cpassword");
const passwordRequirements = document.querySelectorAll(
  "#password-requirements [data-requirement]",
);

function getPasswordRequirements(password) {
  return {
    length: password.length >= 8,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[#$%\^&\(\)?\/@~_{}\[\]\\\-]/.test(password),
  };
}

function updatePasswordRequirements(password) {
  const requirements = getPasswordRequirements(password);
  const missingRequirements = [];

  passwordRequirements.forEach((requirement) => {
    const requirementMet = requirements[requirement.dataset.requirement];
    requirement.classList.toggle("met", requirementMet);
    requirement.classList.toggle("missing", !requirementMet);
    if (!requirementMet) missingRequirements.push(requirement.textContent);
  });

  return missingRequirements;
}

function isValidPassword(newPassword) {
  const validPassword = Object.values(
    getPasswordRequirements(newPassword),
  ).every(Boolean);

  return { validPassword };
}

newPasswordEle.addEventListener("input", () => {
  const cleanPassword = newPasswordEle.value.trim();
  const missingRequirements = updatePasswordRequirements(cleanPassword);
  const isPasswordValid = missingRequirements.length === 0;

  if (cleanPassword && !isPasswordValid) {
    newPasswordEle.classList.add("invalid");
    submitButton.classList.add("disabled");
    newPasswordEle.setCustomValidity(
      `Password is missing: ${missingRequirements.join(", ")}.`,
    );
  } else {
    newPasswordEle.classList.remove("invalid");
    submitButton.classList.remove("disabled");
    newPasswordEle.setCustomValidity("");
  }
});

newPasswordEle.dispatchEvent(new Event("input"));

confirmPassword.addEventListener("change", () => {
  const cPasswordValue = confirmPassword.value;
  const passwordValue = newPasswordEle.value;

  if (cPasswordValue !== passwordValue && cPasswordValue !== null) {
    confirmPassword.classList.add("invalid");
    submitButton.classList.add("disabled");
    confirmPassword.setCustomValidity(
      "Kindly ensure that Both passwords match",
    );
    confirmPassword.reportValidity();
  } else {
    confirmPassword.classList.remove("invalid");
    submitButton.classList.remove("disabled");
    confirmPassword.setCustomValidity("");
  }
});

//==============FORM SUBMISSION
const form = document.getElementById("signup-form");

async function processForm(form) {
  const formData = new FormData(form);
  //email addition
  const { cleanEmail, isValidEmail: isEmailValid } = isValidEmail(
    emailInput.value,
  );
  if (cleanEmail !== null && isEmailValid) {
    formData.delete("email");
    formData.set("studentEmail", cleanEmail);
  }
  //whatsapp NUmber addition
  const rawNumber = whatsAppNumberInput.value;
  const { cleanWhatsAppNumber, validWhatsAppNumber: isNumberValid } =
    isValidWhatsAppNumber(rawNumber);
  if (cleanWhatsAppNumber !== null && isNumberValid) {
    formData.delete("whatsappnumber");
    formData.set("whatsAppNumber", cleanWhatsAppNumber);
  }
  //password addition
  const passwordValue = newPasswordEle.value;
  const cleanPassword = passwordValue.trim();
  const { validPassword: isPasswordValid } = isValidPassword(cleanPassword);
  if (isPasswordValid && cleanPassword !== null) {
    formData.delete("cpassword");
    formData.set("password", cleanPassword);
  }

  const formObject = Object.fromEntries(formData);
  return formObject;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submitButton.disabled = true;
  errorMessage.hidden = true;
  errorMessage.textContent = "Creating your account...";
  errorMessage.hidden = false;
  const formObject = await processForm(form);
  try {
    const response = await fetch(`${apiBase}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(formObject),
    });
    const responseData = await response.json();
    if (!response.ok) {
      errorMessage.textContent =
        responseData.error || "Could not create your account.";
      errorMessage.hidden = false;
    } else {
      const verificationUrl = new URL("/verify-email", window.location.origin);
      verificationUrl.searchParams.set("email", formObject.studentEmail);
      verificationUrl.searchParams.set("created", "1");
      const sharedCat = new URLSearchParams(window.location.search).get(
        "sharedCat",
      );
      if (sharedCat && /^[0-9a-f-]{36}$/i.test(sharedCat)) {
        verificationUrl.searchParams.set("sharedCat", sharedCat);
      }
      verificationUrl.searchParams.set(
        "emailStatus",
        responseData.emailStatus || "sending",
      );
      window.location.href = verificationUrl;
    }
  } catch {
    errorMessage.textContent =
      "Unable to connect right now. Check your connection and try again.";
    errorMessage.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
});
