"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, FileText, House, Settings, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { buttonVariants } from "@/components/ui/button";
import { ErrorState, Notice, Skeleton } from "@/components/ui/feedback";
import { SyncStatusBar } from "@/components/worker/SyncStatusBar";
import { useWorker } from "@/lib/client/worker-data";
import { retryAll } from "@/lib/offline/sync";
import { t, type MessageKey } from "@/lib/i18n";
import { copy } from "./_copy";

const nav = [
  { href: "/w", label: "nav.home", Icon: House },
  { href: "/w/tasks", label: "nav.tasks", Icon: ClipboardList },
  { href: "/w/beneficiaries", label: "nav.beneficiaries", Icon: UsersRound },
  { href: "/w/records", label: "nav.records", Icon: FileText },
  { href: "/w/settings", label: "settings", Icon: Settings },
] satisfies { href: string; label: MessageKey | "settings"; Icon: typeof House }[];

export function WorkerLoading() {
  const lang = useWorker().data?.me.lang ?? "en";
  return <div className="rounded-md border border-line bg-surface p-6" role="status">
    <span className="sr-only">{t(lang, "common.loading")}</span>
    <Skeleton lines={5} />
  </div>;
}

export function PageHeading({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-bold leading-tight">{title}</h1>
    {action}
  </div>;
}

export function WorkerShell({ children }: { children: ReactNode }) {
  const { data, status, sync, refresh } = useWorker();
  const pathname = usePathname();
  const lang = data?.me.lang ?? "en";
  const talk = pathname === "/w/talk";

  if (status === "signed-out") {
    return <main className="mx-auto mt-12 grid w-full max-w-md justify-items-center gap-4 px-4 text-center" lang={lang}>
      <LogoMark size={44} />
      <h1 className="text-xl font-bold">{t(lang, "auth.sessionExpired")}</h1>
      <Link className={buttonVariants()} href="/login">{t(lang, "auth.signIn")}</Link>
    </main>;
  }

  if (!data) {
    return <main className="mx-auto mt-8 w-full max-w-lg px-4">
      {status === "error"
        ? <ErrorState title={t(lang, "errors.loadFailed")} body={t(lang, "errors.network")} onRetry={() => void refresh()} />
        : <WorkerLoading />}
    </main>;
  }

  if (talk) return <div lang={lang}>{children}</div>;

  return (
    <div lang={lang} className="min-h-dvh bg-page pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:pb-10">
      <a href="#worker-main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-2 focus:z-50 focus:rounded-sm focus:bg-white focus:px-4 focus:py-2">{copy(lang, "skip")}</a>
      <header className="border-b border-neel/15 bg-surface print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-5 px-4 sm:px-6">
          <Link href="/w" className="inline-flex min-h-15 items-center gap-2.5 font-bold text-neel">
            <LogoMark size={32} />{t(lang, "common.appName")}
          </Link>
          <nav aria-label={copy(lang, "navigation")} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-[var(--shadow-dock)] sm:static sm:border-0 sm:pb-0 sm:shadow-none">
            <ul className="grid grid-cols-5 sm:flex sm:gap-1">
              {nav.map(({ href, label, Icon }) => {
                const active = href === "/w" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
                return <li key={href} className="min-w-0">
                  <Link href={href} aria-current={active ? "page" : undefined} className={"flex min-h-15 flex-col items-center justify-center gap-0.5 break-words px-1 py-2 text-center text-2xs leading-tight sm:min-h-11 sm:flex-row sm:gap-1.5 sm:rounded-sm sm:px-3 sm:text-sm " + (active ? "bg-neel-wash font-bold text-neel" : "font-medium text-ink-soft hover:bg-surface-sunk")}>
                    <Icon aria-hidden className="size-5 shrink-0 sm:size-4" />{label === "settings" ? copy(lang, "settings") : t(lang, label)}
                  </Link>
                </li>;
              })}
            </ul>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mt-3 overflow-hidden rounded-sm border border-line print:hidden">
          <SyncStatusBar lang={lang} sync={sync} onSyncNow={() => void retryAll().catch(() => undefined)} />
        </div>
        {status === "offline-cache" && <Notice className="mt-3" tone="offline" title={copy(lang, "cached")}>{sync.online ? t(lang, "errors.loadFailed") : t(lang, "sync.offlineBody")}</Notice>}
        {sync.needsAttention > 0 && pathname !== "/w/records" && <Link className="mt-2 inline-flex min-h-11 items-center font-semibold text-neel underline underline-offset-4" href="/w/records#sync">{copy(lang, "syncQueue")} ({sync.needsAttention})</Link>}
        <main id="worker-main" tabIndex={-1} className="grid gap-5 py-5 sm:py-7">{children}</main>
      </div>
    </div>
  );
}
