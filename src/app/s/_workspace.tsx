"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, ClipboardCheck, ClipboardList, FileDown, HeartHandshake, LayoutDashboard, Settings2, Users } from "lucide-react";
import { SupervisorShell } from "@/components/supervisor/SupervisorShell";
import { Button, EmptyState, Notice } from "@/components/ui";
import { authClient } from "@/lib/auth-client";
import type { Actor } from "@/server/auth/guard";
import { useResource, type Centre } from "./_lib";
import { DataState } from "./_ui";

const pages = [
  { key: "dashboard", label: "Dashboard", href: "/s", icon: LayoutDashboard },
  { key: "reviews", label: "Reviews", href: "/s/reviews", icon: ClipboardCheck },
  { key: "tasks", label: "Tasks", href: "/s/tasks", icon: ClipboardList },
  { key: "beneficiaries", label: "Beneficiaries", href: "/s/beneficiaries", icon: HeartHandshake },
  { key: "centres", label: "Centres", href: "/s/centres", icon: Building2, desktopOnly: true },
  { key: "workers", label: "Workers", href: "/s/workers", icon: Users, desktopOnly: true },
  { key: "export", label: "Export", href: "/s/export", icon: FileDown, desktopOnly: true },
  { key: "diagnostics", label: "Diagnostics", href: "/s/diagnostics", icon: Settings2, desktopOnly: true },
];

const Scope = createContext<{ actor: Actor; centres: Centre[]; reloadCentres: () => void } | null>(null);

export function useScope() {
  const scope = useContext(Scope);
  if (!scope) throw new Error("Supervisor scope is unavailable");
  return scope;
}

export function Workspace({ children }: { children: ReactNode }) {
  const session = useResource<Actor>("/api/me", 30_000);
  return (
    <DataState resource={session}>{(actor) =>
      actor.role === "worker"
        ? <EmptyState title="Supervisor access required" action={<Button asChild><Link href="/w">Go to worker workspace</Link></Button>} />
        : <AuthorizedWorkspace actor={actor}>{children}</AuthorizedWorkspace>
    }</DataState>
  );
}

function AuthorizedWorkspace({ actor, children }: { actor: Actor; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const centres = useResource<Centre[]>("/api/sup/centres");
  const [signOutFailed, setSignOutFailed] = useState(false);
  const current = pages.find((page) => page.href === `/s/${pathname.split("/")[2]}`) ?? pages[0];
  async function signOut() {
    setSignOutFailed(false);
    try {
      const response = await authClient.signOut();
      if (response.error) throw response.error;
      window.location.replace("/login");
    } catch {
      setSignOutFailed(true);
    }
  }
  return (
    <SupervisorShell
      lang="en"
      nav={pages.map(({ key, label, icon, desktopOnly }) => ({ key, label, icon, desktopOnly }))}
      onNavigate={(key) => {
        const page = pages.find((item) => item.key === key);
        if (page) router.push(page.href);
      }}
      className="supervisor-workspace"
      activeKey={current.key}
      title={current.label}
      user={{ name: actor.name, subtitle: actor.role === "admin" ? "Administrator" : "Supervisor" }}
      onSignOut={() => void signOut()}
      actions={
        <details key={pathname} className="relative lg:hidden">
          <summary className="cursor-pointer rounded-sm px-2 py-2 font-semibold text-neel">More</summary>
          <div className="absolute right-0 top-full z-30 grid w-44 gap-1 rounded-md border border-line bg-surface p-2 shadow-lg">
            {pages.filter((page) => page.desktopOnly).map((page) =>
              <Link key={page.key} href={page.href} aria-current={page.key === current.key ? "page" : undefined} className="rounded-sm px-3 py-2 hover:bg-neel-wash">{page.label}</Link>
            )}
            <Button variant="ghost" onClick={() => void signOut()}>Sign out</Button>
          </div>
        </details>
      }
    >
      {signOutFailed && <Notice tone="danger" title="Could not sign out. Try again." className="mb-4" />}
      <DataState resource={centres}>{(data) =>
        <Scope.Provider value={{ actor, centres: data, reloadCentres: centres.reload }}>{children}</Scope.Provider>
      }</DataState>
    </SupervisorShell>
  );
}
