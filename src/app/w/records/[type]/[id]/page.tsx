"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { ErrorState } from "@/components/ui/feedback";
import { useWorker } from "@/lib/client/worker-data";
import { t } from "@/lib/i18n";
import { WorkerLoading } from "../../../_ui";
import { RecordDetails } from "../../_detail";

function RecordRoute() {
  const { type, id } = useParams<{ type: string; id: string }>();
  const { data } = useWorker();
  const lang = data?.me.lang ?? "en";
  if (type !== "daily_record" && type !== "home_visit") return <ErrorState title={t(lang, "errors.notFoundTitle")} />;
  return <RecordDetails key={type + id} id={id} kind={type} />;
}

export default function RecordDetailPage() {
  return <Suspense fallback={<WorkerLoading />}><RecordRoute /></Suspense>;
}
