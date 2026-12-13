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
    <form className="grid gap-5" onSubmit={save}>
      {(["uiLang", "responseLang"] as const).map((key) => <fieldset key={key} className="grid gap-2" disabled={!!busy}>
        <legend className="mb-2 text-[17px] font-semibold">{copy(lang, key === "uiLang" ? "uiLang" : "voiceLang")}</legend>
        {/* Segmented language control: each script shown in its own script. */}
        <div className="grid grid-cols-4 gap-1 rounded-[12px] bg-[#e5e5dd] p-1">
          {LANGS.map((item) => <label key={item} className="relative min-w-0">
            <input type="radio" name={key} value={item} checked={current[key] === item} onChange={() => change(key, item)} className="peer sr-only" />
            <span lang={item} className="flex min-h-11 cursor-pointer items-center justify-center rounded-[9px] px-1 text-center text-sm text-ink-soft peer-checked:bg-surface peer-checked:font-semibold peer-checked:text-neel peer-checked:shadow-[0_1px_2px_rgb(0_0_0/0.08)] peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-focus">
              {LANG_LABELS[item]}
            </span>
          </label>)}
        </div>
      </fieldset>)}
      <fieldset className="divide-y divide-line border-y border-line" disabled={!!busy}>
        {toggles.map((key) => <label key={key} className="flex min-h-15 cursor-pointer items-center gap-4 py-3">
          <span className="grid flex-1">
            <span className="font-semibold">{labels[key].label}</span>
            {labels[key].help && <span className="text-sm text-muted">{labels[key].help}</span>}
          </span>
          <input type="checkbox" role="switch" checked={current[key]} onChange={(event) => change(key, event.target.checked)}
            className="relative h-[31px] w-[51px] shrink-0 cursor-pointer appearance-none rounded-full bg-[#d5d9cf] transition-colors checked:bg-neel before:absolute before:left-[2px] before:top-[2px] before:size-[27px] before:rounded-full before:bg-white before:shadow-[0_1px_3px_rgb(0_0_0/0.2)] before:transition-transform before:content-[''] checked:before:translate-x-5" />
        </label>)}
      </fieldset>
      {!sync.online && <Notice tone="offline" title={t(lang, "errors.network")} />}
      {message === "saved" && <Notice tone="success" title={t(lang, "common.saved")} />}
      {message === "error" && <Notice tone="danger" title={t(lang, "errors.generic")} />}
      <Button className="justify-self-start" type="submit" loading={busy === "save"} disabled={!sync.online || !!busy || !Object.keys(draft).length}>{t(lang, "common.save")}</Button>
    </form>
    <section className="grid justify-items-start gap-2">
      {(sync.pending + sync.failed + sync.needsAttention > 0) && <p className="text-sm text-ink-soft">{copy(lang, "signOutHelp")}</p>}
      <Button type="button" variant="secondary" loading={busy === "logout"} disabled={!!busy || !sync.online} onClick={() => void signOut()} icon={<LogOut aria-hidden size={18} />}>{t(lang, "auth.signOut")}</Button>
    </section>
  </>;
}
