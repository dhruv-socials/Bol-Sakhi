"use client";

import { useState } from "react";
import Link from "next/link";
import { FilterBar, TrendChart, type RangePreset } from "@/components/supervisor";
import { cn } from "@/components/ui/cn";
import { Button, EmptyState, Notice, Table, TBody, TD, TH, THead, TR } from "@/components/ui";
import { fmtDate } from "@/components/labels";
import { addDays, daysBetween, todayIST } from "@/lib/dates";
import { centreLabel, endpoint, useResource, type Dashboard } from "./_lib";
import { DataState, panel } from "./_ui";
import { useScope } from "./_workspace";

/** "1 centre", "3 centres": counts in sentences agree with their noun. */
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function DashboardPage() {
  const { centres } = useScope();
  const [centreId, setCentre] = useState("all");
  const [preset, setPreset] = useState<RangePreset>("7d");
  const [to, setTo] = useState(todayIST);
  const [from, setFrom] = useState(() => addDays(todayIST(), -6));
  const valid = Boolean(from && to && from <= to && daysBetween(from, to) <= 365);
  const query = { from, to, centreId: centreId === "all" ? "" : centreId };
  const dashboard = useResource<Dashboard>(valid ? endpoint("/api/sup/dashboard", { from, to, centre: query.centreId }) : null, 25_000);

  return (
    <div className="grid gap-5">
      <div className={panel}>
        <FilterBar lang="en" preset={preset} from={from} to={to} centres={centres} centreId={centreId} onCentreChange={setCentre}
          onRangeChange={(start, end) => { setFrom(start); setTo(end); }}
          onPresetChange={(value) => {
            setPreset(value);
            if (value !== "custom") {
              const today = todayIST();
              setTo(today);
              setFrom(addDays(today, 1 - Number.parseInt(value, 10)));
            }
          }}
        />
      </div>
      {!valid && <Notice tone="warning" title="Choose a valid date range of up to 366 days." />}
      <DataState resource={dashboard}>{({ metrics, trend, workload, centres: centreCount, syntheticData }) => (
        <>
          <header className="flex flex-wrap items-center gap-6 border-b border-line pb-5">
            {/* eslint-disable-next-line @next/next/no-img-element -- local art, compressed */}
            <img src="/art/supervisor.webp" alt="" aria-hidden width={164} height={103} className="hidden h-[103px] w-[164px] rounded-[12px] object-cover md:block" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-muted">{fmtDate("en", from)} – {fmtDate("en", to)}</p>
              <h2 className="text-[28px] font-semibold tracking-[-0.02em]">Overview</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="md" asChild><Link href="/s/reviews">Review submissions ({metrics.pendingReviews})</Link></Button>
                <Button size="md" variant="secondary" asChild><Link href="/s/tasks?create=1">Assign visit</Link></Button>
                <Button size="md" variant="plain" asChild><Link href={endpoint("/s/export", query)}>Export daily records</Link></Button>
              </div>
            </div>
            <p className="self-start text-[13px] text-muted">{syntheticData ? "Synthetic demo data" : "Supervisor reporting"}</p>
          </header>
          <section aria-label="Key metrics">
            <dl className="grid grid-cols-2 border-y border-line lg:grid-cols-4">
              {[
                { label: "Daily submissions", value: metrics.dailySubmissionsInRange, tone: "" },
                { label: "Visits completed", value: metrics.completedVisits, tone: "" },
                { label: "Overdue tasks", value: metrics.overdueTasks, tone: metrics.overdueTasks ? "text-danger" : "" },
                { label: "Pending reviews", value: metrics.pendingReviews, tone: metrics.pendingReviews ? "text-warning" : "" },
              ].map((m, i) => (
                <div key={m.label} className={cn("px-4 py-4", i > 0 && "lg:border-l lg:border-line", i % 2 === 1 && "border-l border-line")}>
                  <dt className="text-[15px] text-ink-soft">{m.label}</dt>
                  <dd className={cn("num mt-1 text-[34px] leading-none", m.tone)}>{m.value}</dd>
                </div>
              ))}
            </dl>
            <p className="flex flex-wrap gap-x-5 gap-y-1 border-b border-line py-3 text-[15px] text-ink-soft">
              <span>{count(centreCount, "centre")}</span><span>{count(metrics.activeWorkers, "worker")}</span><span>{count(metrics.beneficiaries, "beneficiary", "beneficiaries")}</span>
              <span>{count(metrics.openConcerns, "open concern")}</span><span>{count(metrics.pendingVisits, "visit")} pending</span>
            </p>
          </section>
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <TrendChart data={trend} title="Daily submissions" series={[{ key: "submissions", label: "Submitted" }, { key: "expected", label: "Expected", target: true }]}
              formatX={(date) => fmtDate("en", date)} today={todayIST()}
              summary={`${count(metrics.dailySubmissionsInRange, "submission")} across ${count(centreCount, "centre")} in this range.`} />
            <TrendChart data={trend} title="Visit completion" series={[{ key: "visits", label: "Completed visits" }]}
              formatX={(date) => fmtDate("en", date)} today={todayIST()}
              summary={`${count(metrics.completedVisits, "completed visit")} in this range.`} />
          </div>
          <section className="grid gap-2">
            <h2 className="text-xl font-semibold">Worker workload</h2>
            {workload.length === 0 ? <EmptyState title="No workers in this centre selection" /> :
              <Table caption="Current workload and activity across the selected dates">
                <THead><tr><TH>Worker</TH><TH>Centre</TH><TH>Open tasks</TH><TH>Overdue</TH><TH>Completed tasks</TH><TH>Visits</TH></tr></THead>
                <TBody>{workload.map((worker) => (
                  <TR key={`${worker.workerId}/${worker.centreId}`}>
                    <TD><Link className="font-semibold text-neel underline" href={endpoint("/s/workers", { centreId: worker.centreId, workerId: worker.workerId })}>{worker.name}</Link></TD>
                    <TD className="whitespace-nowrap">{centreLabel(centres, worker.centreId)}</TD>
                    <TD className="tabular-nums">{worker.openTasks}</TD><TD className="tabular-nums">{worker.overdue}</TD><TD className="tabular-nums">{worker.completedInRange}</TD><TD className="tabular-nums">{worker.visitsInRange}</TD>
                  </TR>
                ))}</TBody>
              </Table>}
          </section>
        </>
      )}</DataState>
    </div>
  );
}
