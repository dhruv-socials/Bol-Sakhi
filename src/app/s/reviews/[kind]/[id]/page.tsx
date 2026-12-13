import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Loading } from "../../../_ui";
import { ReviewRecord } from "./_review";

export default function ReviewRecordPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  return <Suspense fallback={<Loading />}><RecordRoute params={params} /></Suspense>;
}

async function RecordRoute({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (kind !== "daily_record" && kind !== "home_visit") notFound();
  return <ReviewRecord kind={kind} id={id} />;
}
