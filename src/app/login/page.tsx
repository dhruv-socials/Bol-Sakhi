"use client";

import { useState, type FormEvent } from "react";
import { LogIn } from "lucide-react";
import { LogoMark } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { api, ApiError } from "@/lib/client/api";
import { authClient } from "@/lib/auth-client";
import type { Actor } from "@/server/auth/guard";

export default function LoginPage() {
  const [busy, setBusy] = useState(false);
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
    <main className="grid min-h-dvh content-center justify-items-center bg-page px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-lg border border-line bg-surface shadow-[var(--shadow-raised)]">
        <header className="flex items-center gap-4 border-b border-neel/15 bg-neel-wash p-6 sm:p-8">
          <LogoMark size={48} />
          <div>
            <p className="text-sm font-semibold text-neel">Bol Sakhi</p>
            <h1 className="text-2xl font-bold leading-tight">Sign in</h1>
          </div>
        </header>
        <form onSubmit={signIn} className="grid gap-5 p-6 sm:p-8">
          {error && <Notice tone="danger" title={error} />}
          <label className="grid gap-1.5 font-semibold">
            Email
            <input name="email" type="email" autoComplete="username" required className="min-h-12 rounded-sm border border-line-strong px-3 font-normal" />
          </label>
          <label className="grid gap-1.5 font-semibold">
            Password
            <input name="password" type="password" autoComplete="current-password" required className="min-h-12 rounded-sm border border-line-strong px-3 font-normal" />
          </label>
          <Button type="submit" disabled={busy} icon={<LogIn aria-hidden className="size-5" />} block>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
    </main>
  );
}
