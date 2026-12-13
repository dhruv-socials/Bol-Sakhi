"use client";

import { useState, type FormEvent } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { LANGS, LANG_LABELS, t } from "@/lib/i18n";
import type { Lang } from "@/lib/domain/types";
import { api } from "@/lib/client/api";
import { authClient } from "@/lib/auth-client";
import { useWorker } from "@/lib/client/worker-data";
import { clearLocalData } from "@/lib/offline/db";
import { copy } from "../_copy";
import type { WorkerData } from "../_data";
import { PageHeading } from "../_ui";

const toggles = ["quietMode", "noisyMode", "handsFree", "memoryOptIn"] as const;
type Toggle = typeof toggles[number];
type Preferences = { uiLang: Lang; responseLang: Lang } & Record<Toggle, boolean>;

function values(data: WorkerData): Preferences {
  return {
    uiLang: data.me.lang,
    responseLang: data.prefs?.responseLang ?? data.me.lang,
    quietMode: data.prefs?.quietMode ?? false,
    noisyMode: data.prefs?.noisyMode ?? false,
    handsFree: data.prefs?.handsFree ?? false,
    memoryOptIn: data.prefs?.memoryOptIn ?? false,
  };
}

export default function SettingsPage() {
  const { data, sync, refresh } = useWorker();
  const [draft, setDraft] = useState<Partial<Preferences>>({});
  const [busy, setBusy] = useState<"save" | "logout">();
  const [message, setMessage] = useState<"saved" | "error">();
  if (!data) return null;
  const lang = data.me.lang;
  const current = { ...values(data), ...draft };
  const labels: Record<Toggle, { label: string; help?: string }> = {
    quietMode: { label: t(lang, "voice.quietMode"), help: t(lang, "voice.quietModeBody") },
    noisyMode: { label: t(lang, "voice.noisyPlaceMode"), help: t(lang, "voice.noisyPlaceBody") },
    handsFree: { label: t(lang, "voice.handsFree") },
    memoryOptIn: { label: copy(lang, "memory"), help: copy(lang, "memoryHelp") },
  };

  function change<K extends keyof Preferences>(key: K, value: Preferences[K]) {
    setMessage(undefined);
    setDraft((previous) => ({ ...previous, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !sync.online) return;
    setBusy("save");
    setMessage(undefined);
    try {
      await api("/api/me/preferences", { method: "PUT", json: draft });
      await refresh();
      setDraft({});
      setMessage("saved");
    } catch {
      setMessage("error");
    } finally {
      setBusy(undefined);
    }
  }

  async function signOut() {
    if (busy) return;
    setBusy("logout");
    setMessage(undefined);
    try {
      const { error } = await authClient.signOut();
      if (error) throw error;
      localStorage.removeItem("bolsakhi:lastUser");
      await clearLocalData().catch(() => undefined);
      navigator.serviceWorker?.controller?.postMessage("clear");
      window.location.replace("/login");
    } catch {
      setMessage("error");
      setBusy(undefined);
    }
  }

  return <>
    <PageHeading title={copy(lang, "settings")} />
    <form className="grid gap-4 rounded-md border border-line bg-surface p-4 sm:p-6" onSubmit={save}>
      <fieldset className="grid gap-4 sm:grid-cols-2" disabled={!!busy}>
        {(["uiLang", "responseLang"] as const).map((key) => <label key={key} className="grid gap-1 font-semibold">
          {copy(lang, key === "uiLang" ? "uiLang" : "voiceLang")}
          <select className="min-h-12 rounded-sm border border-line-strong bg-surface px-3 font-normal" value={current[key]} onChange={(event) => change(key, event.target.value as Lang)}>
            {LANGS.map((item) => <option key={item} value={item} lang={item}>{LANG_LABELS[item]}</option>)}
          </select>
        </label>)}
      </fieldset>
      <fieldset className="divide-y divide-line border-y border-line" disabled={!!busy}>
        {toggles.map((key) => <label key={key} className="flex min-h-15 cursor-pointer items-center gap-4 py-3">
          <span className="grid flex-1">
            <span className="font-semibold">{labels[key].label}</span>
            {labels[key].help && <span className="text-sm text-muted">{labels[key].help}</span>}
          </span>
          <input type="checkbox" className="size-6 shrink-0 accent-neel" checked={current[key]} onChange={(event) => change(key, event.target.checked)} />
        </label>)}
      </fieldset>
      {!sync.online && <Notice tone="offline" title={t(lang, "errors.network")} />}
      {message === "saved" && <Notice tone="success" title={t(lang, "common.saved")} />}
      {message === "error" && <Notice tone="danger" title={t(lang, "errors.generic")} />}
      <Button className="justify-self-start" type="submit" loading={busy === "save"} disabled={!sync.online || !!busy || !Object.keys(draft).length}>{t(lang, "common.save")}</Button>
    </form>
    <section className="grid justify-items-start gap-2 rounded-md border border-line bg-surface p-4">
      {(sync.pending + sync.failed + sync.needsAttention > 0) && <p className="text-sm text-ink-soft">{copy(lang, "signOutHelp")}</p>}
      <Button type="button" variant="secondary" loading={busy === "logout"} disabled={!!busy || !sync.online} onClick={() => void signOut()} icon={<LogOut aria-hidden size={18} />}>{t(lang, "auth.signOut")}</Button>
    </section>
  </>;
}
