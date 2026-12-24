"use client";
import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api/client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!EMAIL_RE.test(email)) next.email = "Enter your university email, like name@university.edu.";
    if (!password) next.password = "Enter your password.";
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      const msg =
        err instanceof ApiError && err.status === 401
          ? "Incorrect email or password. Try again."
          : err instanceof Error
          ? err.message
          : "Couldn't log in.";
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth">
      <form className="panel" onSubmit={onSubmit} noValidate>
        <h1>Log in to UABS</h1>
        <p className="muted">Book and manage meetings with academic staff.</p>

        {errors.form && <p className="alert" role="alert">{errors.form}</p>}

        <label htmlFor="email">University email</label>
        <input id="email" type="email" autoComplete="username" value={email}
               onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
        {errors.email && <span className="field-error">{errors.email}</span>}

        <label htmlFor="password">Password</label>
        <input id="password" type="password" autoComplete="current-password" value={password}
               onChange={(e) => setPassword(e.target.value)} aria-invalid={!!errors.password} />
        {errors.password && <span className="field-error">{errors.password}</span>}

        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? "Logging in…" : "Log in"}
        </button>
      </form>
    </main>
  );
}
