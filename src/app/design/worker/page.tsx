"use client";

import * as React from "react";
import type { BeneficiaryCategory } from "@/lib/domain/types";
import {
  BeneficiaryDetail,
  BeneficiaryRoster,
  ConfirmationCard,
  ConnectionBanner,
  DisambiguationChooser,
  GuidedEntryForm,
  PermissionDenied,
  QuietModeToggle,
  RecordHistory,
  SyncStatusBar,
  TaskList,
  VoiceSession,
  WorkerHome,
} from "@/components/worker";
import { Section, Phone } from "../_kit";
import { TODAY, beneficiaries, candidates, fieldsHi, fieldsVisit, records, tasks, transcriptHi, transcriptVisit, visits } from "../_data";

const noop = () => {};
const identity = { name: "Priya S.", centreName: "AWC-12 Rampur", lang: "en" as const };

export default function WorkerPage() {
  const [q, setQ] = React.useState("");
  const [cat, setCat] = React.useState<BeneficiaryCategory | "all">("all");
  const [step, setStep] = React.useState(1);
  const [vals, setVals] = React.useState<Record<string, string>>({ attendance: "28", hotMeals: "32" });
  const [quiet, setQuiet] = React.useState(false);
  const [sel, setSel] = React.useState<string>();
  const [confirmState, setConfirmState] = React.useState<"idle" | "saving" | "saved_offline">("idle");

  return (
    <div className="flex flex-col gap-12">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold" style={{ fontStretch: "88%" }}>
          Worker screens
        </h1>
        <p className="mt-2 text-lg text-ink-soft">Shown in 390px phone frames. Every list has loading, empty and error states below.</p>
      </header>

      <Section id="home" title="Today">
        <div className="flex flex-wrap gap-6">
          <Phone label="Home, online, pending sync">
            <WorkerHome
              identity={identity}
              summary={{ visitsDue: 4, followUps: 2, dailyRecordDone: false, pendingSync: 2 }}
              sync={{ online: true, pending: 2, failed: 0, syncing: false }}
              feedback={{ from: "Kavitha R.", text: "Good weights recorded this week. Please visit Meena K. before Friday.", at: "2026-12-12" }}
              tasks={tasks}
              today={TODAY}
              voice={{ state: "idle", mode: "hands_free", onPress: noop }}
              onTypeInstead={noop}
              onViewAllTasks={noop}
              onSyncNow={noop}
            />
          </Phone>
          <Phone label="Home in Hindi, offline">
            <WorkerHome
              identity={{ ...identity, lang: "hi" }}
              banner={<ConnectionBanner status="offline" lang="hi" />}
              summary={{ visitsDue: 3, followUps: 0, dailyRecordDone: true, pendingSync: 3 }}
              sync={{ online: false, pending: 3, failed: 0, syncing: false }}
              tasks={tasks.slice(0, 2)}
              today={TODAY}
              voice={{ state: "offline", mode: "hands_free", onPress: noop }}
              onTypeInstead={noop}
            />
          </Phone>
          <Phone label="Home in Tamil, loading">
            <WorkerHome
              identity={{ name: "Revathi M.", centreName: "AWC-03 Tirupur", lang: "ta" }}
              summary={{ visitsDue: 0, followUps: 0, dailyRecordDone: false, pendingSync: 0 }}
              sync={{ online: true, pending: 0, failed: 0, syncing: true }}
              tasks={[]}
              today={TODAY}
              status="loading"
              voice={{ state: "idle", mode: "push_to_talk", onPress: noop }}
            />
          </Phone>
        </div>
      </Section>

      <Section id="session" title="Voice session" note="Transcript with evidence underlines; each heard value is a chip that opens an edit.">
        <div className="flex flex-wrap gap-6">
          <Phone label="Daily record, clarifying (Hindi transcript)">
            <VoiceSession
              lang="en"
              title="Daily record"
              question="How many take-home ration packets? I heard 12."
              transcript={transcriptHi}
              fields={fieldsHi}
              activeKey="thrDistributed"
              voice={{ state: "clarifying", mode: "hands_free", onPress: noop, onCancel: noop }}
              onEditField={noop}
              onRepeat={noop}
              onClose={noop}
              onTypeInstead={noop}
            />
          </Phone>
          <Phone label="Validation error + missing field">
            <VoiceSession
              lang="en"
              title="Daily record"
              question="Hot meals can't be more than attendance. How many children got hot meals?"
              transcript="aaj 28 bachche aaye, 32 ko khana mila"
              fields={[
                { key: "attendance", label: "Attendance", value: "28", evidence: [{ start: 4, end: 19 }], confidence: 0.95 },
                { key: "hotMeals", label: "Hot meals", value: "32", evidence: [{ start: 21, end: 37 }], confidence: 0.9 },
              ]}
              missing={[{ key: "thrDistributed", label: "Take-home ration" }]}
              issues={[{ field: "hotMeals", severity: "error", message: "More than attendance (28)" }]}
              activeKey="hotMeals"
              voice={{ state: "listening", mode: "hands_free", onPress: noop, onCancel: noop, caption: "26…" }}
              onEditField={noop}
              onClose={noop}
            />
          </Phone>
          <Phone label="Home visit, choose who">
            <VoiceSession
              lang="en"
              title="Home visit"
              transcript={transcriptVisit}
              fields={fieldsVisit}
              voice={{ state: "disambiguating", mode: "hands_free", onPress: noop, onCancel: noop }}
              onClose={noop}
            >
              <DisambiguationChooser lang="en" heardName="Meena" candidates={candidates} selectedId={sel} onSelect={setSel} onNoneOfThese={noop} />
            </VoiceSession>
          </Phone>
        </div>
      </Section>

      <Section id="confirm" title="Confirmation and fallback">
        <div className="flex flex-wrap gap-6">
          <div className="flex w-[390px] max-w-full flex-col gap-4">
            <ConfirmationCard
              lang="en"
              title="Daily record, 13 Dec"
              items={[
                { key: "attendance", label: "Children attended", value: "28" },
                { key: "hotMeals", label: "Hot meals served", value: "26" },
                { key: "thr", label: "Take-home ration", value: "12", unit: "packets" },
              ]}
              state={confirmState}
              onConfirm={() => {
                setConfirmState("saving");
                setTimeout(() => setConfirmState("saved_offline"), 1200);
              }}
              onChange={() => setConfirmState("idle")}
            />
            <ConfirmationCard
              lang="hi"
              title="घर का दौरा: Meena K."
              items={[
                { key: "name", label: "नाम", value: "Meena K. (BS-AWC12-0042)", kind: "text" },
                { key: "weight", label: "वज़न", value: "8.9", unit: "kg" },
              ]}
              notes={["बुखार", "ठीक से नहीं खा रहा"]}
              state="error"
              onConfirm={noop}
              onChange={noop}
            />
          </div>
          <div className="flex w-[390px] max-w-full flex-col gap-4">
            <div className="rounded-lg bg-surface p-4 shadow-[var(--shadow-raised)]">
              <GuidedEntryForm
                lang="en"
                title="Daily record"
                step={step}
                onStepChange={setStep}
                values={vals}
                onValueChange={(k, v) => setVals((x) => ({ ...x, [k]: v }))}
                errors={vals.hotMeals && +vals.hotMeals > +(vals.attendance || 0) ? { hotMeals: `Can't be more than attendance (${vals.attendance}).` } : {}}
                onReview={noop}
                onUseVoice={noop}
                fields={[
                  { key: "attendance", label: "How many children came today?", type: "number", required: true },
                  { key: "hotMeals", label: "How many got hot meals?", type: "number", required: true },
                  { key: "thr", label: "Take-home ration packets given", type: "number", unit: "packets" },
                  { key: "notes", label: "Anything else?", type: "longtext" },
                ]}
              />
            </div>
            <PermissionDenied lang="en" onRetry={noop} onTypeInstead={noop} />
            <QuietModeToggle lang="en" quiet={quiet} onChange={setQuiet} />
          </div>
        </div>
      </Section>

      <Section id="lists" title="Tasks, people, records">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <TaskList heading="Tasks" tasks={tasks} lang="en" today={TODAY} onOpen={noop} />
          <BeneficiaryRoster lang="en" beneficiaries={beneficiaries} query={q} onQueryChange={setQ} category={cat} onCategoryChange={setCat} onOpen={noop} onRegister={noop} />
          <RecordHistory lang="en" records={records} onOpen={noop} onRetrySync={noop} />
          <BeneficiaryDetail lang="en" beneficiary={beneficiaries[0]} visits={visits} onStartVisit={noop} />
          <div className="flex flex-col gap-4">
            <TaskList heading="Empty" tasks={[]} lang="en" today={TODAY} />
            <TaskList heading="Error" tasks={[]} lang="en" today={TODAY} status="error" onRetry={noop} />
          </div>
          <div className="flex flex-col gap-4">
            <RecordHistory lang="te" records={[]} />
            <BeneficiaryRoster lang="en" beneficiaries={[]} query="" onQueryChange={noop} category="all" onCategoryChange={noop} status="loading" />
          </div>
        </div>
      </Section>

      <Section id="sync" title="Sync status">
        <div className="flex max-w-md flex-col gap-2 overflow-hidden rounded-md">
          <SyncStatusBar lang="en" sync={{ online: true, pending: 0, failed: 0, syncing: false, lastSyncAt: Date.UTC(2026, 11, 13, 5, 12) }} />
          <SyncStatusBar lang="en" sync={{ online: true, pending: 3, failed: 0, syncing: false }} onSyncNow={noop} />
          <SyncStatusBar lang="en" sync={{ online: true, pending: 3, failed: 0, syncing: true }} />
          <SyncStatusBar lang="en" sync={{ online: false, pending: 3, failed: 0, syncing: false }} />
          <SyncStatusBar lang="en" sync={{ online: true, pending: 1, failed: 1, syncing: false }} onSyncNow={noop} />
          <SyncStatusBar lang="ta" sync={{ online: false, pending: 0, failed: 0, syncing: false }} />
          <ConnectionBanner status="offline" lang="te" />
          <ConnectionBanner status="back_online" lang="en" onDismiss={noop} />
        </div>
      </Section>
    </div>
  );
}
