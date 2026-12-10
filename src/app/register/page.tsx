"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotebookPen } from "lucide-react";

import { authClient } from "@/lib/auth-client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("စကားဝှက်က အနည်းဆုံး ၈ လုံး ရှိရမယ်။");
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
      setError(
        "အကောင့် ဖွင့်လို့မရဘူး — ဒီ email နဲ့ အကောင့် ရှိနေပြီလား စစ်ကြည့်ပါ။",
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
        <h1>အကောင့်အသစ်ဖွင့်ရန်</h1>
        <p>Notebook — ကိုယ့်မှတ်စုတွေကို ကိုယ်ပဲ မြင်ရမယ်။</p>
        {error && <div className="auth-error">{error}</div>}
        <form onSubmit={onSubmit}>
          <div className="auth-field">
            <label htmlFor="name">နာမည်</label>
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
            <label htmlFor="password">စကားဝှက် (အနည်းဆုံး ၈ လုံး)</label>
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
            {busy ? "ဖွင့်နေတယ်…" : "အကောင့်ဖွင့်မယ်"}
          </button>
        </form>
        <div className="auth-links">
          <span>
            အကောင့် ရှိနေပြီလား? <Link href="/login">အကောင့်ဝင်ရန်</Link>
          </span>
        </div>
      </div>
    </div>
  );
}
