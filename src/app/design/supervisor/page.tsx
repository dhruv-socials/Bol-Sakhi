"use client";

import * as React from "react";
import { Download, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AssignmentDialog,
  CentreCard,
  FilterBar,
  MetricStrip,
  RecordDetail,
  ReviewQueue,
  SupervisorShell,
  TrendChart,
  WorkloadTable,
  defaultSupervisorNav,
  type RangePreset,
  type ReviewFilter,
  type ReviewItem,
} from "@/components/supervisor";
import { fmtDate } from "@/components/labels";
import { Section } from "../_kit";
import { TODAY, beneficiaries, fieldsVisit, transcriptVisit, trend, workers } from "../_data";

const noop = () => {};

const queue: ReviewItem[] = [
  { id: "q1", kind: "home_visit", title: "Meena K.", workerName: "Priya S.", centreName: "AWC-12 Rampur", date: "2026-12-13", version: 1, review: "pending", concerns: ["Weight down 0.4 kg", "Fever reported"] },
  { id: "q2", kind: "daily_record", title: "Daily record", workerName: "Lakshmi N.", centreName: "AWC-07 Kalyanpur", date: "2026-12-13", version: 2, review: "changed_after_review", concerns: [] },
  { id: "q3", kind: "home_visit", title: "Lakshmi D.", workerName: "Priya S.", centreName: "AWC-12 Rampur", date: "2026-12-12", version: 1, review: "pending", concerns: ["Check-up missed"] },
  { id: "q4", kind: "daily_record", title: "Daily record", workerName: "Revathi M.", centreName: "AWC-03 Tirupur", date: "2026-12-12", version: 1, review: "pending", concerns: [] },
];

const centres = [
  { id: "c12", name: "AWC-12 Rampur" },
  { id: "c07", name: "AWC-07 Kalyanpur" },
  { id: "c03", name: "AWC-03 Tirupur" },
  { id: "c19", name: "AWC-19 Nellore" },
];

