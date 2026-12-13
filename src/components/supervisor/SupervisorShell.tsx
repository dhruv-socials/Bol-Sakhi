"use client";

import * as React from "react";
import { ClipboardCheck, LayoutDashboard, Building2, Users, ListTodo, Activity, LogOut } from "lucide-react";
import type { Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui/avatar";

export type SupervisorNavKey = "dashboard" | "review" | "assignments" | "beneficiaries" | "centres" | "diagnostics";

export interface SupervisorNavItem {
  key: SupervisorNavKey | (string & {});
  label: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Badge count, e.g. records waiting for review. */
  count?: number;
  href?: string;
  /** Hidden from the mobile bottom bar (max 4 there). */
  desktopOnly?: boolean;
}

export function defaultSupervisorNav(lang: Lang, counts: Partial<Record<SupervisorNavKey, number>> = {}): SupervisorNavItem[] {
  return [
    { key: "dashboard", label: t(lang, "supervisor.dashboard"), icon: LayoutDashboard },
    { key: "review", label: t(lang, "supervisor.reviewQueue"), icon: ClipboardCheck, count: counts.review },
    { key: "assignments", label: t(lang, "supervisor.assignments"), icon: ListTodo, count: counts.assignments },
    { key: "beneficiaries", label: t(lang, "supervisor.beneficiaries"), icon: Users },
    { key: "centres", label: t(lang, "supervisor.centres"), icon: Building2, desktopOnly: true },
    { key: "diagnostics", label: t(lang, "nav.diagnostics"), icon: Activity, desktopOnly: true },
  ];
}

export interface SupervisorShellProps {
  lang: Lang;
  nav: SupervisorNavItem[];
  activeKey: string;
  /** Called for items without href. Items with href render as links. */
  onNavigate?: (key: string) => void;
  user: { name: string; subtitle?: string };
  onSignOut?: () => void;
  /** Page title in the top bar. */
  title: React.ReactNode;
  /** Right side of the top bar (e.g. Export, Assign visit). */
  actions?: React.ReactNode;
  /** Strip under the top bar (e.g. FilterBar, offline notice). */
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Supervisor frame. ≥1024px: indigo sidebar. Below: top bar + bottom nav with
 * the four most-used destinations.
 */
export function SupervisorShell({
  lang,
  nav,
  activeKey,
  onNavigate,
  user,
  onSignOut,
  title,
  actions,
  toolbar,
  children,
  className,
}: SupervisorShellProps) {
  const renderItem = (item: SupervisorNavItem, variant: "side" | "bottom") => {
    const active = item.key === activeKey;
    const Icon = item.icon;
    const cls =
      variant === "side"
        ? cn(
            "flex h-11 w-full items-center gap-3 rounded-sm px-3 text-sm font-semibold transition-colors",
            active ? "bg-white/12 text-white" : "text-white/72 hover:bg-white/8 hover:text-white",
          )
        : cn(
            "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[0.7rem] font-semibold leading-tight",
            active ? "text-neel" : "text-ink-soft",
          );
    const content = (
      <>
        {variant === "side" && (
          <span aria-hidden className={cn("h-5 w-1 -ml-3 mr-0 rounded-r-full", active ? "bg-haldi" : "bg-transparent")} />
        )}
        <span className="relative">
          <Icon aria-hidden className={variant === "side" ? "size-5" : "size-6"} />
          {variant === "bottom" && item.count ? (
            <span className="num absolute -right-3 -top-1.5 min-w-5 rounded-full bg-haldi px-1 text-center text-xs leading-5 text-ink">{item.count}</span>
          ) : null}
        </span>
        <span className={cn(variant === "side" ? "flex-1 text-left" : "text-center")}>{item.label}</span>
        {variant === "side" && item.count ? <span className="num rounded-full bg-haldi px-2 text-sm text-ink">{item.count}</span> : null}
        {variant === "bottom" && active && <span aria-hidden className="absolute inset-x-6 top-0 h-[3px] rounded-b-full bg-neel" />}
      </>
    );
    return item.href ? (
      <a key={item.key} href={item.href} aria-current={active ? "page" : undefined} className={cls}>
        {content}
      </a>
    ) : (
      <button key={item.key} type="button" aria-current={active ? "page" : undefined} onClick={() => onNavigate?.(item.key)} className={cls}>
        {content}
      </button>
    );
  };

  return (
    <div lang={lang} className={cn("min-h-dvh bg-page lg:grid lg:grid-cols-[15.5rem_1fr]", className)}>
      <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-dvh flex-col gap-6 bg-ink px-3 py-5 text-white">
        <div className="px-3">
          <Logo surface="on-dark" size={30} />
        </div>
        <nav aria-label="Main" className="flex flex-col gap-0.5">
          {nav.map((item) => (
            renderItem(item, "side")
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-md bg-white/6 px-3 py-2.5">
          <Avatar name={user.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            {user.subtitle && <p className="truncate text-xs text-white/65">{user.subtitle}</p>}
          </div>
          {onSignOut && (
            <button type="button" onClick={onSignOut} aria-label={t(lang, "auth.signOut")} className="grid size-9 place-items-center rounded-full text-white/75 hover:bg-white/10">
              <LogOut aria-hidden className="size-4" />
            </button>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur-[2px]">
          <div className="flex min-h-14 items-center gap-3 px-4 lg:px-8">
            <LogoMark size={28} className="lg:hidden" />
            <h1 className="flex-1 truncate text-xl font-bold" style={{ fontStretch: "92%" }}>
              {title}
            </h1>
            <div className="flex items-center gap-2">{actions}</div>
          </div>
          {toolbar && <div className="border-t border-line px-4 py-2 lg:px-8">{toolbar}</div>}
        </header>
        <main className="flex-1 px-4 py-5 lg:px-8 lg:py-6">{children}</main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {nav
          .filter((n) => !n.desktopOnly)
          .slice(0, 4)
          .map((item) => (
            renderItem(item, "bottom")
          ))}
      </nav>
    </div>
  );
}
