"use client";

import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { listQueue } from "@/lib/offline/sync";
import type { QueuedOp } from "@/lib/offline/db";

export function useWorkerQueue(userId: string | undefined) {
  const [snapshot, setSnapshot] = useState<{ userId: string; rows: QueuedOp[]; error?: boolean }>();

  useEffect(() => {
    if (!userId) return;
    const subscription = liveQuery(() => listQueue(userId)).subscribe({
      next: (rows) => setSnapshot({ userId, rows }),
      error: () => setSnapshot({ userId, rows: [], error: true }),
    });
    return () => subscription.unsubscribe();
  }, [userId]);

  return snapshot?.userId === userId ? snapshot : undefined;
}

export function isWaiting(row: QueuedOp) {
  return row.status === "pending" || row.status === "syncing" || row.status === "failed";
}
