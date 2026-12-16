"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtDate } from "@/components/labels";
import { useWorker } from "@/lib/client/worker-data";
import { t } from "@/lib/i18n";
import { copy } from "../../_copy";

export default function WorkerPrintPage() {
  const { data } = useWorker();
  if (!data) return null;
  const lang = data.me.lang;
  const labels = ["beneficiaries.displayIdLabel", "beneficiaries.nameLabel", "records.visitDate", "records.weight", "records.observations"] as const;
  return <>
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button asChild variant="ghost"><Link href="/w/records"><ArrowLeft aria-hidden size={18} />{t(lang, "records.title")}</Link></Button>
      <Button type="button" variant="secondary" icon={<Printer aria-hidden size={18} />} onClick={() => window.print()}>{t(lang, "supervisor.manualEntrySheet")}</Button>
    </div>
    <article className="grid gap-5 rounded-md border border-line bg-surface p-4 sm:p-6 print:absolute print:inset-0 print:block print:border-0">
      <h1 className="text-2xl font-semibold">{t(lang, "supervisor.manualEntrySheet")}</h1>
      <p>{data.centre?.name} {data.centre?.code} · {data.me.name} · {fmtDate(lang, data.summary.today)}</p>
      <section className="print:py-6">
        <h2 className="text-lg font-semibold">{t(lang, "records.dailyRecord")}</h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[copy(lang, "date"), t(lang, "records.attendance"), t(lang, "records.hotMeals"), t(lang, "records.thr")].map((label) => <div key={label} className="grid gap-3 border-b border-ink pb-4"><dt>{label}</dt><dd aria-hidden>&nbsp;</dd></div>)}
        </dl>
      </section>
      <section>
        <h2 className="text-lg font-semibold">{t(lang, "tasks.typeHomeVisit")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed border-collapse text-sm">
            <thead><tr>{labels.map((key) => <th key={key} scope="col" className="break-words border border-ink p-2 text-left">{t(lang, key)}</th>)}</tr></thead>
            <tbody>{Array.from({ length: 6 }, (_, index) => <tr key={index}>{labels.map((key) => <td key={key} className="h-12 border border-ink" />)}</tr>)}</tbody>
          </table>
        </div>
      </section>
    </article>
  </>;
}
