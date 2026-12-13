"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ReviewQueue, type ReviewFilter, type ReviewItem } from "@/components/supervisor";
import { centreLabel, concernLabel, endpoint, recordLink, useResource, type Queue } from "../_lib";
import { CentrePicker, DataState, filters } from "../_ui";
import { useScope } from "../_workspace";

export default function ReviewsPage() {
  const { centres } = useScope();
  const router = useRouter();
  const [centreId, setCentre] = useState("");
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const review = useResource<Queue>(endpoint("/api/sup/reviews", { centre: centreId }), 15_000);
  return (
    <div className="grid gap-4">
      <div className={filters}><CentrePicker centres={centres} value={centreId} onChange={setCentre} /></div>
      <DataState resource={review}>{({ visits, daily }) => {
        const items: ReviewItem[] = [
          ...visits.map((visit) => ({
            id: recordLink("home_visit", visit.id),
            kind: "home_visit" as const,
            title: `${visit.beneficiaryName} · ${visit.beneficiaryDisplayId}`,
            workerName: visit.workerName, centreName: centreLabel(centres, visit.centreId),
            date: visit.visitDate, version: visit.version, review: visit.reviewStatus,
            concerns: [...new Set(visit.concerns.filter((concern) => concern.status === "open").map(concernLabel))],
          })),
          ...daily.map((record) => ({
            id: recordLink("daily_record", record.id),
            kind: "daily_record" as const,
            title: "Daily record",
            workerName: record.workerName, centreName: centreLabel(centres, record.centreId),
            date: record.recordDate, version: record.version, review: record.reviewStatus, concerns: [],
          })),
        ];
        return <ReviewQueue lang="en" items={items} filter={filter} onFilterChange={setFilter} onSelect={(href) => router.push(href)} />;
      }}</DataState>
    </div>
  );
}
