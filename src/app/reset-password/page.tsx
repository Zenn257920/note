"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";

function ResetPasswordForm() {
  const router = useRouter();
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
      setError("Reset link မပြည့်စုံဘူး — email ထဲက link ကို အစကနေ နှိပ်ပါ။");
      return;
    }
    if (password.length < 8) {
      setError("စကားဝှက်က အနည်းဆုံး ၈ လုံး ရှိရမယ်။");
      return;
    }
    setBusy(true);
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setBusy(false);
    if (error) {
      setError(
        "သတ်မှတ်လို့မရဘူး — link သက်တမ်း ကုန်သွားပြီလား။ Forgot password ကနေ အသစ်တစ်ခု ထပ်တောင်းပါ။",
      );
      return;
    }
    router.push("/login?registered=1");
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="brand-mark">
          <NotebookPen size={22} />
        </div>
        <h1>စကားဝှက်အသစ်သတ်မှတ်ရန်</h1>
        <p>အသစ်စကားဝှက် ရိုက်ထည့်ပါ (အနည်းဆုံး ၈ လုံး)။</p>
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={onSubmit}>
          <div className="auth-field">
            <label htmlFor="password">စကားဝှက်အသစ်</label>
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
            {busy ? "သတ်မှတ်နေတယ်…" : "စကားဝှက် ပြောင်းမယ်"}
          </button>
        </form>
        <div className="auth-links">
          <Link href="/login">အကောင့်ဝင်ရန် ပြန်သွားမယ်</Link>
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