export default function SupervisorPage() {
  const [active, setActive] = React.useState("dashboard");
  const [preset, setPreset] = React.useState<RangePreset>("30d");
  const [range, setRange] = React.useState({ from: "2026-11-13", to: TODAY });
  const [centreId, setCentreId] = React.useState("all");
  const [filter, setFilter] = React.useState<ReviewFilter>("all");
  const [selected, setSelected] = React.useState("q1");
  const [assignOpen, setAssignOpen] = React.useState(false);

  return (
    <div className="flex flex-col gap-12">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold" style={{ fontStretch: "88%" }}>
          Supervisor screens
        </h1>
        <p className="mt-2 text-lg text-ink-soft">
          Denser and quieter than the worker app: indigo frame, hairline-divided numbers, one chart. Resize below 1024px to see the
          bottom navigation.
        </p>
      </header>

      <div className="-mx-4 overflow-hidden border-y border-line md:-mx-8 md:rounded-md md:border" style={{ transform: "translateZ(0)" }}>
        <SupervisorShell
          lang="en"
          nav={defaultSupervisorNav("en", { review: 4, assignments: 2 })}
          activeKey={active}
          onNavigate={setActive}
          user={{ name: "Kavitha R.", subtitle: "Supervisor, Rampur block" }}
          onSignOut={noop}
          title="Dashboard"
          actions={
            <>
              <Button size="md" variant="ghost" icon={<Download aria-hidden className="size-4" />} className="hidden sm:inline-flex">
                Export CSV
              </Button>
              <Button size="md" icon={<Plus aria-hidden className="size-4" />} onClick={() => setAssignOpen(true)}>
                Assign visit
              </Button>
            </>
          }
          toolbar={
            <FilterBar
              lang="en"
              preset={preset}
              onPresetChange={setPreset}
              from={range.from}
              to={range.to}
              onRangeChange={(from, to) => setRange({ from, to })}
              centres={centres}
              centreId={centreId}
              onCentreChange={setCentreId}
            />
          }
        >
          <div className="flex flex-col gap-6">
            <MetricStrip
              metrics={[
                { key: "visits", label: "Home visits done", value: "31", context: "of 42 due", delta: { text: "+19% vs last 30 days", direction: "up", good: true } },
                { key: "daily", label: "Daily records today", value: "3", context: "of 4 centres", attention: "AWC-19 not recorded" },
                { key: "review", label: "Waiting for review", value: "11", delta: { text: "+4 since yesterday", direction: "up", good: false } },
                { key: "concerns", label: "Needs review flags", value: "6", context: "open", onClick: noop },
              ]}
            />
            <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
              <TrendChart
                title="Visits and daily records per week"
                summary="Home visits rose from 18 to 31 a week over the last 5 weeks; daily records stayed steady at 22 to 28."
                data={trend}
                series={[
                  { key: "visits", label: "Home visits" },
                  { key: "records", label: "Daily records" },
                ]}
                formatX={(d) => fmtDate("en", d)}
              />
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
                <CentreCard name="AWC-12 Rampur" code="AWC-12" village="Rampur" workerNames={["Priya S."]} beneficiaryCount={64} visitsDone={9} visitsDue={12} dailyRecordToday openConcerns={3} onOpen={noop} />
                <CentreCard name="AWC-19 Nellore" code="AWC-19" village="Nellore" workerNames={["Sravani K."]} beneficiaryCount={48} visitsDone={7} visitsDue={7} dailyRecordToday={false} openConcerns={0} onOpen={noop} />
              </div>
            </div>
            <section className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold">Workload</h2>
              <WorkloadTable workers={workers} onAssign={() => setAssignOpen(true)} onOpenWorker={noop} />
            </section>
          </div>
        </SupervisorShell>
      </div>

      <Section id="review" title="Review queue and record detail" note="Master-detail on wide screens. Concerns are framed as observations that need review, never diagnoses.">
        <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
          <ReviewQueue lang="en" items={queue} selectedId={selected} onSelect={setSelected} filter={filter} onFilterChange={setFilter} />
          <RecordDetail
            lang="en"
            title="Home visit: Meena K."
            subtitle="Priya S., AWC-12 Rampur"
            date="2026-12-13"
            review="pending"
            values={[
              { label: "Weight", value: "8.9 kg" },
              { label: "Last visit", value: "9.3 kg" },
              { label: "Age", value: "14 mo" },
            ]}
            observations={["Fever for 2 days", "Eating less"]}
            transcript={transcriptVisit}
            fields={fieldsVisit}
            concerns={[
              { id: "k1", label: "Weight 0.4 kg lower than last visit", source: "Automatic check (threshold 0.3 kg)", status: "open" },
              { id: "k2", label: "Fever reported by worker", source: "Worker reported", status: "open" },
            ]}
            versions={[
              { version: 2, at: "2026-12-13", by: "Priya S.", reason: "Corrected weight after re-weighing", changes: [{ label: "Weight", from: "9.8 kg", to: "8.9 kg" }] },
              { version: 1, at: "2026-12-13", by: "Priya S.", changes: [] },
            ]}
            feedback={[{ from: "Kavitha R.", text: "Please re-check the weight with the new scale.", at: "2026-12-13" }]}
            onMarkReviewed={noop}
            onSendFeedback={noop}
            onRequestClarification={noop}
            onAssignFollowUp={() => setAssignOpen(true)}
            onCloseConcern={noop}
          />
        </div>
      </Section>

      <Section id="states" title="Loading, empty, error">
        <div className="grid gap-6 lg:grid-cols-3">
          <MetricStrip loading metrics={[{ key: "a", label: "Home visits done", value: "" }, { key: "b", label: "Waiting for review", value: "" }]} />
          <TrendChart title="Visits per week" summary="Loading" data={[]} series={[{ key: "v", label: "Visits" }]} status="loading" />
          <TrendChart title="Visits per week" summary="No visits recorded in this range." data={[]} series={[{ key: "v", label: "Visits" }]} status="empty" />
          <ReviewQueue lang="en" items={[]} onSelect={noop} filter="all" onFilterChange={noop} />
          <WorkloadTable workers={[]} status="error" onRetry={noop} />
          <RecordDetail lang="en" title="" subtitle="" date={TODAY} review="pending" values={[]} status="loading" />
        </div>
      </Section>

      <AssignmentDialog
        lang="en"
        open={assignOpen}
        onOpenChange={setAssignOpen}
        today={TODAY}
        beneficiaries={beneficiaries}
        workers={workers}
        initial={{ beneficiaryId: "b1", type: "follow_up" }}
        onSubmit={() => setAssignOpen(false)}
      />
    </div>
  );
}
