import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActor } from "@/server/auth/guard";

async function StartRoute() {
  const actor = await getActor(await headers());
  return redirect(actor ? (actor.role === "worker" ? "/w" : "/s") : "/login");
}

export default function HomePage() {
  return <Suspense fallback={<p role="status" className="p-6">Loading Bol Sakhi…</p>}><StartRoute /></Suspense>;
}
