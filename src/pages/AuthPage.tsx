import React, { useEffect, useRef, useState } from "react";
import { clearSession, saveSession } from "../lib/api";
import type { AccountRole, Session } from "../types";

interface AuthPageProps {
  onAuthenticated: (session: Session) => void;
}

interface MessageState {
  text: string;
  type: "" | "error" | "success";
}

function EyeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export default function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<"login" | "signup">("login");

  /* Login state */
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginMessage, setLoginMessage] = useState<MessageState>({ text: "", type: "" });
  const [loginBusy, setLoginBusy] = useState(false);

  /* Signup state */
  const [signupName, setSignupName] = useState("");
  const [signupIdentifier, setSignupIdentifier] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirmPassword, setSignupConfirmPassword] = useState("");
  const [signupRole, setSignupRole] = useState<"" | AccountRole>("");
  const [teacherCode, setTeacherCode] = useState("");
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showSignupConfirmPassword, setShowSignupConfirmPassword] = useState(false);
  const [showTeacherCode, setShowTeacherCode] = useState(false);
  const [signupMessage, setSignupMessage] = useState<MessageState>({ text: "", type: "" });
  const [signupBusy, setSignupBusy] = useState(false);

  const loginIdentifierRef = useRef<HTMLInputElement>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.body.className = "auth-body";
    document.title = "ExamSeat — Sign In";
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  function handleRoleSelect(roleValue: "" | AccountRole) {
    setSignupRole(roleValue);
    if (roleValue !== "teacher") {
      setTeacherCode("");
    }
  }

  async function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const identifier = loginIdentifier.trim();
    const password = loginPassword;

    setLoginMessage({ text: "", type: "" });

    if (!identifier || !password) {
      setLoginMessage({ text: "Please enter your credentials.", type: "error" });
      return;
    }

    setLoginBusy(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setLoginMessage({ text: data.message || "Login failed.", type: "error" });
        return;
      }

      const role = data.account?.role;
      if (role !== "student" && role !== "teacher") {
        clearSession();
        setLoginMessage({ text: "Invalid account role.", type: "error" });
        return;
      }

      const session: Session = {
        accountId: data.account._id,
        name: data.account.name,
        identifier: data.account.identifier,
        role,
        loginAt: new Date().toISOString(),
      };

      saveSession(data.token, session);
      setLoginMessage({ text: "Login successful.", type: "success" });
      onAuthenticated(session);
    } catch {
      setLoginMessage({
        text: "Network error. Please check your connection.",
        type: "error",
      });
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleSignupSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = signupName.trim();
    const identifier = signupIdentifier.trim();
    const password = signupPassword;
    const confirmPassword = signupConfirmPassword;
    const role = signupRole;
    const trimmedTeacherCode = teacherCode.trim();

    setSignupMessage({ text: "", type: "" });

    if (!name) {
      setSignupMessage({ text: "Please enter your full name.", type: "error" });
      return;
    }

    if (!identifier) {
      setSignupMessage({ text: "Please enter your Student ID or email.", type: "error" });
      return;
    }

    if (!password) {
      setSignupMessage({ text: "Please create a password.", type: "error" });
      return;
    }

    if (password.length < 6) {
      setSignupMessage({ text: "Password must be at least 6 characters.", type: "error" });
      return;
    }

    if (password !== confirmPassword) {
      setSignupMessage({ text: "Passwords do not match.", type: "error" });
      return;
    }

    if (role !== "student" && role !== "teacher") {
      setSignupMessage({ text: "Please select an account type.", type: "error" });
      return;
    }

    setSignupBusy(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          identifier,
          password,
          role,
          teacherCode: trimmedTeacherCode,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setSignupMessage({ text: data.message || "Signup failed.", type: "error" });
        return;
      }

      setSignupMessage({
        text: "Account created successfully. You can now sign in.",
        type: "success",
      });

      setSignupName("");
      setSignupIdentifier("");
      setSignupPassword("");
      setSignupConfirmPassword("");
      setSignupRole("");
      setTeacherCode("");

      redirectTimerRef.current = window.setTimeout(() => {
        setMode("login");
        setLoginIdentifier(identifier);
        setSignupMessage({ text: "", type: "" });
        window.setTimeout(() => {
          loginIdentifierRef.current?.focus();
        }, 0);
      }, 900);
    } catch {
      setSignupMessage({
        text: "Network error. Please check your connection.",
        type: "error",
      });
    } finally {
      setSignupBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <a
          className="brand brand--dark"
          href="/"
          aria-label="ExamSeat home"
          onClick={(e) => {
            e.preventDefault();
            setMode("login");
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            <i />
            <b>✓</b>
          </span>
          <span>
            <strong>Exam</strong>Seat
          </span>
        </a>
        <button
          className="auth-topbar-link"
          id="topbarModeToggle"
          type="button"
          onClick={() => setMode(mode === "signup" ? "login" : "signup")}
        >
          {mode === "signup" ? "Sign in" : "Create an account"}
        </button>
      </header>

      <main className="auth-main" aria-labelledby="signInHeading">
        {/* Sign In Card */}
        <section
          className="auth-card"
          id="loginCard"
          aria-labelledby="signInHeading"
          hidden={mode !== "login"}
        >
          <div className="auth-card-heading">
            <h1 id="signInHeading">Sign in to ExamSeat</h1>
            <p>Enter your Student ID or email to open your workspace.</p>
          </div>

          <form id="loginForm" noValidate onSubmit={handleLoginSubmit}>
            <div className="auth-field">
              <label htmlFor="loginIdentifier">
                Student ID or Email <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                ref={loginIdentifierRef}
                id="loginIdentifier"
                name="identifier"
                type="text"
                placeholder="e.g. CS2026-042 or you@university.edu"
                autoComplete="username"
                required
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="loginPassword">
                Password <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <div className="password-input-wrap">
                <input
                  id="loginPassword"
                  name="password"
                  type={showLoginPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={`password-toggle${showLoginPassword ? " is-visible" : ""}`}
                  aria-label={showLoginPassword ? "Hide password" : "Show password"}
                  aria-pressed={showLoginPassword}
                  disabled={loginBusy}
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                >
                  <EyeIcon />
                </button>
              </div>
            </div>

            <p
              className={`form-message${loginMessage.type ? ` form-message--${loginMessage.type}` : ""}`}
              id="loginMessage"
              aria-live="polite"
            >
              {loginMessage.text}
            </p>

            <button
              className="button button-primary button-wide auth-submit"
              type="submit"
              disabled={loginBusy}
            >
              Sign In
            </button>
          </form>

          <div className="auth-footer">
            <p>Don&apos;t have an account?</p>
            <button
              className="text-button"
              id="showSignup"
              type="button"
              onClick={() => setMode("signup")}
            >
              Create an account
            </button>
          </div>
        </section>

        {/* Sign Up Card */}
        <section
          className="auth-card auth-card--signup"
          id="signupCard"
          aria-labelledby="signUpHeading"
          hidden={mode !== "signup"}
        >
          <div className="auth-card-heading">
            <h1 id="signUpHeading">Create your account</h1>
            <p>Register as a student or teacher to get started.</p>
          </div>

          <form id="signupForm" noValidate onSubmit={handleSignupSubmit}>
            <div className="auth-field">
              <span className="auth-field-label" id="rolePickerLabel">
                Account Type <span className="required-mark" aria-hidden="true">*</span>
              </span>
              <div className="role-segment" role="radiogroup" aria-labelledby="rolePickerLabel">
                <button
                  type="button"
                  className={`role-segment-btn${signupRole === "student" ? " is-selected" : ""}`}
                  role="radio"
                  aria-checked={signupRole === "student"}
                  disabled={signupBusy}
                  onClick={() => handleRoleSelect("student")}
                >
                  Student
                </button>
                <button
                  type="button"
                  className={`role-segment-btn${signupRole === "teacher" ? " is-selected" : ""}`}
                  role="radio"
                  aria-checked={signupRole === "teacher"}
                  disabled={signupBusy}
                  onClick={() => handleRoleSelect("teacher")}
                >
                  Teacher
                </button>
              </div>
              <select
                id="signupRole"
                name="role"
                className="sr-only-select"
                tabIndex={-1}
                aria-hidden="true"
                required
                value={signupRole}
                onChange={(e) => handleRoleSelect(e.target.value as "" | AccountRole)}
              >
                <option value="">Select account type</option>
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </div>

            <div className="auth-field">
              <label htmlFor="signupName">
                Full Name <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="signupName"
                name="name"
                type="text"
                placeholder="Enter your full name"
                autoComplete="name"
                required
                value={signupName}
                onChange={(e) => setSignupName(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="signupIdentifier">
                Student ID or Email <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id="signupIdentifier"
                name="identifier"
                type="text"
                placeholder="e.g. CS2026-042 or you@university.edu"
                autoComplete="username"
                required
                value={signupIdentifier}
                onChange={(e) => setSignupIdentifier(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="signupPassword">
                Password <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <div className="password-input-wrap">
                <input
                  id="signupPassword"
                  name="password"
                  type={showSignupPassword ? "text" : "password"}
                  placeholder="Create a password (at least 6 characters)"
                  autoComplete="new-password"
                  required
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={`password-toggle${showSignupPassword ? " is-visible" : ""}`}
                  aria-label={showSignupPassword ? "Hide password" : "Show password"}
                  aria-pressed={showSignupPassword}
                  disabled={signupBusy}
                  onClick={() => setShowSignupPassword((prev) => !prev)}
                >
                  <EyeIcon />
                </button>
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="signupConfirmPassword">
                Confirm Password <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <div className="password-input-wrap">
                <input
                  id="signupConfirmPassword"
                  name="confirmPassword"
                  type={showSignupConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  value={signupConfirmPassword}
                  onChange={(e) => setSignupConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  className={`password-toggle${showSignupConfirmPassword ? " is-visible" : ""}`}
                  aria-label={showSignupConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                  aria-pressed={showSignupConfirmPassword}
                  disabled={signupBusy}
                  onClick={() => setShowSignupConfirmPassword((prev) => !prev)}
                >
                  <EyeIcon />
                </button>
              </div>
            </div>

            <div className="auth-field" id="teacherCodeGroup" hidden={signupRole !== "teacher"}>
              <label htmlFor="teacherCode">
                Teacher Registration Code <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <div className="password-input-wrap">
                <input
                  id="teacherCode"
                  name="teacherCode"
                  type={showTeacherCode ? "text" : "password"}
                  placeholder="Enter teacher registration code"
                  autoComplete="off"
                  required={signupRole === "teacher"}
                  value={teacherCode}
                  onChange={(e) => setTeacherCode(e.target.value)}
                />
                <button
                  type="button"
                  className={`password-toggle${showTeacherCode ? " is-visible" : ""}`}
                  aria-label={showTeacherCode ? "Hide registration code" : "Show registration code"}
                  aria-pressed={showTeacherCode}
                  disabled={signupBusy}
                  onClick={() => setShowTeacherCode((prev) => !prev)}
                >
                  <EyeIcon />
                </button>
              </div>
            </div>

            <p
              className={`form-message${signupMessage.type ? ` form-message--${signupMessage.type}` : ""}`}
              id="signupMessage"
              aria-live="polite"
            >
              {signupMessage.text}
            </p>

            <button
              className="button button-primary button-wide auth-submit"
              type="submit"
              disabled={signupBusy}
            >
              Create Account
            </button>
          </form>

          <div className="auth-footer">
            <p>Already have an account?</p>
            <button
              className="text-button"
              id="backToLogin"
              type="button"
              onClick={() => setMode("login")}
            >
              Sign in
            </button>
          </div>
        </section>
      </main>

      <footer className="auth-page-footer">
        <span>Examination seating management</span>
        <span aria-hidden="true">·</span>
        <span>Student seat lookup &amp; faculty planning</span>
      </footer>
    </div>
  );
}
