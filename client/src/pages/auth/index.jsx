import { AuthContext } from "@/context/auth-context";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  Presentation,
} from "lucide-react";
import { useContext, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import "@fontsource-variable/inter";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/source-serif-4/wght-italic.css";
import "./auth.css";

const roles = [
  {
    id: "student",
    label: "Student",
    hint: "Take courses",
    icon: GraduationCap,
  },
  {
    id: "instructor",
    label: "Instructor",
    hint: "Teach courses",
    icon: Presentation,
  },
];

export default function AuthPage() {
  const [params, setParams] = useSearchParams();
  const signup = params.get("mode") === "signup";
  return (
    <main className="entrance">
      <div className="portico">
        <div className="identity">
          <img alt="" src="/campus/book-light.svg" />
          OpenCampus
        </div>
        <div className="motto">
          A place to learn.
          <br />
          <em>A place to teach.</em>
        </div>
      </div>
      <AuthForm
        key={signup ? "register" : "login"}
        signup={signup}
        registered={() => setParams({}, { replace: true })}
      />
    </main>
  );
}

function AuthForm({ signup, registered }) {
  const {
    signInFormData,
    setSignInFormData,
    signUpFormData,
    setSignUpFormData,
    handleRegisterUser,
    handleLoginUser,
    authLoading,
    authError,
    authMessage,
    clearAuthFeedback,
  } = useContext(AuthContext);
  const [data, setData] = signup
    ? [signUpFormData, setSignUpFormData]
    : [signInFormData, setSignInFormData];
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState({});
  const password = useRef(null);
  const heading = useRef(null);
  const success = !signup && authMessage;
  useEffect(() => {
    document.title = (signup ? "Create account" : "Sign in") + " · OpenCampus";
    if (success) password.current.focus();
    else heading.current.focus({ preventScroll: true });
    return () => {
      document.title = "OpenCampus";
    };
  }, [signup, success]);

  function update(e) {
    const { name, value } = e.target;
    setData((old) => ({ ...old, [name]: value }));
    setErrors((old) => ({ ...old, [name]: null }));
    if (authError) clearAuthFeedback();
  }
  async function submit(event) {
    event.preventDefault();
    if (authLoading) return;
    const invalid = {};
    if (signup && !data.userName.trim()) invalid.userName = "Enter a username.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.userEmail.trim()))
      invalid.userEmail = "Enter an email like name@example.com.";
    if (!data.password) invalid.password = "Enter your password.";
    else if (signup && data.password.length < 8)
      invalid.password = "Use at least 8 characters.";
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      event.currentTarget.elements.namedItem(first).focus();
      return;
    }
    if (!signup) return handleLoginUser(event);
    if (await handleRegisterUser(event)) registered();
  }
  function field(name, label, type, placeholder, autoComplete) {
    const secret = name === "password";
    const hint = secret && signup;
    return (
      <div className="entry">
        <label htmlFor={name}>{label}</label>
        <div className="input-wrap">
          <input
            id={name}
            name={name}
            type={type}
            ref={secret ? password : null}
            placeholder={placeholder}
            autoComplete={autoComplete}
            required
            value={data[name]}
            onChange={update}
            aria-invalid={!!errors[name]}
            aria-describedby={errors[name] || hint ? name + "-help" : undefined}
          />
          {secret && (
            <button
              className="reveal"
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          )}
        </div>
        {errors[name] ? (
          <p className="invalid" id={name + "-help"} role="alert">
            {errors[name]}
          </p>
        ) : hint ? (
          <p id="password-help" className="hint">
            Use at least 8 characters.
          </p>
        ) : null}
      </div>
    );
  }
  return (
    <section className="entry-panel">
      <div className="entry-content">
        <h1 tabIndex={-1} ref={heading}>
          {signup ? "Create your account" : "Welcome back"}
        </h1>
        <p>
          {signup
            ? "Choose how you’ll use OpenCampus."
            : "Sign in to continue to OpenCampus."}
        </p>
        {success && (
          <p className="success" role="status">
            {success}
          </p>
        )}
        <form onSubmit={submit} noValidate aria-busy={authLoading}>
          <fieldset disabled={authLoading}>
            {signup && (
              <>
                <fieldset className="role-choice">
                  <legend>Account type</legend>
                  {roles.map(({ id, label, hint, icon: Icon }) => (
                    <label key={id}>
                      <input
                        type="radio"
                        name="role"
                        value={id}
                        checked={data.role === id}
                        onChange={update}
                      />
                      <Icon aria-hidden="true" />
                      <span>
                        {label}
                        <small>{hint}</small>
                      </span>
                    </label>
                  ))}
                </fieldset>
                {field(
                  "userName",
                  "Username",
                  "text",
                  "Choose a username",
                  "nickname",
                )}
              </>
            )}
            {field(
              "userEmail",
              "Email address",
              "email",
              "you@example.com",
              signup ? "email" : "username",
            )}
            {field(
              "password",
              "Password",
              visible ? "text" : "password",
              signup ? "Create a password" : "Enter your password",
              signup ? "new-password" : "current-password",
            )}
            {authError && (
              <p className="invalid" role="alert">
                {authError === "Invalid credentials"
                  ? "Check your email and password and try again."
                  : authError}
              </p>
            )}
            <button className="enter" type="submit">
              {authLoading
                ? signup
                  ? "Creating account…"
                  : "Signing in…"
                : signup
                  ? "Create account"
                  : "Sign in"}
              <ArrowRight aria-hidden="true" />
            </button>
          </fieldset>
        </form>
        <p className="switch">
          {signup ? "Already have an account?" : "New to OpenCampus?"}{" "}
          <Link
            onClick={(e) => {
              if (authLoading) e.preventDefault();
              else clearAuthFeedback();
            }}
            to={signup ? "/auth" : "/auth?mode=signup"}
          >
            {signup ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </div>
    </section>
  );
}
