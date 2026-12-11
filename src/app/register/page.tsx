"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { LanguageSwitch, useLanguage } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError(t.passwordShortError);
      return;
    }
    setBusy(true);
    const { error } = await authClient.signUp.email({
      name: name.trim() || email.trim(),
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (error) {
      setError(t.registerError);
      return;
    }
    router.push("/login?registered=1");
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
        <h1>{t.registerTitle}</h1>
        <p>{t.registerSubtitle}</p>
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={onSubmit}>
          <div className="auth-field">
            <label htmlFor="name">{t.nameLabel}</label>
            <input
              id="name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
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
            <label htmlFor="password">{t.passwordMinLabel}</label>
            <input
              id="password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn-primary" style={{ width: "100%", justifyContent: "center" }} disabled={busy} type="submit">
            {busy ? t.registerBusy : t.registerBtn}
          </button>
        </form>
        <div className="auth-links">
          <span>
            {t.hasAccount} <Link href="/login">{t.signInLink}</Link>
          </span>
        </div>
      </div>
    </div>
  );
}
