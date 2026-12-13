"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { WorkerLoading } from "../../_ui";
import { TaskDetail } from "../_detail";

function TaskRoute() {
  const { id } = useParams<{ id: string }>();
  return <TaskDetail key={id} id={id} />;
}

export default function TaskDetailPage() {
  return <Suspense fallback={<WorkerLoading />}><TaskRoute /></Suspense>;
}
