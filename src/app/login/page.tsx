"use client";

import { useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { api, ApiError } from "@/lib/client/api";
import { authClient } from "@/lib/auth-client";
import type { Actor } from "@/server/auth/guard";

/** Public demo accounts (synthetic seed data only). */
const DEMO_PASSWORD = "sakhi-demo-2026";
const DEMO = [
  { label: "हिंदी", lang: "hi", email: "sunita@demo.bolsakhi.in" },
  { label: "தமிழ்", lang: "ta", email: "kavitha@demo.bolsakhi.in" },
  { label: "తెలుగు", lang: "te", email: "lakshmi@demo.bolsakhi.in" },
  { label: "English", lang: "en", email: "asha@demo.bolsakhi.in" },
  { label: "Supervisor", lang: "en", email: "meena@demo.bolsakhi.in" },
];

export default function LoginPage() {
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.email({
        email: String(form.get("email")).trim(),
        password: String(form.get("password")),
      });
      if (result.error) {
        setError(result.error.status === 429
          ? "Too many tries. Wait a minute and try again."
          : result.error.status >= 500
            ? "Sign-in is temporarily unavailable. Try again."
            : result.error.status === 403
              ? "This address cannot sign in. Open the app from its main link and try again."
              : "The email or password is incorrect.");
        return;
      }
      const actor = await api<Actor>("/api/me", { cache: "no-store" });
      if (localStorage.getItem("bolsakhi:lastUser") !== actor.id) {
        localStorage.removeItem("bolsakhi:lastUser");
      }
      window.location.replace(actor.role === "worker" ? "/w" : "/s");
    } catch (cause) {
      setError(cause instanceof ApiError
        ? "Could not open your account. Try signing in again."
        : "Check your connection and try signing in again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#e5e8df]">
      <div className="mx-auto grid min-h-dvh w-full max-w-[430px] content-start gap-5 bg-page px-[19px] pt-10 pb-10 min-[431px]:border-x min-[431px]:border-line">
        {/* eslint-disable-next-line @next/next/no-img-element -- local art, compressed */}
        <img src="/art/entry.webp" alt="" aria-hidden width={800} height={533} className="aspect-[3/2] w-full rounded-[16px] border border-line object-cover" />
        <header>
          <p className="flex items-center gap-2 text-sm font-semibold text-neel"><LogoMark size={22} />Bol Sakhi</p>
          <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em]">Sign in</h1>
        </header>
        <form onSubmit={signIn} className="grid gap-4">
          {error && <Notice tone="danger" title={error} />}
          <label className="grid gap-1.5 text-[15px] font-semibold">
            Email
            <input name="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)}
              className="min-h-12 rounded-[12px] border border-line-strong bg-surface px-3 text-base font-normal outline-none focus:border-neel" />
          </label>
          <label className="grid gap-1.5 text-[15px] font-semibold">
            Password
            <input name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)}
              className="min-h-12 rounded-[12px] border border-line-strong bg-surface px-3 text-base font-normal outline-none focus:border-neel" />
          </label>
          <Button type="submit" disabled={busy} icon={<LogIn aria-hidden className="size-5" />} block>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
        <section aria-labelledby="demo-accounts">
          <h2 id="demo-accounts" className="text-[15px] font-semibold">Demo account</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <button key={d.email} type="button" lang={d.lang} aria-pressed={email === d.email}
                onClick={() => { setEmail(d.email); setPassword(DEMO_PASSWORD); }}
                className="min-h-11 rounded-[10px] border border-line px-3.5 text-sm text-ink aria-pressed:border-[#9db2a2] aria-pressed:bg-[#dce9dc] aria-pressed:font-semibold aria-pressed:text-neel">
                {d.label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[13px] text-muted">Synthetic demo data. Names and records are not real people.</p>
        </section>
      </div>
    </main>
  );
}
