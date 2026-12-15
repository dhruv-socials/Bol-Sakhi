"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, CircleDashed, CircleUserRound, ClipboardList, CloudOff, FileText, House, RefreshCw, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/brand/Logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { ErrorState, ListSkeleton, Notice, Skeleton } from "@/components/ui/feedback";
import { SakhiDock } from "@/components/voice/SakhiDock";
import { useVoiceCommand } from "@/lib/client/use-voice-command";
import { VoiceScreenProvider } from "@/lib/client/voice-screen";
import { useWorker } from "@/lib/client/worker-data";
import { retryAll, type SyncSnapshot } from "@/lib/offline/sync";
import { t, type MessageKey } from "@/lib/i18n";
import type { Lang } from "@/lib/domain/types";
import { copy } from "./_copy";
import type { WorkerData } from "./_data";

const nav = [
  { href: "/w", label: "nav.home", Icon: House },
  { href: "/w/tasks", label: "nav.tasks", Icon: ClipboardList },
  { href: "/w/beneficiaries", label: "nav.beneficiaries", Icon: UsersRound },
  { href: "/w/records", label: "nav.records", Icon: FileText },
  { href: "/w/settings", label: "profile", Icon: CircleUserRound },
] satisfies { href: string; label: MessageKey | "profile"; Icon: typeof House }[];

export function WorkerLoading() {
  const lang = useWorker().data?.me.lang ?? "en";
  return <div className="grid gap-5" role="status">
    <span className="sr-only">{t(lang, "common.loading")}</span>
    <Skeleton className="h-9 w-3/5 rounded-xs" />
    <ListSkeleton rows={4} />
  </div>;
}

export function PageHeading({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
    <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.03em] break-words">{title}</h1>
    {action}
  </div>;
}

/** A small status capsule, shown only when sync has something to say. */
function SyncPill({ lang, sync }: { lang: Lang; sync: SyncSnapshot }) {
  const { online, pending, failed, syncing } = sync;
  if (online && !pending && !failed && !syncing) return null;
  const tone = failed ? "bg-danger-wash text-danger" : !online ? "bg-offline-wash text-offline" : syncing ? "bg-info-wash text-info" : "bg-pending-wash text-pending";
  const Icon = failed ? AlertTriangle : !online ? CloudOff : syncing ? RefreshCw : CircleDashed;
  const label = failed ? t(lang, "sync.syncFailed") : syncing ? t(lang, "sync.syncing") : !online ? (pending ? `${t(lang, "sync.offline")} · ${pending}` : t(lang, "sync.offline")) : t(lang, "sync.pending", { count: pending });
  const action = online && !syncing && (pending > 0 || failed > 0);
  const content = <><Icon aria-hidden className={cn("size-3.5 shrink-0", syncing && "animate-spin")} /><span className="truncate">{label}</span></>;
  return action
    ? <button type="button" onClick={() => void retryAll().catch(() => undefined)} className={cn("inline-flex min-h-8 max-w-[14rem] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-[scale] duration-[var(--duration-fast)] ease-[var(--ease-out)] active:scale-(--press-sm)", tone)}>{content}</button>
    : <span className={cn("inline-flex min-h-8 max-w-[14rem] items-center gap-1.5 rounded-full px-3 text-xs font-semibold", tone)}>{content}</span>;
}

function Dock({ data, online, refresh }: { data: WorkerData; online: boolean; refresh: () => Promise<void> }) {
  const voice = useVoiceCommand({ data, online, refresh });
  return <SakhiDock lang={data.prefs?.responseLang ?? data.me.lang} voice={voice} online={online} />;
}

export function WorkerShell({ children }: { children: ReactNode }) {
  const { data, status, sync, refresh } = useWorker();
  const pathname = usePathname();
  const lang = data?.me.lang ?? "en";
  const talk = pathname === "/w/talk";

  if (status === "signed-out") {
    return <main className="mx-auto mt-16 grid w-full max-w-md justify-items-center gap-4 px-4 text-center" lang={lang}>
      <LogoMark size={52} />
      <h1 className="text-2xl font-bold">{t(lang, "auth.sessionExpired")}</h1>
      <Link className={buttonVariants()} href="/login">{t(lang, "auth.signIn")}</Link>
    </main>;
  }

  if (!data) {
    return <main className="mx-auto mt-10 w-full max-w-lg px-4">
      {status === "error"
        ? <ErrorState title={t(lang, "errors.loadFailed")} body={t(lang, "errors.network")} onRetry={() => void refresh()} />
        : <WorkerLoading />}
    </main>;
  }

  if (talk) return <div lang={lang} className="min-h-dvh bg-[#e5e8df]"><div className="mx-auto min-h-dvh max-w-[430px] bg-page">{children}</div></div>;

  const isActive = (href: string) => href === "/w" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  const label = (key: MessageKey | "profile") => key === "profile" ? copy(lang, "profile") : t(lang, key);

  // Worker app is phone-only: it keeps phone width on every screen, centred on a
  // muted backdrop on laptops (supervisors use /s for the wide console).
  return (
    <VoiceScreenProvider>
    <div lang={lang} className="min-h-dvh bg-[#e5e8df]">
      <div className="relative mx-auto min-h-dvh w-full max-w-[430px] bg-page pb-[calc(9.5rem+env(safe-area-inset-bottom))] min-[431px]:border-x min-[431px]:border-line">
        <a href="#worker-main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-2 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">{copy(lang, "skip")}</a>
        <div className="sticky top-0 z-30 flex h-0 justify-end px-4 print:hidden">
          {/* Live region stays mounted so each sync change is announced; the pill inside keeps its button role. */}
          <div role="status" className="pt-3"><SyncPill lang={lang} sync={sync} /></div>
        </div>

        <div className="px-[19px]">
          {status === "offline-cache" && <Notice className="mt-12" tone="offline" title={copy(lang, "cached")}>{sync.online ? t(lang, "errors.loadFailed") : t(lang, "sync.offlineBody")}</Notice>}
          {sync.needsAttention > 0 && pathname !== "/w/records" && <Link className="mt-12 inline-flex min-h-11 items-center font-semibold text-neel" href="/w/records#sync">{copy(lang, "syncQueue")} ({sync.needsAttention})</Link>}
          <main id="worker-main" tabIndex={-1} className="grid grid-cols-[minmax(0,1fr)] gap-6 pt-12 pb-6 outline-none">{children}</main>
        </div>
      </div>

      <nav aria-label={copy(lang, "navigation")} className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[430px] border-t border-line bg-page pb-[env(safe-area-inset-bottom)] print:hidden">
        <ul className="grid grid-cols-5">
          {nav.map(({ href, label: key, Icon }) => {
            const active = isActive(href);
            return <li key={href} className="relative min-w-0">
              {active && <span aria-hidden className="absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-neel" />}
              <Link href={href} aria-current={active ? "page" : undefined}
                className={cn("flex min-h-16 flex-col items-center justify-center gap-1 px-0.5 text-center text-[12px] leading-tight active:bg-surface-sunk",
                  active ? "font-semibold text-neel" : "text-muted")}>
                <Icon aria-hidden className="size-[22px] shrink-0" strokeWidth={active ? 2.2 : 1.7} />
                {/* Wraps to two lines instead of truncating: Tamil labels are wider than a 64px tab. */}
                <span className="w-full [overflow-wrap:anywhere] line-clamp-2">{label(key)}</span>
              </Link>
            </li>;
          })}
        </ul>
      </nav>

      <Dock data={data} online={sync.online} refresh={refresh} />
    </div>
    </VoiceScreenProvider>
  );
}
