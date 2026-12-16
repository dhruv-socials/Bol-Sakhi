"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import type { ProviderHealth, SimulationFlags } from "@/lib/voice/types";
import { Badge, Button, EmptyState, Notice, Table, TBody, TD, TH, THead, TR } from "@/components/ui";
import { centreLabel, humanize, useMutation, useResource, type Worker } from "../_lib";
import { DataState, MutationMessage, panel, SelectField } from "../_ui";
import { useScope } from "../_workspace";

const stages = ["stt", "tts", "llm"] as const;
type Stage = (typeof stages)[number];
type VoiceStat = {
  provider: string; layer: Stage; requests: number; failures: number; p50: number | null; p95: number | null; lastOk: string | null;
};
interface Diagnostics {
  database: { kind: string; latencyMs: number };
  configured: Record<string, boolean>;
  order: Record<Stage, string>;
  deterministicEngine: string;
  stats: VoiceStat[];
  recentErrors: { layer: Stage; provider: string; kind: string | null; at: string }[];
  mySimFlags: SimulationFlags;
}

const simulations = {
  sttPrimaryTimeout: "Primary STT timeout",
  sttAllFail: "All server STT providers fail",
  llmFail: "LLM extraction failure",
  ttsFail: "TTS failure",
  syncFail: "Synchronisation failure",
} satisfies Record<keyof SimulationFlags, string>;
const simulationKeys = Object.keys(simulations) as (keyof SimulationFlags)[];
const time = (value?: string | null) => value ? new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";

