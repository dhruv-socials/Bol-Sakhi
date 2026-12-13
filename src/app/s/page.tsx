"use client";

import { useState } from "react";
import Link from "next/link";
import { FilterBar, MetricStrip, TrendChart, type RangePreset } from "@/components/supervisor";
import { Button, EmptyState, Notice, Table, TBody, TD, TH, THead, TR } from "@/components/ui";
import { fmtDate } from "@/components/labels";
import { addDays, daysBetween, todayIST } from "@/lib/dates";
import { centreLabel, endpoint, useResource, type Dashboard } from "./_lib";
import { DataState, panel } from "./_ui";
import { useScope } from "./_workspace";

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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">{syntheticData ? "Synthetic demonstration data" : "Supervisor reporting"}</p>
            <Button size="md" variant="secondary" asChild><Link href={endpoint("/s/export", query)}>Export daily records</Link></Button>
          </div>
          <MetricStrip metrics={[
            { key: "centres", label: "Authorised centres", value: String(centreCount) },
            { key: "workers", label: "Active workers", value: String(metrics.activeWorkers) },
            { key: "beneficiaries", label: "Registered beneficiaries", value: String(metrics.beneficiaries) },
            { key: "daily", label: "Daily submissions", value: String(metrics.dailySubmissionsInRange), context: "Selected dates" },
            { key: "pending", label: "Pending visits", value: String(metrics.pendingVisits), context: "Current workload" },
            { key: "completed", label: "Completed visits", value: String(metrics.completedVisits), context: "Selected dates" },
            { key: "overdue", label: "Overdue tasks", value: String(metrics.overdueTasks), attention: metrics.overdueTasks ? "Past due" : undefined },
            { key: "concerns", label: "Open concerns", value: String(metrics.openConcerns) },
            { key: "reviews", label: "Pending reviews", value: String(metrics.pendingReviews) },
          ]} />
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            <TrendChart data={trend} title="Daily submissions" series={[{ key: "submissions", label: "Submitted" }, { key: "expected", label: "Expected" }]}
              formatX={(date) => fmtDate("en", date)}
              summary={`${metrics.dailySubmissionsInRange} submissions across ${centreCount} centres in this range.`} />
            <TrendChart data={trend} title="Visit completion" series={[{ key: "visits", label: "Completed visits" }]}
              formatX={(date) => fmtDate("en", date)}
              summary={`${metrics.completedVisits} completed visits in this range.`} />
          </div>
          <section className="grid gap-2">
            <h2 className="text-xl font-semibold">Worker workload</h2>
            {workload.length === 0 ? <EmptyState title="No workers in this centre selection" /> :
              <Table caption="Current workload and activity across the selected dates">
                <THead><tr><TH>Worker</TH><TH>Centre</TH><TH>Open tasks</TH><TH>Overdue</TH><TH>Completed tasks</TH><TH>Visits</TH></tr></THead>
                <TBody>{workload.map((worker) => (
                  <TR key={`${worker.workerId}/${worker.centreId}`}>
                    <TD><Link className="font-semibold text-neel underline" href={endpoint("/s/workers", { centreId: worker.centreId, workerId: worker.workerId })}>{worker.name}</Link></TD>
                    <TD>{centreLabel(centres, worker.centreId)}</TD>
                    <TD>{worker.openTasks}</TD><TD>{worker.overdue}</TD><TD>{worker.completedInRange}</TD><TD>{worker.visitsInRange}</TD>
                  </TR>
                ))}</TBody>
              </Table>}
          </section>
        </>
      )}</DataState>
    </div>
  );
}
