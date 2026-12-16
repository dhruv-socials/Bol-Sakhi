"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";
import { Badge, Button, EmptyState } from "@/components/ui";
import { endpoint, useResource, type Worker } from "../_lib";
import { DataState, panel } from "../_ui";
import { useScope } from "../_workspace";

export default function CentresPage() {
  const { centres } = useScope();
  const workers = useResource<Worker[]>("/api/sup/workers");
  if (!centres.length) return <EmptyState title="No authorised centres" />;
  return (
    <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
      {centres.map((centre) => (
        <article key={centre.id} className={panel}>
          <div className="flex flex-wrap items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-neel-wash text-neel"><Building2 aria-hidden className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-neel">{centre.code}</p>
              <h2 className="break-words text-lg font-semibold">{centre.name}</h2>
              {centre.village && <p className="text-sm text-ink-soft">{centre.village}</p>}
            </div>
          </div>
          <div className="my-4 flex flex-wrap gap-2">
            <Badge tone={centre.submittedToday ? "success" : "warning"}>{centre.submittedToday ? "Submitted today" : "Awaiting today’s submission"}</Badge>
            <Badge tone={centre.openConcerns ? "warning" : "neutral"}>{centre.openConcerns} open concerns</Badge>
          </div>
          <p className="text-sm">{centre.beneficiaries} registered beneficiaries</p>
          <DataState resource={workers}>{(data) => {
            const roster = data.filter((worker) => worker.centreId === centre.id);
            return (
              <div className="my-3 border-t border-line pt-3">
                <h3 className="font-semibold">Centre workers</h3>
                {roster.length ? <ul className="mt-1 grid gap-1 text-sm">{roster.map((worker) => (
                  <li key={worker.id}><Link className="text-neel underline" href={endpoint("/s/workers", { centreId: centre.id, workerId: worker.id })}>{worker.name}</Link>{!worker.active && " · Inactive"}</li>
                ))}</ul> : <p className="text-sm text-muted">No workers at this centre.</p>}
              </div>
            );
          }}</DataState>
          <Button size="md" variant="secondary" asChild><Link href={endpoint("/s/beneficiaries", { centreId: centre.id })}>View beneficiaries</Link></Button>
        </article>
      ))}
    </div>
  );
}
