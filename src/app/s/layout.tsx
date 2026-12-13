import { Suspense, type ReactNode } from "react";
import { Workspace } from "./_workspace";

export default function SupervisorLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<p role="status" className="p-6">Loading Bol Sakhi…</p>}><Workspace>{children}</Workspace></Suspense>;
}
