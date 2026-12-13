import { and, asc, gte, inArray, lte, eq } from "drizzle-orm";
import { requireActor } from "@/server/auth/guard";
import { getDb } from "@/server/db/client";
import { centres, dailyRecords, users } from "@/server/db/schema";
import { badRequest, route } from "@/server/http/errors";
import { isoDate } from "@/lib/api/ops";
import { addDays, todayIST } from "@/lib/dates";


function csvCell(v: unknown) {
  const s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection and quote everything.
  const safe = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** CSV of daily records for the actor's authorised centres — for manual entry into official systems. */
export const GET = route(async (req: Request) => {
  const actor = await requireActor(req);
  const u = new URL(req.url).searchParams;
  const to = isoDate.parse(u.get("to") ?? todayIST());
  const from = isoDate.parse(u.get("from") ?? addDays(to, -30));
  if (from > to || from < addDays(to, -365)) throw badRequest("Choose a date range of up to 366 days");
  const rows = await getDb()
    .select({
      code: centres.code,
      centre: centres.name,
      date: dailyRecords.recordDate,
      attendance: dailyRecords.attendance,
      hotMeals: dailyRecords.hotMeals,
      thr: dailyRecords.thrDistributed,
      version: dailyRecords.version,
      review: dailyRecords.reviewStatus,
      worker: users.name,
    })
    .from(dailyRecords)
    .innerJoin(centres, eq(centres.id, dailyRecords.centreId))
    .innerJoin(users, eq(users.id, dailyRecords.workerId))
    .where(and(inArray(dailyRecords.centreId, actor.centreIds), actor.role === "worker" ? eq(dailyRecords.workerId, actor.id) : undefined, gte(dailyRecords.recordDate, from), lte(dailyRecords.recordDate, to)))
    .orderBy(asc(centres.code), asc(dailyRecords.recordDate));
  const header = ["Centre code", "Centre", "Date", "Attendance", "Hot meals", "Take-home ration packets", "Version", "Review status", "Recorded by"];
  const lines = [
    "# Bol Sakhi export - SYNTHETIC DEMO DATA. Enter into the official reporting system manually.",
    header.map(csvCell).join(","),
    ...rows.map((r) => [r.code, r.centre, r.date, r.attendance, r.hotMeals, r.thr ?? "", r.version, r.review, r.worker].map(csvCell).join(",")),
  ];
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="bol-sakhi-daily-${from}-to-${to}.csv"`,
      "cache-control": "private, no-store",
    },
  });
});
