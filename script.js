(() => {
  const card = document.getElementById("authCard");
  const overlayContainer = document.getElementById("overlayContainer");

  const signInPanel = document.getElementById("signInPanel");
  const signUpPanel = document.getElementById("signUpPanel");
  const welcomeSignInPanel = document.getElementById("welcomeSignInPanel");
  const welcomeSignUpPanel = document.getElementById("welcomeSignUpPanel");

  const showSignUpBtn = document.getElementById("showSignUpBtn");
  const showSignInBtn = document.getElementById("showSignInBtn");

  const signInForm = document.getElementById("signInForm");
  const signUpForm = document.getElementById("signUpForm");
  const signInStatus = document.getElementById("signInStatus");
  const signUpStatus = document.getElementById("signUpStatus");
  const signInSubmitBtn = document.getElementById("signInSubmitBtn");
  const signUpSubmitBtn = document.getElementById("signUpSubmitBtn");
  const forgotPasswordLink = document.getElementById("forgotPasswordLink");

  const signUpPasswordInput = document.getElementById("signUpPassword");
  const passwordMeter = document.getElementById("passwordMeter");
  const passwordMeterLabel = document.getElementById("passwordMeterLabel");

  const demoAccounts = new Map();
  let focusTimerId = null;
  let pendingTransitionHandler = null;
  let submitTimerId = null;

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function setStatus(element, message, tone = "") {
    element.textContent = message;
    element.classList.remove("is-error", "is-success");
    if (tone) {
      element.classList.add(tone);
    }
  }

  function setFieldError(input, hasError) {
    const wrap = input.closest(".field-wrap");
    if (!wrap) return;
    wrap.classList.toggle("has-error", hasError);
    if (hasError) {
      input.setAttribute("aria-invalid", "true");
      wrap.classList.remove("is-shaking");
      void wrap.offsetWidth;
      wrap.classList.add("is-shaking");
    } else {
      input.removeAttribute("aria-invalid");
      wrap.classList.remove("is-shaking");
    }
  }

  function clearFormErrors(form) {
    form.querySelectorAll(".field-input").forEach((input) => {
      setFieldError(input, false);
    });
  }

  function setButtonLoading(button, isLoading, defaultLabel) {
    button.classList.toggle("is-loading", isLoading);
    button.disabled = isLoading;
    const labelSpan = button.querySelector(".btn-label");
    if (labelSpan) {
      labelSpan.textContent = isLoading ? "PLEASE WAIT" : defaultLabel;
    }
  }

  function setPanelActive(panel, isActive) {
    panel.setAttribute("aria-hidden", String(!isActive));
    if (isActive) {
      panel.removeAttribute("inert");
    } else {
      panel.setAttribute("inert", "");
    }
  }

  function clearPendingFocus() {
    if (focusTimerId !== null) {
      window.clearTimeout(focusTimerId);
      focusTimerId = null;
    }
    if (pendingTransitionHandler) {
      overlayContainer.removeEventListener("transitionend", pendingTransitionHandler);
      pendingTransitionHandler = null;
    }
  }

  function focusActiveInputAfterTransition(isSignUp) {
    clearPendingFocus();
    const targetInput = isSignUp
      ? document.getElementById("signUpName")
      : document.getElementById("signInEmail");

    const focusTarget = () => {
      clearPendingFocus();
      card.scrollLeft = 0;
      card.scrollTop = 0;
      if (targetInput && !targetInput.closest("[inert]")) {
        targetInput.focus({ preventScroll: true });
      }
    };

    if (prefersReducedMotion()) {
      focusTarget();
      return;
    }

    pendingTransitionHandler = (event) => {
      if (event.target === overlayContainer && event.propertyName === "transform") {
        focusTarget();
      }
    };

    overlayContainer.addEventListener("transitionend", pendingTransitionHandler);
    focusTimerId = window.setTimeout(focusTarget, 680);
  }

  function setMode(mode, { moveFocus = false } = {}) {
    if (submitTimerId !== null) {
      window.clearTimeout(submitTimerId);
      submitTimerId = null;
    }
    setButtonLoading(signInSubmitBtn, false, "SIGN IN");
    setButtonLoading(signUpSubmitBtn, false, "SIGN UP");

    const isSignUp = mode === "signup";
    card.classList.toggle("is-signup", isSignUp);
    card.dataset.mode = mode;

    setPanelActive(signUpPanel, isSignUp);
    setPanelActive(welcomeSignInPanel, isSignUp);
    setPanelActive(signInPanel, !isSignUp);
    setPanelActive(welcomeSignUpPanel, !isSignUp);

    clearFormErrors(signInForm);
    clearFormErrors(signUpForm);
    setStatus(signInStatus, "");
    setStatus(signUpStatus, "");

    if (moveFocus) {
      focusActiveInputAfterTransition(isSignUp);
    } else {
      clearPendingFocus();
    }
  }

  showSignUpBtn.addEventListener("click", (event) => {
    const triggeredByKeyboard = event.detail === 0;
    setMode("signup", { moveFocus: triggeredByKeyboard });
  });

  showSignInBtn.addEventListener("click", (event) => {
    const triggeredByKeyboard = event.detail === 0;
    setMode("signin", { moveFocus: triggeredByKeyboard });
  });

  // Clear field errors on user input
  card.querySelectorAll(".field-input").forEach((input) => {
    input.addEventListener("input", () => {
      setFieldError(input, false);
      const form = input.closest("form");
      if (form === signInForm) setStatus(signInStatus, "");
      if (form === signUpForm) setStatus(signUpStatus, "");
    });
  });

  // Show/Hide password toggles
  card.querySelectorAll(".password-toggle").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const targetId = toggle.dataset.target;
      const input = targetId ? document.getElementById(targetId) : null;
      if (!input) return;

      const showing = input.type === "text";
      input.type = showing ? "password" : "text";
      toggle.setAttribute("aria-pressed", String(!showing));
      toggle.setAttribute(
        "aria-label",
        showing ? "Show password" : "Hide password"
      );
    });
  });

  // Live password strength indicator on Create Account
  function scorePassword(value) {
    if (!value) return { score: 0, label: "6+ characters" };
    if (value.length < 6) return { score: 1, label: "Too short" };

    let points = 1;
    if (value.length >= 8) points += 1;
    if (/[A-Z]/.test(value) && /[a-z]/.test(value)) points += 1;
    if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) points += 1;

    const labels = ["6+ characters", "Weak", "Fair", "Good", "Strong"];
    return { score: points, label: labels[points] };
  }

  signUpPasswordInput.addEventListener("input", () => {
    const { score, label } = scorePassword(signUpPasswordInput.value);
    passwordMeter.dataset.strength = String(score);
    passwordMeterLabel.textContent = label;
  });

  // Social sign-in / sign-up buttons
  card.querySelectorAll(".social-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const provider = button.dataset.provider || "Social";
      const inSignUp = Boolean(button.closest("#signUpPanel"));
      const targetStatus = inSignUp ? signUpStatus : signInStatus;
      const actionLabel = inSignUp ? "Sign up" : "Sign in";
      setStatus(
        targetStatus,
        `${actionLabel} with ${provider} ready (demo mode).`,
        "is-success"
      );
    });
  });

  // Forgot Password link
  forgotPasswordLink.addEventListener("click", (event) => {
    event.preventDefault();
    const emailInput = document.getElementById("signInEmail");
    const email = emailInput.value.trim();

    if (email && emailInput.checkValidity()) {
      setFieldError(emailInput, false);
      setStatus(
        signInStatus,
        `Reset link previewed for ${email}.`,
        "is-success"
      );
    } else {
      setFieldError(emailInput, true);
      setStatus(
        signInStatus,
        "Enter your e-mail above to preview a reset link.",
        "is-error"
      );
      emailInput.focus({ preventScroll: true });
    }
  });

  function runSubmitDelay(callback) {
    if (submitTimerId !== null) {
      window.clearTimeout(submitTimerId);
    }
    const delay = prefersReducedMotion() ? 60 : 340;
    submitTimerId = window.setTimeout(() => {
      submitTimerId = null;
      callback();
    }, delay);
  }

  // Form submissions (client-side validation + simulated auth response)
  signInForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (signInSubmitBtn.disabled) return;

    const emailInput = document.getElementById("signInEmail");
    const passwordInput = document.getElementById("signInPassword");

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const emailInvalid = !email || !emailInput.checkValidity();
    const passwordInvalid = !password;

    setFieldError(emailInput, emailInvalid);
    setFieldError(passwordInput, passwordInvalid);

    if (emailInvalid) {
      setStatus(signInStatus, "Please enter a valid e-mail address.", "is-error");
      emailInput.focus({ preventScroll: true });
      return;
    }

    if (passwordInvalid) {
      setStatus(signInStatus, "Please enter your password.", "is-error");
      passwordInput.focus({ preventScroll: true });
      return;
    }

    setStatus(signInStatus, "");
    setButtonLoading(signInSubmitBtn, true, "SIGN IN");

    runSubmitDelay(() => {
      setButtonLoading(signInSubmitBtn, false, "SIGN IN");
      const knownUser = demoAccounts.get(email.toLowerCase());
      const message = knownUser
        ? `Welcome back, ${knownUser}! Signed in (demo).`
        : `Signed in as ${email} (demo).`;
      setStatus(signInStatus, message, "is-success");
    });
  });

  signUpForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (signUpSubmitBtn.disabled) return;

    const nameInput = document.getElementById("signUpName");
    const emailInput = document.getElementById("signUpEmail");
    const passwordInput = document.getElementById("signUpPassword");

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    const nameInvalid = !name;
    const emailInvalid = !email || !emailInput.checkValidity();
    const passwordInvalid = password.length < 6;

    setFieldError(nameInput, nameInvalid);
    setFieldError(emailInput, emailInvalid);
    setFieldError(passwordInput, passwordInvalid);

    if (nameInvalid) {
      setStatus(signUpStatus, "Please enter your name.", "is-error");
      nameInput.focus({ preventScroll: true });
      return;
    }

    if (emailInvalid) {
      setStatus(signUpStatus, "Please enter a valid e-mail address.", "is-error");
      emailInput.focus({ preventScroll: true });
      return;
    }

    if (passwordInvalid) {
      setStatus(
        signUpStatus,
        "Password must be at least 6 characters.",
        "is-error"
      );
      passwordInput.focus({ preventScroll: true });
      return;
    }

    setStatus(signUpStatus, "");
    setButtonLoading(signUpSubmitBtn, true, "SIGN UP");

    runSubmitDelay(() => {
      setButtonLoading(signUpSubmitBtn, false, "SIGN UP");
      demoAccounts.set(email.toLowerCase(), name);
      setStatus(
        signUpStatus,
        `Account created for ${name} (demo).`,
        "is-success"
      );
    });
  });
})();
