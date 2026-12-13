"use client";

import { ErrorState } from "@/components/ui";

export default function SupervisorError({ reset }: { reset: () => void }) {
  return <ErrorState title="Could not open this page" onRetry={reset} />;
}
