"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { LanguageSwitch, useLanguage } from "@/lib/i18n";

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    // Better Auth endpoint: /request-password-reset. The reset link
    // points at /reset-password (must be a trusted origin — see
    // trustedOrigins in src/lib/auth.ts).
    const { error } = await authClient.requestPasswordReset({
      email: email.trim(),
      redirectTo: "/reset-password",
    });
    setBusy(false);
    if (error) {
      setError(t.forgotError);
      return;
    }
    setSent(true);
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
          <LanguageSwitch />
        </div>
        <h1>{t.forgotTitle}</h1>
        <p>{t.forgotSubtitle}</p>
        {sent ? (
          <div className="auth-ok">
            {t.forgotSent.replace("{email}", email)}
          </div>
        ) : (
          <>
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
              <button className="btn-primary" style={{ width: "100%", justifyContent: "center" }} disabled={busy} type="submit">
                {busy ? t.forgotBusy : t.forgotBtn}
              </button>
            </form>
          </>
        )}
        <div className="auth-links">
          <Link href="/login">{t.backToSignIn}</Link>
        </div>
      </div>
    </div>
  );
}
