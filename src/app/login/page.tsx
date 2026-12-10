"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";

function LoginForm() {
  const router = useRouter();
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
      setError("အကောင့်ဝင်လို့မရဘူး — email ဒါမှမဟုတ် စကားဝှက် မှားနေတယ်။");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="brand-mark">
          <NotebookPen size={22} />
        </div>
        <h1>အကောင့်ဝင်ရန်</h1>
        <p>Notebook — notes.kaunghtetzanthar.com</p>
        {registered && (
          <div className="auth-ok">
            အကောင့် ဖွင့်ပြီးပြီ — အခု အကောင့်ဝင်လိုက်ပါ။
          </div>
        )}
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
            <label htmlFor="password">စကားဝှက်</label>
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
            {busy ? "ဝင်နေတယ်…" : "ဝင်မယ်"}
          </button>
        </form>
        <div className="auth-links">
          <Link href="/forgot-password">စကားဝှက်မေ့သွားလား?</Link>
          <span>
            အကောင့် မရှိသေးဘူးလား?{" "}
            <Link href="/register">အကောင့်အသစ်ဖွင့်ရန်</Link>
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