export default function DiagnosticsPage() {
  const { actor, centres } = useScope();
  const workers = useResource<Worker[]>("/api/sup/workers");
  const health = useResource<ProviderHealth[]>("/api/voice/health", 30_000);
  const diagnostics = useResource<Diagnostics>("/api/diagnostics", 30_000);
  const [target, setTarget] = useState(actor.id);

  return (
    <div className="grid gap-4">
      <section className={`${panel} grid gap-3`}>
        <h2 className="text-xl font-semibold">Failure simulation</h2>
        <Notice tone="warning" title="Demonstration only">Changes affect the selected account’s live requests. Reset them after the demonstration.</Notice>
        <DataState resource={workers}>{(rows) => {
          const unique = [...new Map(rows.map((worker) => [worker.id, worker])).values()];
          return <SelectField label="Simulation account" value={target} onChange={(event) => setTarget(event.target.value)}>
            <option value={actor.id}>{actor.name} (this session)</option>
            {unique.map((worker) => <option key={worker.id} value={worker.id}>{worker.name} · {centreLabel(centres, worker.centreId)}{worker.active ? "" : " · Inactive"}</option>)}
          </SelectField>;
        }}</DataState>
        <Simulation key={target} target={target} initial={target === actor.id ? diagnostics.data?.mySimFlags : undefined} />
        <p className="text-sm text-ink-soft">To test a full network interruption, take the worker device offline. The device sends its queued work when the network returns.</p>
      </section>
      <DataState resource={diagnostics}>{(data) => (
        <>
          <section className={`${panel} grid gap-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">Service status</h2>
              <Button size="md" variant="secondary" onClick={() => { diagnostics.reload(); health.reload(); }}>Refresh status</Button>
            </div>
            <p>Database · {humanize(data.database.kind)} · {data.database.latencyMs} ms</p>
            <p>Local extraction · {data.deterministicEngine}</p>
            <div className="flex flex-wrap gap-2">{Object.entries(data.configured).map(([provider, configured]) =>
              <Badge key={provider} tone={configured ? "success" : "neutral"}>{humanize(provider)} · {configured ? "Configured" : "Not configured"}</Badge>
            )}</div>
            <DataState resource={health}>{(providers) =>
              <dl className="grid gap-3 md:grid-cols-3">{stages.map((stage) => {
                const order = data.order[stage].split(",").map((provider) => provider.trim()).filter(Boolean);
                const eligible = order.filter((id) => providers.some((provider) => provider.id === id && provider.layer === stage && provider.configured && provider.circuit !== "open"));
                return <div key={stage} className="rounded-sm border border-line p-3">
                  <dt className="font-semibold">{stage.toUpperCase()}</dt>
                  <dd className="text-sm">{eligible.length ? eligible.join(" → ") : "No available server providers"}</dd>
                  {providers.filter((provider) => provider.layer === stage && provider.configured).map((provider) =>
                    <p key={provider.id} className="text-sm text-ink-soft">{humanize(provider.id)} circuit · {humanize(provider.circuit)}</p>
                  )}
                </div>;
              })}</dl>
            }</DataState>
          </section>
          <section className="grid gap-2">
            <h2 className="ruled text-xl font-semibold">Provider requests in the past 24 hours</h2>
            {data.stats.length === 0 ? <EmptyState title="No provider requests recorded" /> :
              <Table caption="Recent provider request counts and latency">
                <THead><tr><TH>Provider</TH><TH>Layer</TH><TH>Requests</TH><TH>Failures</TH><TH>Median</TH><TH>95th percentile</TH><TH>Last success (IST)</TH></tr></THead>
                <TBody>{data.stats.map((item) => <TR key={`${item.provider}/${item.layer}`}>
                  <TD>{humanize(item.provider)}</TD><TD>{item.layer.toUpperCase()}</TD><TD>{item.requests}</TD><TD>{item.failures}</TD>
                  <TD>{item.p50 === null ? "—" : `${Math.round(item.p50)} ms`}</TD>
                  <TD>{item.p95 === null ? "—" : `${Math.round(item.p95)} ms`}</TD><TD>{time(item.lastOk)}</TD>
                </TR>)}</TBody>
              </Table>}
          </section>
          <section className={panel}>
            <h2 className="text-lg font-semibold">Recent errors</h2>
            {data.recentErrors.length ? <ul className="divide-y divide-line">{data.recentErrors.map((item, index) =>
              <li className="py-2 text-sm" key={`${item.at}/${index}`}>{item.layer.toUpperCase()} · {item.provider} · {humanize(item.kind ?? "Unknown")} · {time(item.at)} IST</li>
            )}</ul> : <p className="text-sm text-muted">No recent provider errors recorded.</p>}
          </section>
        </>
      )}</DataState>
    </div>
  );
}

function Simulation({ target, initial }: { target: string; initial?: SimulationFlags }) {
  const mutation = useMutation();
  const [saved, setSaved] = useState<SimulationFlags>();
  const [changes, setChanges] = useState<Partial<SimulationFlags>>({});
  const [notice, setNotice] = useState("");
  const actual = saved ?? initial;

  function save(flags: Partial<SimulationFlags>, reset = false) {
    setNotice("");
    void mutation.run(
      () => api<SimulationFlags>("/api/diagnostics/sim", { method: "PUT", json: { userId: target, flags } }),
      (data) => { setSaved(data); setChanges({}); setNotice(reset ? "All simulations disabled" : "Simulation settings saved"); },
    );
  }

  return <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); if (Object.keys(changes).length) save(changes); }}>
    <div className="grid gap-3 sm:grid-cols-2">
      {simulationKeys.map((key) => (
        <SelectField key={key} label={simulations[key]} disabled={mutation.busy} value={changes[key] === undefined ? "" : String(changes[key])}
          onChange={(event) => {
            const value = event.target.value;
            const next = { ...changes };
            if (value) next[key] = value === "true";
            else delete next[key];
            setChanges(next);
          }}>
          <option value="">{actual ? `Keep ${actual[key] ? "enabled" : "disabled"}` : "Leave unchanged"}</option>
          <option value="true">Enable</option><option value="false">Disable</option>
        </SelectField>
      ))}
    </div>
    <MutationMessage error={mutation.error} />
    {notice && <Notice tone="success" title={notice} />}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" loading={mutation.busy} disabled={!Object.keys(changes).length}>Apply simulation settings</Button>
      <Button type="button" variant="secondary" disabled={mutation.busy} onClick={() => save(Object.fromEntries(simulationKeys.map((key) => [key, false])), true)}>Reset simulations</Button>
    </div>
  </form>;
}
