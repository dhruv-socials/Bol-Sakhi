"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TaskList } from "@/components/worker/TaskList";
import { useWorker } from "@/lib/client/worker-data";
import { t } from "@/lib/i18n";
import { TaskDetail } from "./_detail";
import { detailHash, openWorkerDetail, useWorkerHash } from "../_offline-route";
import { copy } from "../_copy";
import { taskHref, taskOpen, toTaskView } from "../_data";
import { PageHeading, WorkerLoading } from "../_ui";

function Tasks() {
  const { data, sync } = useWorker();
  const router = useRouter();
  const params = useSearchParams();
  const hash = useWorkerHash();
  const [id] = detailHash(hash);
  const fromHome = params.get("filter") ?? (hash === "visits" || hash === "followups" ? hash : null);
  const [picked, setPicked] = useState<string>();
  const filter = picked ?? fromHome ?? "all";
  if (!data) return null;
  if (id) return <TaskDetail key={id} id={id} />;
  const lang = data.me.lang;
  const tasks = data.tasks.filter((task) => {
    if (filter === "visits") return taskOpen(task) && task.type !== "daily_record" && task.dueDate <= data.summary.today;
    if (filter === "followups") return taskOpen(task) && task.type === "follow_up";
    if (filter === "active") return taskOpen(task);
    return true;
  });
  const filters = [
    { key: "all", label: t(lang, "common.all") },
    { key: "active", label: copy(lang, "active") },
    { key: "visits", label: copy(lang, "dueVisits") },
    { key: "followups", label: t(lang, "home.followUps") },
  ];
  return <>
    <PageHeading title={t(lang, "tasks.title")} />
    <div role="group" aria-label={t(lang, "supervisor.filters")} className="flex flex-wrap gap-2">
      {filters.map(({ key, label }) => <Button key={key} type="button" variant={filter === key ? "primary" : "secondary"} size="md" aria-pressed={filter === key} onClick={() => setPicked(key)}>{label}</Button>)}
    </div>
    <TaskList tasks={tasks.map((task) => toTaskView(task, data))} lang={lang} today={data.summary.today} onOpen={(id) => openWorkerDetail(sync.online, taskHref(id), router.push)} />
  </>;
}

export default function TasksPage() {
  return <Suspense fallback={<WorkerLoading />}><Tasks /></Suspense>;
}
