"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { Button, EmptyState, Input, Notice } from "@/components/ui";
import { addDays, daysBetween, todayIST } from "@/lib/dates";
import { endpoint, useResource } from "../_lib";
import { CentrePicker, DataState, filters, Loading, panel } from "../_ui";
import { useScope } from "../_workspace";
import { displayCell, downloadDaily, fetchDaily, type DailyExport } from "./_csv";

export default function ExportPage() {
  return <Suspense fallback={<Loading />}><Export /></Suspense>;
}

function Export() {
  const params = useSearchParams();
  const { centres } = useScope();
  const [from, setFrom] = useState(() => params.get("from") || addDays(todayIST(), -6));
  const [to, setTo] = useState(() => params.get("to") || todayIST());
  const [centreId, setCentre] = useState(() => params.get("centreId") || "");
  const centre = centres.find((item) => item.id === centreId);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to && daysBetween(from, to) <= 365;
  const resource = useResource<DailyExport>(valid ? endpoint("/api/export/daily", { from, to }) : null, undefined, fetchDaily);

  return (
    <div className="grid gap-4">
      <style>{`
        @media print {
          .supervisor-workspace { display: block !important; min-height: 0; background: white; }
          .supervisor-workspace > aside, .supervisor-workspace > nav,
          .supervisor-workspace > div > header { display: none !important; }
          .supervisor-workspace > div, .supervisor-workspace > div > main { padding: 0 !important; }
          .manual-sheet { border: 0; padding: 0; color: black; background: white; }
          .manual-sheet table { font-size: 9pt; width: 100%; }
          .manual-sheet tr { break-inside: avoid; }
          .manual-sheet thead { display: table-header-group; }
        }
      `}</style>
      <div className={`${panel} ${filters} print:hidden`}>
        <CentrePicker centres={centres} value={centreId} onChange={setCentre} />
        <label className="grid gap-1 text-sm font-semibold">From <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="grid gap-1 text-sm font-semibold">To <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      </div>
      {!valid && <Notice tone="warning" title="Choose a date range of up to 366 days" />}
      {centreId && !centre ? <Notice tone="danger" title="You do not have access to this centre. Choose another centre." /> :
        <DataState resource={resource}>{(data) => {
          const rows = centre ? data.rows.filter((row) => row.cells[0] === centre.code) : data.rows;
          return (
            <>
              <div className="flex flex-wrap gap-2 print:hidden">
                <Button icon={<Download aria-hidden className="size-5" />} disabled={!rows.length} onClick={() => downloadDaily(data, rows, from, to)}>Download CSV</Button>
                <Button variant="secondary" icon={<Printer aria-hidden className="size-5" />} disabled={!rows.length} onClick={() => window.print()}>Print sheet</Button>
              </div>
              <section className={`${panel} manual-sheet grid gap-3`}>
                <header>
                  <h2 className="text-xl font-semibold">Daily records manual-entry sheet</h2>
                  <p className="text-sm">{centre ? `${centre.code} · ${centre.name}` : "All authorised centres"} · {from} to {to}</p>
                  <p className="text-sm text-ink-soft">Synthetic demonstration data. Use this sheet for manual entry in your authorised reporting system.</p>
                </header>
                {rows.length === 0 ? <EmptyState title="No daily records for these dates and centre" /> :
                  <div className="overflow-x-auto print:overflow-visible" tabIndex={0} role="region" aria-label="Daily records">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead><tr>{[...data.header.cells, "Entered"].map((cell) =>
                        <th scope="col" key={cell} className="border border-line bg-surface-sunk px-2 py-2">{cell}</th>
                      )}</tr></thead>
                      <tbody>{rows.map((row, i) => <tr key={i}>
                        {row.cells.map((cell, index) => <td key={index} className="border border-line px-2 py-2">{displayCell(cell, index)}</td>)}
                        <td className="border border-line px-2 py-2"><span className="inline-block size-4 rounded-xs border border-current" aria-label="Blank verification box" /></td>
                      </tr>)}</tbody>
                    </table>
                  </div>}
              </section>
            </>
          );
        }}</DataState>}
    </div>
  );
}
