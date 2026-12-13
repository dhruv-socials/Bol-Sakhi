import { Suspense, type ReactNode } from "react";
import { WorkerDataProvider } from "@/lib/client/worker-data";
import { WorkerLoading, WorkerShell } from "./_ui";

export default function WorkerLayout({ children }: { children: ReactNode }) {
  return (
    <WorkerDataProvider>
      <Suspense fallback={<main className="mx-auto mt-8 w-full max-w-lg px-4"><WorkerLoading /></main>}>
        <WorkerShell>{children}</WorkerShell>
      </Suspense>
    </WorkerDataProvider>
  );
}
