"use client";

import * as React from "react";
import { Mic, Plus, Trash2, Settings, ClipboardList, Download } from "lucide-react";
import {
  Avatar,
  Badge,
  Button,
  Chip,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  IconButton,
  Input,
  Notice,
  ProgressRing,
  Segmented,
  Select,
  Skeleton,
  StatusPill,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Textarea,
  Toast,
  Tooltip,
} from "@/components/ui";
import { Logo, LogoMark } from "@/components/brand/Logo";
import { Section, Specimen } from "./_kit";

const colours: [string, string, string][] = [
  ["ink", "#161c45", "Text, 15.6:1"],
  ["ink-soft", "#3a4170", "Secondary text"],
  ["muted", "#5c6385", "Tertiary, 5.9:1"],
  ["neel", "#2b3a9b", "Actions, links"],
  ["haldi", "#f4b400", "Voice disc only"],
  ["page", "#eef0f3", "Background"],
  ["success", "#14704a", "Saved, done"],
  ["warning", "#8a4f00", "Needs review"],
  ["danger", "#b0281e", "Errors, overdue"],
  ["info", "#1d5e96", "Syncing, info"],
  ["offline", "#4d5470", "Offline"],
  ["pending", "#7a4a00", "Waiting to sync"],
];

export default function FoundationsPage() {
  const [seg, setSeg] = React.useState<"today" | "week" | "month">("today");
  const [chips, setChips] = React.useState<string[]>(["child"]);
  const [open, setOpen] = React.useState(false);
  const [sort, setSort] = React.useState<"asc" | "desc">("desc");
  return (
    <div className="flex flex-col gap-12">
      <header className="max-w-3xl">
        <h1 className="text-3xl font-bold" style={{ fontStretch: "88%" }}>
          Bol Sakhi design system
        </h1>
        <p className="mt-2 text-lg text-ink-soft">
          Neel and haldi: indigo ink for trust and legibility in sunlight, turmeric for the one thing that matters most on a
          worker&apos;s screen, the voice disc. All names and records on these pages are synthetic.
        </p>
      </header>

      <Section id="brand" title="Mark">
        <div className="flex flex-wrap items-center gap-8">
          <Logo size={44} withScript />
          <LogoMark size={64} />
          <div className="rounded-md bg-ink p-4">
            <Logo size={32} surface="on-dark" />
          </div>
        </div>
      </Section>

      <Section id="colour" title="Colour" note="Status is never colour alone: every tone ships with an icon and a word.">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {colours.map(([n, hex, use]) => (
            <li key={n} className="overflow-hidden rounded-sm border border-line bg-surface">
              <span className="block h-14" style={{ background: hex }} />
              <span className="block px-2.5 py-2 text-sm">
                <span className="font-semibold">{n}</span> <span className="text-muted">{hex}</span>
                <br />
                <span className="text-ink-soft">{use}</span>
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="type" title="Type" note="Anek in four matched scripts. Condensed bold numerals carry read-backs and metrics.">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-3">
            <p className="text-3xl font-bold" style={{ fontStretch: "88%" }}>Today&apos;s work</p>
            <p className="text-2xl font-semibold">Namaste, Priya</p>
            <p className="text-xl font-semibold">How many children came today?</p>
            <p className="text-base">Records saved on this phone will sync when the network returns.</p>
            <p className="text-sm text-ink-soft">Last synced 10:42</p>
            <p className="flex items-baseline gap-4">
              <span className="num text-num">28</span>
              <span className="num text-num text-neel">26</span>
              <span className="num text-num text-ink-soft">8.9</span>
            </p>
          </div>
          <div className="flex flex-col gap-4 rounded-md bg-surface p-5">
            <div lang="hi">
              <p className="text-xs font-semibold text-muted">हिन्दी</p>
              <p className="text-2xl font-semibold">आज का काम</p>
              <p>आज 28 बच्चे आए थे, hot meal 26 को मिला। रिकॉर्ड फ़ोन में सेव है।</p>
            </div>
            <div lang="ta">
              <p className="text-xs font-semibold text-muted">தமிழ்</p>
              <p className="text-2xl font-semibold">இன்றைய வேலை</p>
              <p>இன்று 28 குழந்தைகள் வந்தனர், 26 பேருக்கு சூடான உணவு கிடைத்தது.</p>
            </div>
            <div lang="te">
              <p className="text-xs font-semibold text-muted">తెలుగు</p>
              <p className="text-2xl font-semibold">ఈరోజు పని</p>
              <p>ఈరోజు 28 మంది పిల్లలు వచ్చారు, 26 మందికి వేడి భోజనం అందింది.</p>
            </div>
          </div>
        </div>
      </Section>

      <Section id="shape" title="Radius and elevation" note="Radius grows with the size of the thing: chips 4, controls 8, panels 14, sheets 24, the voice disc is round.">
        <div className="flex flex-wrap items-end gap-4">
          {[
            ["xs 4", "rounded-xs", "h-8 w-20"],
            ["sm 8", "rounded-sm", "h-12 w-28"],
            ["md 14", "rounded-md", "h-20 w-36"],
            ["lg 24", "rounded-lg", "h-28 w-44"],
          ].map(([l, r, s]) => (
            <div key={l} className={`${r} ${s} grid place-items-center bg-surface text-sm font-semibold shadow-[var(--shadow-raised)]`}>
              {l}
            </div>
          ))}
          <div className="grid h-28 w-44 place-items-center rounded-lg bg-surface text-sm font-semibold shadow-[var(--shadow-overlay)]">overlay</div>
        </div>
      </Section>

      <Section id="buttons" title="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Save record</Button>
          <Button variant="secondary">Change</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger" icon={<Trash2 aria-hidden className="size-5" />}>Clear saved data</Button>
          <Button variant="voice" icon={<Mic aria-hidden className="size-5" />}>Start home visit</Button>
          <Button loading>Saving…</Button>
          <Button disabled>Disabled</Button>
          <Button variant="link">View all</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="xl">Confirm</Button>
          <Button size="md" icon={<Download aria-hidden className="size-4" />}>Export CSV</Button>
          <Button size="sm" variant="secondary">Small</Button>
          <IconButton label="Settings" icon={<Settings aria-hidden />} />
          <IconButton label="Add" icon={<Plus aria-hidden />} variant="tinted" />
          <IconButton label="Add" icon={<Plus aria-hidden />} variant="solid" />
          <Tooltip content="Supplementary hint only">
            <Button variant="secondary" size="md">Hover for tooltip</Button>
          </Tooltip>
        </div>
      </Section>

      <Section id="fields" title="Fields">
        <div className="grid max-w-4xl gap-5 md:grid-cols-2">
          <Field label="Name" hint="As the family says it." required>
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} defaultValue="Meena K." />}
          </Field>
          <Field label="Hot meals served" error="Hot meals (32) can't be more than attendance (28).">
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} inputMode="numeric" defaultValue="32" />}
          </Field>
          <Field label="Category">
            {({ id }) => (
              <Select
                id={id}
                defaultValue="child"
                options={[
                  { value: "child", label: "Child" },
                  { value: "pregnant", label: "Pregnant woman" },
                  { value: "lactating", label: "Lactating mother" },
                ]}
              />
            )}
          </Field>
          <Field label="Notes">{({ id }) => <Textarea id={id} placeholder="Anything else you noticed" />}</Field>
        </div>
      </Section>

      <Section id="status" title="Status, segmented, chips">
        <div className="flex flex-wrap gap-2">
          <StatusPill tone="success">Saved</StatusPill>
          <StatusPill tone="pending">Waiting to sync</StatusPill>
          <StatusPill tone="info" busy>Syncing…</StatusPill>
          <StatusPill tone="offline">Offline</StatusPill>
          <StatusPill tone="danger">Sync failed</StatusPill>
          <StatusPill tone="warning">Needs review</StatusPill>
          <StatusPill tone="accent">Assigned</StatusPill>
          <Badge tone="info">v2</Badge>
          <Badge>12</Badge>
        </div>
        <Segmented
          label="Period"
          value={seg}
          onChange={setSeg}
          options={[
            { value: "today", label: "Today" },
            { value: "week", label: "This week", count: 14 },
            { value: "month", label: "Month" },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          {["child", "pregnant", "lactating"].map((c) => (
            <Chip key={c} selected={chips.includes(c)} count={c.length} onClick={() => setChips((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}>
              {c[0].toUpperCase() + c.slice(1)}
            </Chip>
          ))}
        </div>
      </Section>

      <Section id="feedback" title="Notices, toast, states">
        <div className="grid gap-3 md:grid-cols-2">
          <Notice tone="offline" title="Offline">You can keep working. Records will sync when the network returns.</Notice>
          <Notice tone="success" title="Saved">Daily record for 13 Dec.</Notice>
          <Notice tone="warning" title="Take-home ration looks high" action={<Button size="sm" variant="secondary">Check value</Button>}>120 packets is more than usual for this centre.</Notice>
          <Notice tone="danger" title="Could not save. Your entry is still on this phone." onDismiss={() => {}} />
          <Notice tone="info" title="Sakhi is using the backup speech service">It may be a little slower.</Notice>
          <Toast message="Saved. It will sync later." action={{ label: "Undo", onClick: () => {} }} />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-md bg-surface">
            <EmptyState icon={<ClipboardList aria-hidden />} title="No tasks yet" body="Tasks from your supervisor will appear here." />
          </div>
          <div className="rounded-md bg-surface">
            <ErrorState title="This screen did not load" body="Try again. Your saved work is safe on this phone." onRetry={() => {}} />
          </div>
          <div className="rounded-md bg-surface">
            <ErrorState kind="offline" title="Offline" body="This list needs the network the first time." onRetry={() => {}} />
          </div>
        </div>
        <div className="max-w-md rounded-md bg-surface p-4">
          <Skeleton lines={3} />
        </div>
      </Section>

      <Section id="table" title="Table, avatar, progress">
        <Table caption="Example table" className="max-w-2xl">
          <THead>
            <tr>
              <TH>Worker</TH>
              <TH sort={sort} onSort={() => setSort((s) => (s === "asc" ? "desc" : "asc"))} align="right">
                Visits
              </TH>
              <TH sort={false} onSort={() => {}} align="right">
                Overdue
              </TH>
            </tr>
          </THead>
          <TBody>
            {[
              ["Priya S.", 14, 2],
              ["Revathi M.", 11, 0],
              ["Sravani K.", 9, 1],
            ]
              .sort((a, b) => (sort === "asc" ? (a[1] as number) - (b[1] as number) : (b[1] as number) - (a[1] as number)))
              .map(([n, v, o]) => (
                <TR key={n as string}>
                  <TD>
                    <span className="flex items-center gap-2">
                      <Avatar name={n as string} size="sm" />
                      {n}
                    </span>
                  </TD>
                  <TD align="right" className="num text-lg">{v}</TD>
                  <TD align="right" className="num text-lg">{o}</TD>
                </TR>
              ))}
          </TBody>
        </Table>
        <div className="flex items-center gap-4">
          <Avatar name="Kavitha R." size="lg" />
          <Avatar name="Lakshmi N." />
          <ProgressRing value={0.75} label="3 of 4 visits done">
            <span className="num text-sm">3/4</span>
          </ProgressRing>
          <ProgressRing value={1} tone="success" label="All visits done" />
        </div>
      </Section>

      <Section id="dialog" title="Dialog and sheet" note="Bottom sheet below 768px so actions stay in thumb reach; centred dialog above.">
        <Dialog
          open={open}
          onOpenChange={setOpen}
          trigger={<Button variant="secondary">Open dialog</Button>}
          title="Clear saved data?"
          description="Records that are not synced will be lost."
          footer={
            <>
              <Button variant="ghost" size="md" onClick={() => setOpen(false)}>Cancel</Button>
              <Button variant="danger" size="md" onClick={() => setOpen(false)}>Clear saved data</Button>
            </>
          }
        >
          <p className="text-ink-soft">3 records are waiting to sync. Sync first if you have network.</p>
        </Dialog>
      </Section>
    </div>
  );
}
