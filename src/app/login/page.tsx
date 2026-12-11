"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { LanguageSwitch, useLanguage } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

function LoginForm() {
  const router = useRouter();
  const { t } = useLanguage();
  // Guarded: useSearchParams can be null during static prerender.
  const searchParams = useSearchParams();
  const registered = searchParams?.get("registered") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error } = await authClient.signIn.email({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (error) {
      setError(t.signInError);
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div className="brand-mark">
            <NotebookPen size={22} />
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <ThemeToggle />
            <LanguageSwitch />
          </div>
        </div>
        <h1>{t.signInTitle}</h1>
        <p>Notebook — notes.kaunghtetzanthar.com</p>
        {registered && <div className="auth-ok">{t.registeredOk}</div>}
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={onSubmit}>
          <div className="auth-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="password">{t.passwordLabel}</label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn-primary" style={{ width: "100%", justifyContent: "center" }} disabled={busy} type="submit">
            {busy ? t.signInBusy : t.signInBtn}
          </button>
        </form>
        <div className="auth-links">
          <Link href="/forgot-password">{t.forgotLink}</Link>
          <span>
            {t.noAccount}{" "}
            <Link href="/register">{t.createAccountLink}</Link>
          </span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
