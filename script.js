(() => {
  const card = document.getElementById("authCard");
  const overlayContainer = document.getElementById("overlayContainer");
  const popupStack = document.getElementById("popupStack");

  const authenticatedPanel = document.getElementById("authenticatedPanel");
  const sessionUserName = document.getElementById("sessionUserName");
  const sessionUserEmail = document.getElementById("sessionUserEmail");
  const sessionLoginBtn = document.getElementById("sessionLoginBtn");
  const sessionSignUpBtn = document.getElementById("sessionSignUpBtn");
  const sessionLogoutBtn = document.getElementById("sessionLogoutBtn");

  const signInPanel = document.getElementById("signInPanel");
  const signUpPanel = document.getElementById("signUpPanel");
  const welcomeSignInPanel = document.getElementById("welcomeSignInPanel");
  const welcomeSignUpPanel = document.getElementById("welcomeSignUpPanel");

  const rightOverlayTitle = document.getElementById("rightOverlayTitle");
  const rightOverlayCopy = document.getElementById("rightOverlayCopy");
  const showSignUpBtn = document.getElementById("showSignUpBtn");
  const showSignInBtn = document.getElementById("showSignInBtn");

  const loginTabBtn = document.getElementById("loginTabBtn");
  const signUpTabBtn = document.getElementById("signUpTabBtn");
  const inlineSignUpBtn = document.getElementById("inlineSignUpBtn");
  const signUpToLoginBtn = document.getElementById("signUpToLoginBtn");

  // Sign In form
  const signInForm = document.getElementById("signInForm");
  const signInEmail = document.getElementById("signInEmail");
  const signInPassword = document.getElementById("signInPassword");
  const signInSubmitBtn = document.getElementById("signInSubmitBtn");
  const signInStatus = document.getElementById("signInStatus");
  const forgotPasswordLink = document.getElementById("forgotPasswordLink");

  // Sign Up 3-step forms
  const signUpEmailForm = document.getElementById("signUpEmailForm");
  const signUpName = document.getElementById("signUpName");
  const signUpEmail = document.getElementById("signUpEmail");
  const signUpSendOtpBtn = document.getElementById("signUpSendOtpBtn");
  const signUpEmailStatus = document.getElementById("signUpEmailStatus");

  const signUpOtpForm = document.getElementById("signUpOtpForm");
  const signUpOtpTargetEmail = document.getElementById("signUpOtpTargetEmail");
  const signUpOtpInput = document.getElementById("signUpOtpInput");
  const signUpResendOtpBtn = document.getElementById("signUpResendOtpBtn");
  const signUpChangeEmailBtn = document.getElementById("signUpChangeEmailBtn");
  const signUpVerifyOtpBtn = document.getElementById("signUpVerifyOtpBtn");
  const signUpOtpStatus = document.getElementById("signUpOtpStatus");

  const signUpPasswordForm = document.getElementById("signUpPasswordForm");
  const signUpVerifiedEmail = document.getElementById("signUpVerifiedEmail");
  const signUpNewPassword = document.getElementById("signUpNewPassword");
  const signUpConfirmPassword = document.getElementById("signUpConfirmPassword");
  const signUpPasswordMeter = document.getElementById("signUpPasswordMeter");
  const signUpPasswordMeterLabel = document.getElementById("signUpPasswordMeterLabel");
  const signUpCompleteBtn = document.getElementById("signUpCompleteBtn");
  const signUpPasswordStatus = document.getElementById("signUpPasswordStatus");

  // Forgot Password 3-step forms
  const forgotEmailForm = document.getElementById("forgotEmailForm");
  const forgotEmail = document.getElementById("forgotEmail");
  const forgotSendOtpBtn = document.getElementById("forgotSendOtpBtn");
  const forgotEmailStatus = document.getElementById("forgotEmailStatus");
  const forgotBackToLoginBtn1 = document.getElementById("forgotBackToLoginBtn1");

  const forgotOtpForm = document.getElementById("forgotOtpForm");
  const forgotOtpTargetEmail = document.getElementById("forgotOtpTargetEmail");
  const forgotOtpInput = document.getElementById("forgotOtpInput");
  const forgotResendOtpBtn = document.getElementById("forgotResendOtpBtn");
  const forgotChangeEmailBtn = document.getElementById("forgotChangeEmailBtn");
  const forgotVerifyOtpBtn = document.getElementById("forgotVerifyOtpBtn");
  const forgotOtpStatus = document.getElementById("forgotOtpStatus");
  const forgotBackToLoginBtn2 = document.getElementById("forgotBackToLoginBtn2");

  const forgotPasswordForm = document.getElementById("forgotPasswordForm");
  const forgotVerifiedEmail = document.getElementById("forgotVerifiedEmail");
  const forgotNewPassword = document.getElementById("forgotNewPassword");
  const forgotConfirmPassword = document.getElementById("forgotConfirmPassword");
  const forgotPasswordMeter = document.getElementById("forgotPasswordMeter");
  const forgotPasswordMeterLabel = document.getElementById("forgotPasswordMeterLabel");
  const forgotCompleteBtn = document.getElementById("forgotCompleteBtn");
  const forgotPasswordStatus = document.getElementById("forgotPasswordStatus");

  const signupState = {
    step: "email",
    name: "",
    email: "",
    verificationToken: "",
    cooldownTimer: null,
  };

  const forgotState = {
    step: "email",
    email: "",
    verificationToken: "",
    cooldownTimer: null,
  };

  let focusTimerId = null;
  let pendingTransitionHandler = null;

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function showPopup(tone, title, message, durationMs = 5200) {
    const toast = document.createElement("div");
    toast.className = `popup-toast ${tone === "success" ? "is-success" : "is-error"}`;
    toast.setAttribute("role", "alert");

    const iconSvg =
      tone === "success"
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/></svg>`;

    const iconEl = document.createElement("span");
    iconEl.className = "popup-icon";
    iconEl.innerHTML = iconSvg;

    const bodyEl = document.createElement("div");
    bodyEl.className = "popup-body";

    const titleEl = document.createElement("p");
    titleEl.className = "popup-title";
    titleEl.textContent = title;

    const msgEl = document.createElement("p");
    msgEl.className = "popup-message";
    msgEl.textContent = message;

    bodyEl.append(titleEl, msgEl);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "popup-close";
    closeBtn.setAttribute("aria-label", "Dismiss notification");
    closeBtn.textContent = "\u00d7";

    toast.append(iconEl, bodyEl, closeBtn);
    popupStack.appendChild(toast);

    // Keep at most 3 popups stacked
    while (popupStack.children.length > 3) {
      popupStack.firstElementChild.remove();
    }

    let timerId = null;
    const dismiss = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (!toast.isConnected || toast.classList.contains("is-leaving")) return;
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 190);
    };

    closeBtn.addEventListener("click", dismiss);
    toast.addEventListener("mouseenter", () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    });
    toast.addEventListener("mouseleave", () => {
      if (durationMs > 0) {
        timerId = window.setTimeout(dismiss, 2400);
      }
    });

    if (durationMs > 0) {
      timerId = window.setTimeout(dismiss, durationMs);
    }
  }

  function setStatus(element, message, tone = "") {
    if (!element) return;
    element.textContent = message;
    element.classList.remove("is-error", "is-success");
    if (tone) {
      element.classList.add(tone);
    }
  }

  function setFieldError(input, hasError) {
    if (!input) return;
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
    if (!form) return;
    form.querySelectorAll(".field-input").forEach((input) => {
      setFieldError(input, false);
    });
  }

  function setButtonLoading(button, isLoading, defaultLabel) {
    if (!button) return;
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

  function focusInputSafely(input, delayForTransition = false) {
    if (!input) return;
    const run = () => {
      clearPendingFocus();
      card.scrollLeft = 0;
      card.scrollTop = 0;
      if (!input.closest("[inert]") && !input.closest(".is-hidden")) {
        input.focus({ preventScroll: true });
      }
    };

    if (!delayForTransition || prefersReducedMotion()) {
      run();
      return;
    }

    clearPendingFocus();
    pendingTransitionHandler = (event) => {
      if (event.target === overlayContainer && event.propertyName === "transform") {
        run();
      }
    };
    overlayContainer.addEventListener("transitionend", pendingTransitionHandler);
    focusTimerId = window.setTimeout(run, 680);
  }

  function startCooldown(button, stateObj, seconds = 30) {
    if (stateObj.cooldownTimer !== null) {
      window.clearInterval(stateObj.cooldownTimer);
      stateObj.cooldownTimer = null;
    }
    let remaining = seconds;
    button.disabled = true;
    button.textContent = `Resend OTP (${remaining}s)`;

    stateObj.cooldownTimer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(stateObj.cooldownTimer);
        stateObj.cooldownTimer = null;
        button.disabled = false;
        button.textContent = "Resend OTP";
      } else {
        button.textContent = `Resend OTP (${remaining}s)`;
      }
    }, 1000);
  }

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

  function bindPasswordMeter(input, meter, labelEl) {
    input.addEventListener("input", () => {
      const { score, label } = scorePassword(input.value);
      meter.dataset.strength = String(score);
      labelEl.textContent = label;
    });
  }

  function showSignUpStep(step) {
    signupState.step = step;
    signUpEmailForm.classList.toggle("is-hidden", step !== "email");
    signUpOtpForm.classList.toggle("is-hidden", step !== "otp");
    signUpPasswordForm.classList.toggle("is-hidden", step !== "password");

    clearFormErrors(signUpEmailForm);
    clearFormErrors(signUpOtpForm);
    clearFormErrors(signUpPasswordForm);
    setStatus(signUpEmailStatus, "");
    setStatus(signUpOtpStatus, "");
    setStatus(signUpPasswordStatus, "");
  }

  function showForgotStep(step) {
    forgotState.step = step;
    forgotEmailForm.classList.toggle("is-hidden", step !== "email");
    forgotOtpForm.classList.toggle("is-hidden", step !== "otp");
    forgotPasswordForm.classList.toggle("is-hidden", step !== "password");

    clearFormErrors(forgotEmailForm);
    clearFormErrors(forgotOtpForm);
    clearFormErrors(forgotPasswordForm);
    setStatus(forgotEmailStatus, "");
    setStatus(forgotOtpStatus, "");
    setStatus(forgotPasswordStatus, "");
  }

  function showLeftSubView(view) {
    // view: "signin" | "forgot"
    const isForgot = view === "forgot";
    signInForm.classList.toggle("is-hidden", isForgot);
    if (!isForgot) {
      forgotEmailForm.classList.add("is-hidden");
      forgotOtpForm.classList.add("is-hidden");
      forgotPasswordForm.classList.add("is-hidden");
    } else {
      showForgotStep(forgotState.step);
    }

    if (isForgot) {
      rightOverlayTitle.textContent = "Reset Password";
      rightOverlayCopy.textContent =
        "Verify your email with a 6-digit OTP to create a new password";
    } else {
      rightOverlayTitle.textContent = "New Here?";
      rightOverlayCopy.textContent =
        "Sign up with your email and verify via OTP to get started";
    }
  }

  function updateRouteUrl(mode, pushHistory = true) {
    const routeMap = {
      signin: "/login",
      signup: "/signup",
      forgot: "/forgot-password",
      authenticated: "/",
    };
    const targetPath = routeMap[mode] || "/login";
    if (pushHistory && window.location.pathname !== targetPath) {
      window.history.pushState({ mode }, "", targetPath);
    }
  }

  function setMode(mode, { moveFocus = false, pushHistory = true, prefillEmail = "" } = {}) {
    const isAuthenticated = mode === "authenticated";
    const isSignUp = mode === "signup";
    const isForgot = mode === "forgot";

    card.classList.toggle("is-authenticated", isAuthenticated);
    card.classList.toggle("is-signup", isSignUp);
    card.dataset.mode = mode;

    setPanelActive(authenticatedPanel, isAuthenticated);
    setPanelActive(signUpPanel, !isAuthenticated && isSignUp);
    setPanelActive(welcomeSignInPanel, !isAuthenticated && isSignUp);
    setPanelActive(signInPanel, !isAuthenticated && !isSignUp);
    setPanelActive(welcomeSignUpPanel, !isAuthenticated && !isSignUp);

    loginTabBtn.classList.toggle("is-active", !isSignUp && !isForgot);
    signUpTabBtn.classList.toggle("is-active", isSignUp);

    if (!isAuthenticated) {
      if (isSignUp) {
        showSignUpStep(signupState.step);
      } else if (isForgot) {
        if (prefillEmail) {
          forgotEmail.value = prefillEmail;
        } else if (!forgotEmail.value && signInEmail.value.trim()) {
          forgotEmail.value = signInEmail.value.trim();
        }
        showLeftSubView("forgot");
      } else {
        showLeftSubView("signin");
        if (prefillEmail) {
          signInEmail.value = prefillEmail;
          signInPassword.value = "";
        }
      }
    }

    updateRouteUrl(mode, pushHistory);

    if (moveFocus && !isAuthenticated) {
      if (isSignUp) {
        const target =
          signupState.step === "otp"
            ? signUpOtpInput
            : signupState.step === "password"
            ? signUpNewPassword
            : signUpEmail;
        focusInputSafely(target, true);
      } else if (isForgot) {
        const target =
          forgotState.step === "otp"
            ? forgotOtpInput
            : forgotState.step === "password"
            ? forgotNewPassword
            : forgotEmail;
        focusInputSafely(target, false);
      } else {
        const target = signInEmail.value.trim() ? signInPassword : signInEmail;
        focusInputSafely(target, true);
      }
    } else {
      clearPendingFocus();
    }
  }

  async function postJson(url, payload) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    let data = {};
    try {
      data = await response.json();
    } catch {
      data = { ok: false, message: "Unexpected response from server." };
    }
    return { status: response.status, ok: response.ok && Boolean(data.ok), data };
  }

  function renderAuthenticatedUser(user, { pushHistory = true } = {}) {
    sessionUserName.textContent = user.name ? `Welcome, ${user.name}` : "Welcome";
    sessionUserEmail.textContent = user.email || "";
    setMode("authenticated", { pushHistory });
  }

  // Navigation & switcher handlers
  showSignUpBtn.addEventListener("click", (event) => {
    showSignUpStep("email");
    setMode("signup", { moveFocus: event.detail === 0 || true });
  });

  showSignInBtn.addEventListener("click", () => {
    setMode("signin", { moveFocus: true });
  });

  loginTabBtn.addEventListener("click", () => {
    setMode("signin", { moveFocus: true });
  });

  signUpTabBtn.addEventListener("click", () => {
    showSignUpStep("email");
    setMode("signup", { moveFocus: true });
  });

  inlineSignUpBtn.addEventListener("click", () => {
    showSignUpStep("email");
    setMode("signup", { moveFocus: true });
  });

  signUpToLoginBtn.addEventListener("click", () => {
    setMode("signin", { moveFocus: true });
  });

  forgotPasswordLink.addEventListener("click", (event) => {
    event.preventDefault();
    showForgotStep("email");
    setMode("forgot", {
      moveFocus: true,
      prefillEmail: signInEmail.value.trim(),
    });
  });

  forgotBackToLoginBtn1.addEventListener("click", () => {
    setMode("signin", { moveFocus: true });
  });

  forgotBackToLoginBtn2.addEventListener("click", () => {
    setMode("signin", { moveFocus: true });
  });

  sessionLoginBtn.addEventListener("click", () => {
    setMode("signin", { moveFocus: true });
  });

  sessionSignUpBtn.addEventListener("click", () => {
    showSignUpStep("email");
    setMode("signup", { moveFocus: true });
  });

  sessionLogoutBtn.addEventListener("click", async () => {
    try {
      const { ok, data } = await postJson("/api/logout", {});
      showPopup(
        ok ? "success" : "error",
        ok ? "Logged Out" : "Logout Error",
        data.message || "Logged out."
      );
      signInPassword.value = "";
      setMode("signin", { moveFocus: true });
    } catch {
      showPopup("error", "Network Error", "Could not reach authentication server.");
    }
  });

  window.addEventListener("popstate", () => {
    applyRouteFromLocation(false);
  });

  // Clear field errors on input & sanitize OTP digits
  card.querySelectorAll(".field-input").forEach((input) => {
    input.addEventListener("input", () => {
      if (input.classList.contains("field-input--otp")) {
        input.value = input.value.replace(/\D+/g, "").slice(0, 6);
      }
      setFieldError(input, false);
    });
  });

  // Password show/hide toggles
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

  bindPasswordMeter(signUpNewPassword, signUpPasswordMeter, signUpPasswordMeterLabel);
  bindPasswordMeter(forgotNewPassword, forgotPasswordMeter, forgotPasswordMeterLabel);

  // ---------------- SIGN UP STEP 1: SEND OTP ----------------
  async function requestSignUpOtp() {
    const email = signUpEmail.value.trim();
    const name = signUpName.value.trim();
    const emailInvalid = !email || !signUpEmail.checkValidity();

    setFieldError(signUpEmail, emailInvalid);
    if (emailInvalid) {
      const msg = "Please enter a valid email address.";
      setStatus(signUpEmailStatus, msg, "is-error");
      showPopup("error", "Invalid Email", msg);
      signUpEmail.focus({ preventScroll: true });
      return;
    }

    setStatus(signUpEmailStatus, "");
    setButtonLoading(signUpSendOtpBtn, true, "SEND OTP");

    try {
      const { ok, data } = await postJson("/api/signup/send-otp", { name, email });
      setButtonLoading(signUpSendOtpBtn, false, "SEND OTP");

      if (!ok) {
        const msg = data.message || "Could not send OTP.";
        setStatus(signUpEmailStatus, msg, "is-error");
        showPopup("error", "Send OTP Failed", msg);
        return;
      }

      signupState.email = data.email || email.toLowerCase();
      signupState.name = name;
      signupState.verificationToken = "";
      signUpOtpTargetEmail.textContent = signupState.email;
      signUpOtpInput.value = "";

      showPopup("success", "OTP Sent", data.message);
      showSignUpStep("otp");
      startCooldown(signUpResendOtpBtn, signupState, 30);
      focusInputSafely(signUpOtpInput);
    } catch {
      setButtonLoading(signUpSendOtpBtn, false, "SEND OTP");
      const msg = "Server unavailable. Please check that the server is running.";
      setStatus(signUpEmailStatus, msg, "is-error");
      showPopup("error", "Connection Error", msg);
    }
  }

  signUpEmailForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (signUpSendOtpBtn.disabled) return;
    requestSignUpOtp();
  });

  signUpResendOtpBtn.addEventListener("click", async () => {
    if (signUpResendOtpBtn.disabled) return;
    signUpResendOtpBtn.disabled = true;
    try {
      const { ok, data } = await postJson("/api/signup/send-otp", {
        name: signupState.name,
        email: signupState.email,
      });
      if (ok) {
        showPopup("success", "OTP Resent", data.message);
        setStatus(signUpOtpStatus, data.message, "is-success");
        startCooldown(signUpResendOtpBtn, signupState, 30);
      } else {
        showPopup("error", "Resend Failed", data.message || "Could not resend OTP.");
        signUpResendOtpBtn.disabled = false;
      }
    } catch {
      showPopup("error", "Connection Error", "Failed to reach server.");
      signUpResendOtpBtn.disabled = false;
    }
  });

  signUpChangeEmailBtn.addEventListener("click", () => {
    showSignUpStep("email");
    focusInputSafely(signUpEmail);
  });

  // ---------------- SIGN UP STEP 2: VERIFY OTP ----------------
  signUpOtpForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (signUpVerifyOtpBtn.disabled) return;

    const otp = signUpOtpInput.value.trim();
    const otpInvalid = !/^\d{6}$/.test(otp);
    setFieldError(signUpOtpInput, otpInvalid);

    if (otpInvalid) {
      const msg = "Please enter the 6-digit numeric OTP.";
      setStatus(signUpOtpStatus, msg, "is-error");
      showPopup("error", "Invalid OTP Format", msg);
      signUpOtpInput.focus({ preventScroll: true });
      return;
    }

    setStatus(signUpOtpStatus, "");
    setButtonLoading(signUpVerifyOtpBtn, true, "VERIFY OTP");

    try {
      const { ok, data } = await postJson("/api/signup/verify-otp", {
        email: signupState.email,
        otp,
      });
      setButtonLoading(signUpVerifyOtpBtn, false, "VERIFY OTP");

      if (!ok) {
        const msg = data.message || "Wrong OTP.";
        setFieldError(signUpOtpInput, true);
        setStatus(signUpOtpStatus, msg, "is-error");
        showPopup("error", "Wrong OTP", msg);
        signUpOtpInput.focus({ preventScroll: true });
        return;
      }

      signupState.verificationToken = data.verificationToken;
      signUpVerifiedEmail.textContent = signupState.email;
      signUpNewPassword.value = "";
      signUpConfirmPassword.value = "";
      signUpPasswordMeter.dataset.strength = "0";
      signUpPasswordMeterLabel.textContent = "6+ characters";

      showPopup("success", "OTP Matched", data.message);
      showSignUpStep("password");
      focusInputSafely(signUpNewPassword);
    } catch {
      setButtonLoading(signUpVerifyOtpBtn, false, "VERIFY OTP");
      const msg = "Could not verify OTP due to a network error.";
      setStatus(signUpOtpStatus, msg, "is-error");
      showPopup("error", "Connection Error", msg);
    }
  });

  // ---------------- SIGN UP STEP 3: CREATE PASSWORD ----------------
  signUpPasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (signUpCompleteBtn.disabled) return;

    const password = signUpNewPassword.value;
    const confirmPassword = signUpConfirmPassword.value;
    const shortPw = password.length < 6;
    const mismatch = password !== confirmPassword;

    setFieldError(signUpNewPassword, shortPw);
    setFieldError(signUpConfirmPassword, mismatch || !confirmPassword);

    if (shortPw) {
      const msg = "Password must be at least 6 characters long.";
      setStatus(signUpPasswordStatus, msg, "is-error");
      showPopup("error", "Weak Password", msg);
      signUpNewPassword.focus({ preventScroll: true });
      return;
    }

    if (mismatch) {
      const msg = "New password and confirm password do not match.";
      setStatus(signUpPasswordStatus, msg, "is-error");
      showPopup("error", "Password Mismatch", msg);
      signUpConfirmPassword.focus({ preventScroll: true });
      return;
    }

    setStatus(signUpPasswordStatus, "");
    setButtonLoading(signUpCompleteBtn, true, "CREATE ACCOUNT");

    try {
      const { ok, data } = await postJson("/api/signup/complete", {
        name: signupState.name,
        email: signupState.email,
        password,
        confirmPassword,
        verificationToken: signupState.verificationToken,
      });
      setButtonLoading(signUpCompleteBtn, false, "CREATE ACCOUNT");

      if (!ok) {
        const msg = data.message || "Could not create account.";
        setStatus(signUpPasswordStatus, msg, "is-error");
        showPopup("error", "Signup Failed", msg);
        return;
      }

      const registeredEmail = data.email || signupState.email;
      showPopup("success", "Account Created", data.message);

      // Reset signup wizard and redirect to Login with email pre-filled
      signupState.verificationToken = "";
      showSignUpStep("email");
      setMode("signin", {
        moveFocus: true,
        prefillEmail: registeredEmail,
      });
      setStatus(
        signInStatus,
        "Account created. Enter your password to login.",
        "is-success"
      );
    } catch {
      setButtonLoading(signUpCompleteBtn, false, "CREATE ACCOUNT");
      const msg = "Could not complete account creation.";
      setStatus(signUpPasswordStatus, msg, "is-error");
      showPopup("error", "Connection Error", msg);
    }
  });

  // ---------------- LOGIN ----------------
  signInForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (signInSubmitBtn.disabled) return;

    const email = signInEmail.value.trim();
    const password = signInPassword.value;

    const emailInvalid = !email || !signInEmail.checkValidity();
    const passwordInvalid = !password;

    setFieldError(signInEmail, emailInvalid);
    setFieldError(signInPassword, passwordInvalid);

    if (emailInvalid) {
      const msg = "Please enter a valid email address.";
      setStatus(signInStatus, msg, "is-error");
      showPopup("error", "Invalid Email", msg);
      signInEmail.focus({ preventScroll: true });
      return;
    }

    if (passwordInvalid) {
      const msg = "Please enter your password.";
      setStatus(signInStatus, msg, "is-error");
      showPopup("error", "Password Required", msg);
      signInPassword.focus({ preventScroll: true });
      return;
    }

    setStatus(signInStatus, "");
    setButtonLoading(signInSubmitBtn, true, "LOGIN");

    try {
      const { ok, data } = await postJson("/api/login", { email, password });
      setButtonLoading(signInSubmitBtn, false, "LOGIN");

      if (!ok) {
        const msg = data.message || "Login failed.";
        setStatus(signInStatus, msg, "is-error");
        showPopup("error", "Login Failed", msg);
        return;
      }

      setStatus(signInStatus, data.message, "is-success");
      showPopup("success", "Login Successful", data.message);
      renderAuthenticatedUser(data.user || { email });
    } catch {
      setButtonLoading(signInSubmitBtn, false, "LOGIN");
      const msg = "Could not connect to authentication server.";
      setStatus(signInStatus, msg, "is-error");
      showPopup("error", "Connection Error", msg);
    }
  });

  // ---------------- FORGOT PASSWORD STEP 1: SEND OTP ----------------
  forgotEmailForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (forgotSendOtpBtn.disabled) return;

    const email = forgotEmail.value.trim();
    const emailInvalid = !email || !forgotEmail.checkValidity();
    setFieldError(forgotEmail, emailInvalid);

    if (emailInvalid) {
      const msg = "Please enter a valid registered email address.";
      setStatus(forgotEmailStatus, msg, "is-error");
      showPopup("error", "Invalid Email", msg);
      forgotEmail.focus({ preventScroll: true });
      return;
    }

    setStatus(forgotEmailStatus, "");
    setButtonLoading(forgotSendOtpBtn, true, "SEND OTP");

    try {
      const { ok, data } = await postJson("/api/forgot-password/send-otp", {
        email,
      });
      setButtonLoading(forgotSendOtpBtn, false, "SEND OTP");

      if (!ok) {
        const msg = data.message || "Failed to send reset OTP.";
        setStatus(forgotEmailStatus, msg, "is-error");
        showPopup("error", "Reset OTP Failed", msg);
        return;
      }

      forgotState.email = data.email || email.toLowerCase();
      forgotState.verificationToken = "";
      forgotOtpTargetEmail.textContent = forgotState.email;
      forgotOtpInput.value = "";

      showPopup("success", "Reset OTP Sent", data.message);
      showForgotStep("otp");
      startCooldown(forgotResendOtpBtn, forgotState, 30);
      focusInputSafely(forgotOtpInput);
    } catch {
      setButtonLoading(forgotSendOtpBtn, false, "SEND OTP");
      const msg = "Could not connect to server.";
      setStatus(forgotEmailStatus, msg, "is-error");
      showPopup("error", "Connection Error", msg);
    }
  });

  forgotResendOtpBtn.addEventListener("click", async () => {
    if (forgotResendOtpBtn.disabled) return;
    forgotResendOtpBtn.disabled = true;
    try {
      const { ok, data } = await postJson("/api/forgot-password/send-otp", {
        email: forgotState.email,
      });
      if (ok) {
        showPopup("success", "Reset OTP Resent", data.message);
        setStatus(forgotOtpStatus, data.message, "is-success");
        startCooldown(forgotResendOtpBtn, forgotState, 30);
      } else {
        showPopup("error", "Resend Failed", data.message || "Could not resend OTP.");
        forgotResendOtpBtn.disabled = false;
      }
    } catch {
      showPopup("error", "Connection Error", "Could not reach server.");
      forgotResendOtpBtn.disabled = false;
    }
  });

  forgotChangeEmailBtn.addEventListener("click", () => {
    showForgotStep("email");
    focusInputSafely(forgotEmail);
  });

  // ---------------- FORGOT PASSWORD STEP 2: VERIFY OTP ----------------
  forgotOtpForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (forgotVerifyOtpBtn.disabled) return;

    const otp = forgotOtpInput.value.trim();
    const otpInvalid = !/^\d{6}$/.test(otp);
    setFieldError(forgotOtpInput, otpInvalid);

    if (otpInvalid) {
      const msg = "Please enter the 6-digit numeric OTP.";
      setStatus(forgotOtpStatus, msg, "is-error");
      showPopup("error", "Invalid OTP Format", msg);
      forgotOtpInput.focus({ preventScroll: true });
      return;
    }

    setStatus(forgotOtpStatus, "");
    setButtonLoading(forgotVerifyOtpBtn, true, "VERIFY OTP");

    try {
      const { ok, data } = await postJson("/api/forgot-password/verify-otp", {
        email: forgotState.email,
        otp,
      });
      setButtonLoading(forgotVerifyOtpBtn, false, "VERIFY OTP");

      if (!ok) {
        const msg = data.message || "Wrong OTP.";
        setFieldError(forgotOtpInput, true);
        setStatus(forgotOtpStatus, msg, "is-error");
        showPopup("error", "Wrong OTP", msg);
        forgotOtpInput.focus({ preventScroll: true });
        return;
      }

      forgotState.verificationToken = data.verificationToken;
      forgotVerifiedEmail.textContent = forgotState.email;
      forgotNewPassword.value = "";
      forgotConfirmPassword.value = "";
      forgotPasswordMeter.dataset.strength = "0";
      forgotPasswordMeterLabel.textContent = "6+ characters";

      showPopup("success", "OTP Matched", data.message);
      showForgotStep("password");
      focusInputSafely(forgotNewPassword);
    } catch {
      setButtonLoading(forgotVerifyOtpBtn, false, "VERIFY OTP");
      const msg = "Could not verify OTP.";
      setStatus(forgotOtpStatus, msg, "is-error");
      showPopup("error", "Connection Error", msg);
    }
  });

  // ---------------- FORGOT PASSWORD STEP 3: RESET PASSWORD ----------------
  forgotPasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (forgotCompleteBtn.disabled) return;

    const password = forgotNewPassword.value;
    const confirmPassword = forgotConfirmPassword.value;
    const shortPw = password.length < 6;
    const mismatch = password !== confirmPassword;

    setFieldError(forgotNewPassword, shortPw);
    setFieldError(forgotConfirmPassword, mismatch || !confirmPassword);

    if (shortPw) {
      const msg = "Password must be at least 6 characters long.";
      setStatus(forgotPasswordStatus, msg, "is-error");
      showPopup("error", "Weak Password", msg);
      forgotNewPassword.focus({ preventScroll: true });
      return;
    }

    if (mismatch) {
      const msg = "New password and confirm password do not match.";
      setStatus(forgotPasswordStatus, msg, "is-error");
      showPopup("error", "Password Mismatch", msg);
      forgotConfirmPassword.focus({ preventScroll: true });
      return;
    }

    setStatus(forgotPasswordStatus, "");
    setButtonLoading(forgotCompleteBtn, true, "RESET PASSWORD");

    try {
      const { ok, data } = await postJson("/api/forgot-password/reset", {
        email: forgotState.email,
        password,
        confirmPassword,
        verificationToken: forgotState.verificationToken,
      });
      setButtonLoading(forgotCompleteBtn, false, "RESET PASSWORD");

      if (!ok) {
        const msg = data.message || "Could not reset password.";
        setStatus(forgotPasswordStatus, msg, "is-error");
        showPopup("error", "Password Reset Failed", msg);
        return;
      }

      const resetEmail = data.email || forgotState.email;
      showPopup("success", "Password Updated", data.message);

      forgotState.verificationToken = "";
      showForgotStep("email");
      setMode("signin", {
        moveFocus: true,
        prefillEmail: resetEmail,
      });
      setStatus(
        signInStatus,
        "Password updated. Login with your new password.",
        "is-success"
      );
    } catch {
      setButtonLoading(forgotCompleteBtn, false, "RESET PASSWORD");
      const msg = "Could not reset password due to a network error.";
      setStatus(forgotPasswordStatus, msg, "is-error");
      showPopup("error", "Connection Error", msg);
    }
  });

  // ---------------- INITIAL ROUTE & SESSION CHECK ----------------
  function applyRouteFromLocation(pushHistory = false) {
    const path = window.location.pathname;
    if (path === "/signup") {
      setMode("signup", { pushHistory });
    } else if (path === "/forgot-password") {
      showForgotStep("email");
      setMode("forgot", { pushHistory });
    } else {
      setMode("signin", { pushHistory });
    }
  }

  async function init() {
    const path = window.location.pathname;
    try {
      const res = await fetch("/api/me");
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user && path === "/") {
          renderAuthenticatedUser(data.user, { pushHistory: false });
          return;
        }
      }
    } catch {
      // Fall back to route view
    }
    applyRouteFromLocation(false);
  }

  init();
})();
