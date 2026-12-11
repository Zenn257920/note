"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";
import { LanguageSwitch, useLanguage } from "@/lib/i18n";

function ResetPasswordForm() {
  const router = useRouter();
  const { t } = useLanguage();
  // Guarded: useSearchParams can be null during static prerender.
  const searchParams = useSearchParams();
  const token = searchParams?.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError(t.resetNoToken);
      return;
    }
    if (password.length < 8) {
      setError(t.passwordShortError);
      return;
    }
    setBusy(true);
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setBusy(false);
    if (error) {
      setError(t.resetError);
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
          <LanguageSwitch />
        </div>
        <h1>{t.resetTitle}</h1>
        <p>{t.resetSubtitle}</p>
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={onSubmit}>
          <div className="auth-field">
            <label htmlFor="password">{t.newPasswordLabel}</label>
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
            {busy ? t.resetBusy : t.resetBtn}
          </button>
        </form>
        <div className="auth-links">
          <Link href="/login">{t.backToSignIn}</Link>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
