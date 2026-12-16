"use client";

import { useState } from "react";
import Link from "next/link";
import { FilterBar, TrendChart, VisitCompletion, type RangePreset } from "@/components/supervisor";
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
    <div className="grid gap-6">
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
      {!valid && <Notice tone="warning" title="Choose a date range of up to 366 days" />}
      <DataState resource={dashboard}>{({ metrics, trend, workload, centres: centreCount, syntheticData }) => {
        const expected = trend.reduce((sum, day) => sum + day.expected, 0);
        const openTasks = workload.reduce((sum, worker) => sum + worker.openTasks, 0);
        // Each figure says what it is measured against; there is no previous-period data to compare with.
        const stats = [
          { label: "Daily submissions", value: metrics.dailySubmissionsInRange, note: `of ${expected} expected`, tone: "" },
          { label: "Visits completed", value: metrics.completedVisits, note: `${metrics.pendingVisits} still open`, tone: "" },
          { label: "Overdue tasks", value: metrics.overdueTasks, note: `of ${count(openTasks, "open task")}`, tone: metrics.overdueTasks ? "text-danger" : "" },
          { label: "Pending reviews", value: metrics.pendingReviews, note: count(metrics.openConcerns, "open concern"), tone: metrics.pendingReviews ? "text-warning" : "" },
        ];
        return <>
          <header className="flex flex-wrap items-center gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element -- local art, compressed */}
            <img src="/art/supervisor.webp" alt="" aria-hidden width={164} height={103} className="hidden h-24 w-38 rounded-sm object-cover md:block" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted">{fmtDate("en", from)} to {fmtDate("en", to)} · {syntheticData ? "Synthetic demo data" : "Supervisor reporting"}</p>
              <h2 className="text-2xl font-semibold">Overview</h2>
              <p className="text-sm text-ink-soft">{count(centreCount, "centre")} · {count(metrics.activeWorkers, "worker")} · {count(metrics.beneficiaries, "beneficiary", "beneficiaries")}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="md" asChild><Link href="/s/reviews">Review submissions ({metrics.pendingReviews})</Link></Button>
                <Button size="md" variant="secondary" asChild><Link href="/s/tasks?create=1">Assign visit</Link></Button>
                <Button size="md" variant="plain" asChild><Link href={endpoint("/s/export", query)}>Export daily records</Link></Button>
              </div>
            </div>
          </header>
          <section aria-label="Key metrics">
            <dl className="grid grid-cols-2 border-y border-line lg:grid-cols-4">
              {stats.map((m, i) => (
                <div key={m.label} className={cn("grid content-start gap-1 px-4 py-3", i > 0 && "lg:border-l lg:border-line", i % 2 === 1 && "border-l border-line", i > 1 && "border-t border-line lg:border-t-0")}>
                  <dt className="text-sm text-ink-soft">{m.label}</dt>
                  <dd className={cn("num text-2xl leading-none", m.tone)}>{m.value}</dd>
                  <dd className="text-xs text-muted">{m.note}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div className="grid min-w-0 gap-4 lg:grid-cols-3">
            <TrendChart className="min-w-0 lg:col-span-2" height={300} data={trend} title="Daily submissions" series={[{ key: "submissions", label: "Submitted" }, { key: "expected", label: "Expected", target: true }]}
              formatX={(date) => fmtDate("en", date)} today={todayIST()}
              summary={`${count(metrics.dailySubmissionsInRange, "submission")} across ${count(centreCount, "centre")} in this range`} />
            <VisitCompletion completed={metrics.completedVisits} open={metrics.pendingVisits}
              rows={workload.map((worker) => ({ key: `${worker.workerId}/${worker.centreId}`, name: worker.name, meta: centreLabel(centres, worker.centreId), visits: worker.visitsInRange }))} />
          </div>
          <section aria-labelledby="workload-h" className="grid gap-3">
            <h2 id="workload-h" className="ruled text-xl font-semibold">Worker workload</h2>
            {workload.length === 0 ? <EmptyState title="No workers at the selected centres" /> :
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
        </>;
      }}</DataState>
    </div>
  );
}
