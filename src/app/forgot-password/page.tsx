"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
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
      setError("ပို့လို့မရဘူး — email မှန်လား ပြန်စစ်ပါ။");
      return;
    }
    setSent(true);
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="brand-mark">
          <NotebookPen size={22} />
        </div>
        <h1>စကားဝှက်မေ့သွားလား</h1>
        <p>email ထဲကို စကားဝှက် ပြန်သတ်မှတ်ဖို့ link ပို့ပေးမယ်။</p>
        {sent ? (
          <div className="auth-ok">
            ပို့ပြီးပြီ — <strong>{email}</strong> inbox ကို စစ်ပါ။ Link က ၁
            နာရီပဲ သက်တမ်းရှိတယ်။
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
                {busy ? "ပို့နေတယ်…" : "Reset link ပို့မယ်"}
              </button>
            </form>
          </>
        )}
        <div className="auth-links">
          <Link href="/login">အကောင့်ဝင်ရန် ပြန်သွားမယ်</Link>
        </div>
      </div>
    </div>
  );
}
