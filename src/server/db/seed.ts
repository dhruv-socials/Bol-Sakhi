/**
 * Repeatable SYNTHETIC demonstration seed. Every person, centre and record here is fictional.
 * Running it wipes all application data and recreates the demo world relative to "today" (IST).
 */
import { sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import type { Db } from "./client";
import * as s from "./schema";
import { addDays, todayIST } from "@/lib/dates";

export const DEMO_PASSWORD = "sakhi-demo-2026";

export const DEMO_ACCOUNTS = [
  { id: "usr_sunita", name: "Sunita Devi", email: "sunita@demo.bolsakhi.in", role: "worker", lang: "hi", centre: "ctr_rampur" },
  { id: "usr_kavitha", name: "Kavitha Raman", email: "kavitha@demo.bolsakhi.in", role: "worker", lang: "ta", centre: "ctr_kovil" },
  { id: "usr_lakshmi", name: "Lakshmi Prasanna", email: "lakshmi@demo.bolsakhi.in", role: "worker", lang: "te", centre: "ctr_konda" },
  { id: "usr_asha", name: "Asha Verma", email: "asha@demo.bolsakhi.in", role: "worker", lang: "en", centre: "ctr_rampur" },
  { id: "usr_meena", name: "Meena Sharma", email: "meena@demo.bolsakhi.in", role: "supervisor", lang: "en", centre: null },
  { id: "usr_rekha", name: "Rekha Iyer", email: "rekha@demo.bolsakhi.in", role: "supervisor", lang: "en", centre: null },
  { id: "usr_anita", name: "Anita Gupta", email: "anita@demo.bolsakhi.in", role: "worker", lang: "hi", centre: "ctr_other" },
  { id: "usr_admin", name: "Block Admin (demo)", email: "admin@demo.bolsakhi.in", role: "admin", lang: "en", centre: null },
] as const;

const TABLES = [
  "provider_events", "user_preferences", "sync_ops", "audit_logs", "reviews", "concern_flags", "record_versions",
  "home_visits", "daily_records", "tasks", "beneficiary_assignments", "beneficiaries", "memberships", "centres",
  "blocks", "verifications", "accounts", "sessions", "users",
];

type Ben = {
  id: string;
  centre: string;
  name: string;
  aliases?: string[];
  category: "child" | "pregnant" | "lactating";
  ageMonths?: number;
  eddInDays?: number;
  guardian?: string;
  sex?: "female" | "male";
  worker: string;
};

/** Existing named demo children who are boys (everyone else seeded before the roster expansion is a girl). */
const BOYS = new Set(["ben_aarav", "ben_rohan", "ben_kabir", "ben_arun", "ben_ravi"]);

type Extra = [first: string, last: string, native: string, sex: "female" | "male"];

/**
 * A fuller synthetic roster (~20 people per demo worker): about 60% children aged
 * 6 months to 6 years, 25% pregnant and 15% lactating women. First names avoid the
 * scripted demo names (Priya, Meena, Sravani, Aarav, Sita, ...) so disambiguation
 * demos keep exactly the intended matches.
 */
const EXTRA: { centre: string; prefix: string; workers: string[]; children: Extra[]; pregnant: Extra[]; lactating: Extra[]; guardians: string[] }[] = [
  {
    centre: "ctr_rampur", prefix: "rmp", workers: ["usr_sunita", "usr_sunita", "usr_asha"],
    children: [
      ["Anjali", "Verma", "अंजलि", "female"], ["Vikas", "Yadav", "विकास", "male"], ["Sonu", "Prajapati", "सोनू", "male"],
      ["Khushi", "Maurya", "खुशी", "female"], ["Aditya", "Pal", "आदित्य", "male"], ["Muskan", "Khatoon", "मुस्कान", "female"],
      ["Ankit", "Saini", "अंकित", "male"], ["Tanvi", "Gupta", "तन्वी", "female"], ["Harsh", "Chauhan", "हर्ष", "male"],
      ["Pinki", "Kumari", "पिंकी", "female"], ["Rahul", "Nishad", "राहुल", "male"], ["Shreya", "Tiwari", "श्रेया", "female"],
      ["Ayaan", "Ansari", "अयान", "male"],
    ],
    pregnant: [["Usha", "Devi", "उषा", "female"], ["Mamta", "Rajput", "ममता", "female"], ["Nisha", "Patel", "निशा", "female"], ["Rinki", "Sahu", "रिंकी", "female"]],
    lactating: [["Sapna", "Kushwaha", "सपना", "female"], ["Lalita", "Bind", "ललिता", "female"], ["Sarita", "Jatav", "सरिता", "female"]],
    guardians: ["Kamla", "Suman", "Rani", "Shanti", "Bharti", "Reena", "Poonam", "Asma", "Kusum", "Manju", "Sushila", "Farida", "Lata"],
  },
  {
    centre: "ctr_kovil", prefix: "kvl", workers: ["usr_kavitha"],
    children: [
      ["Karthik", "Selvan", "கார்த்திக்", "male"], ["Nila", "Murugan", "நிலா", "female"], ["Harini", "Ganesh", "ஹரிணி", "female"],
      ["Surya", "Pandian", "சூர்யா", "male"], ["Yazhini", "Raja", "யாழினி", "female"], ["Dinesh", "Kumar", "தினேஷ்", "male"],
      ["Abinaya", "Senthil", "அபிநயா", "female"], ["Vetri", "Maran", "வெற்றி", "male"], ["Thamarai", "Selvi", "தாமரை", "female"],
    ],
    pregnant: [["Revathi", "Anand", "ரேவதி", "female"], ["Malathi", "Kannan", "மாலதி", "female"], ["Jothi", "Prakash", "ஜோதி", "female"]],
    lactating: [["Saranya", "Bala", "சரண்யா", "female"], ["Gowri", "Shankar", "கௌரி", "female"], ["Ponni", "Arasu", "பொன்னி", "female"]],
    guardians: ["Lakshmi", "Muthu", "Valli", "Chitra", "Kala", "Amutha", "Sumathi", "Bhuvana", "Geetha"],
  },
  {
    centre: "ctr_konda", prefix: "knd", workers: ["usr_lakshmi"],
    children: [
      ["Harika", "Naidu", "హారిక", "female"], ["Varun", "Goud", "వరుణ్", "male"], ["Sindhu", "Reddy", "సింధు", "female"],
      ["Akhil", "Varma", "అఖిల్", "male"], ["Deepika", "Chowdary", "దీపిక", "female"], ["Manoj", "Yadav", "మనోజ్", "male"],
      ["Keerthi", "Sagar", "కీర్తి", "female"], ["Nikhil", "Babu", "నిఖిల్", "male"], ["Pranathi", "Devi", "ప్రణతి", "female"],
    ],
    pregnant: [["Swapna", "Kumari", "స్వప్న", "female"], ["Madhavi", "Latha", "మాధవి", "female"], ["Jyothi", "Goud", "జ్యోతి", "female"]],
    lactating: [["Sirisha", "Ramesh", "శిరీష", "female"], ["Navya", "Sri", "నవ్య", "female"]],
    guardians: ["Rani", "Saroja", "Vijaya", "Kalyani", "Uma", "Sujatha", "Aruna", "Lavanya", "Radhika"],
  },
];

/** Deterministic ages (months) and due dates so the demo looks the same every reset. */
const CHILD_AGES = [8, 14, 19, 25, 31, 37, 43, 49, 55, 61, 67, 11, 28];
const EDD_DAYS = [25, 60, 95, 130];

function extraBeneficiaries(): Ben[] {
  const out: Ben[] = [];
  for (const g of EXTRA) {
    let i = 0;
    const worker = () => g.workers[i++ % g.workers.length];
    const id = (first: string) => `ben_${g.prefix}_${first.toLowerCase()}`;
    g.children.forEach(([first, last, native, sex], k) => out.push({
      id: id(first), centre: g.centre, name: `${first} ${last}`, aliases: [first, native], category: "child",
      ageMonths: CHILD_AGES[k % CHILD_AGES.length], guardian: g.guardians[k % g.guardians.length], sex, worker: worker(),
    }));
    g.pregnant.forEach(([first, last, native], k) => out.push({
      id: id(first), centre: g.centre, name: `${first} ${last}`, aliases: [first, native], category: "pregnant",
      eddInDays: EDD_DAYS[k % EDD_DAYS.length], sex: "female", worker: worker(),
    }));
    g.lactating.forEach(([first, last, native]) => out.push({
      id: id(first), centre: g.centre, name: `${first} ${last}`, aliases: [first, native], category: "lactating", sex: "female", worker: worker(),
    }));
  }
  return out;
}

export async function seed(db: Db) {
  await db.execute(sql.raw(`TRUNCATE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`));
  return insertDemoData(db);
}

/** Initialize a dedicated deployment database without replacing existing data. */
export async function seedIfEmpty(db: Db) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`lock table ${s.users} in share row exclusive mode`);
    const existing = await tx.select({ id: s.users.id }).from(s.users).limit(1);
    if (existing.length) return null;
    return insertDemoData(tx);
  });
}

async function insertDemoData(db: Pick<Db, "insert" | "update" | "execute">) {
  const today = todayIST();

  await db.insert(s.blocks).values([
    { id: "blk_north", name: "Saraswati Block (synthetic)", district: "Demo District", state: "Multi-state demo" },
    { id: "blk_east", name: "Godavari Block (synthetic)", district: "Demo District East", state: "Multi-state demo" },
  ]);
  await db.insert(s.centres).values([
    { id: "ctr_rampur", code: "AWC-12", name: "Rampur Anganwadi", village: "Rampur", blockId: "blk_north" },
    { id: "ctr_kovil", code: "AWC-07", name: "Kovilpatti Anganwadi", village: "Kovilpatti", blockId: "blk_north" },
    { id: "ctr_konda", code: "AWC-21", name: "Kondapur Anganwadi", village: "Kondapur", blockId: "blk_north" },
    { id: "ctr_other", code: "AWC-30", name: "Bhimtal Anganwadi", village: "Bhimtal", blockId: "blk_east" },
  ]);

  const hash = await hashPassword(DEMO_PASSWORD);
  for (const a of DEMO_ACCOUNTS) {
    await db.insert(s.users).values({ id: a.id, name: a.name, email: a.email, emailVerified: true, role: a.role, preferredLang: a.lang });
    await db.insert(s.accounts).values({ id: `acc_${a.id}`, accountId: a.id, providerId: "credential", userId: a.id, password: hash });
    if (a.centre) await db.insert(s.memberships).values({ id: `mem_${a.id}`, userId: a.id, centreId: a.centre, role: "worker" });
  }
  // Meena supervises the three north centres; Rekha supervises only the east centre (cross-centre denial demo).
  await db.insert(s.memberships).values([
    { id: "mem_meena_1", userId: "usr_meena", centreId: "ctr_rampur", role: "supervisor" },
    { id: "mem_meena_2", userId: "usr_meena", centreId: "ctr_kovil", role: "supervisor" },
    { id: "mem_meena_3", userId: "usr_meena", centreId: "ctr_konda", role: "supervisor" },
    { id: "mem_rekha_1", userId: "usr_rekha", centreId: "ctr_other", role: "supervisor" },
  ]);

  const bens: Ben[] = [
    // AWC-12 Rampur (Hindi) has two children named Priya for the disambiguation demo.
    { id: "ben_priya_s", centre: "ctr_rampur", name: "Priya S.", aliases: ["Priya", "प्रिया"], category: "child", ageMonths: 38, guardian: "Savita", worker: "usr_sunita" },
    { id: "ben_priya_r", centre: "ctr_rampur", name: "Priya R.", aliases: ["Priya", "प्रिया"], category: "child", ageMonths: 50, guardian: "Rukmini", worker: "usr_sunita" },
    { id: "ben_aarav", centre: "ctr_rampur", name: "Aarav Kumar", aliases: ["Aarav", "आरव"], category: "child", ageMonths: 22, guardian: "Pooja", worker: "usr_sunita" },
    { id: "ben_radha", centre: "ctr_rampur", name: "Radha Kumari", aliases: ["Radha", "राधा"], category: "pregnant", eddInDays: 70, worker: "usr_sunita" },
    { id: "ben_geeta", centre: "ctr_rampur", name: "Geeta Yadav", aliases: ["Geeta", "गीता"], category: "lactating", guardian: undefined, worker: "usr_sunita" },
    { id: "ben_rohan", centre: "ctr_rampur", name: "Rohan Singh", aliases: ["Rohan", "रोहन"], category: "child", ageMonths: 30, guardian: "Kiran", worker: "usr_sunita" },
    { id: "ben_neha", centre: "ctr_rampur", name: "Neha Bano", aliases: ["Neha", "नेहा"], category: "pregnant", eddInDays: 120, worker: "usr_asha" },
    { id: "ben_kabir", centre: "ctr_rampur", name: "Kabir Ali", aliases: ["Kabir", "कबीर"], category: "child", ageMonths: 44, guardian: "Shabana", worker: "usr_asha" },
    { id: "ben_sita", centre: "ctr_rampur", name: "Sita Devi", aliases: ["Sita", "सीता"], category: "pregnant", eddInDays: 40, worker: "usr_sunita" },
    // AWC-07 Kovilpatti (Tamil) has two Meenas.
    { id: "ben_meena_k", centre: "ctr_kovil", name: "Meena K.", aliases: ["Meena", "மீனா"], category: "child", ageMonths: 36, guardian: "Selvi", worker: "usr_kavitha" },
    { id: "ben_meena_s", centre: "ctr_kovil", name: "Meena S.", aliases: ["Meena", "மீனா"], category: "child", ageMonths: 47, guardian: "Shanthi", worker: "usr_kavitha" },
    { id: "ben_arun", centre: "ctr_kovil", name: "Arun Kumar", aliases: ["Arun", "அருண்"], category: "child", ageMonths: 26, guardian: "Malar", worker: "usr_kavitha" },
    { id: "ben_divya", centre: "ctr_kovil", name: "Divya Murugan", aliases: ["Divya", "திவ்யா"], category: "pregnant", eddInDays: 55, worker: "usr_kavitha" },
    { id: "ben_vani", centre: "ctr_kovil", name: "Vani Selvam", aliases: ["Vani", "வாணி"], category: "lactating", worker: "usr_kavitha" },
    // AWC-21 Kondapur (Telugu) has two Sravanis.
    { id: "ben_sravani_k", centre: "ctr_konda", name: "Sravani K.", aliases: ["Sravani", "శ్రావణి"], category: "child", ageMonths: 34, guardian: "Padma", worker: "usr_lakshmi" },
    { id: "ben_sravani_m", centre: "ctr_konda", name: "Sravani M.", aliases: ["Sravani", "శ్రావణి"], category: "child", ageMonths: 52, guardian: "Mounika", worker: "usr_lakshmi" },
    { id: "ben_ravi", centre: "ctr_konda", name: "Ravi Teja", aliases: ["Ravi", "రవి"], category: "child", ageMonths: 20, guardian: "Swathi", worker: "usr_lakshmi" },
    { id: "ben_anusha", centre: "ctr_konda", name: "Anusha Reddy", aliases: ["Anusha", "అనూష"], category: "pregnant", eddInDays: 90, worker: "usr_lakshmi" },
    { id: "ben_bhavani", centre: "ctr_konda", name: "Bhavani Rao", aliases: ["Bhavani", "భవాని"], category: "lactating", worker: "usr_lakshmi" },
    // AWC-30 is in the other block. Meena and the north workers must never see it.
    { id: "ben_pooja_x", centre: "ctr_other", name: "Pooja Rawat", aliases: ["Pooja"], category: "child", ageMonths: 29, guardian: "Kamla", worker: "usr_anita" },
    { id: "ben_priya_x", centre: "ctr_other", name: "Priya Negi", aliases: ["Priya"], category: "child", ageMonths: 41, guardian: "Hema", worker: "usr_anita" },
  ];

  bens.push(...extraBeneficiaries());

  const centreCodes: Record<string, string> = { ctr_rampur: "AWC12", ctr_kovil: "AWC07", ctr_konda: "AWC21", ctr_other: "AWC30" };
  const counters: Record<string, number> = {};
  for (const b of bens) {
    counters[b.centre] = (counters[b.centre] ?? 0) + 1;
    const dob = b.ageMonths != null ? addDays(today, -Math.round(b.ageMonths * 30.44)) : null;
    await db.insert(s.beneficiaries).values({
      id: b.id,
      displayId: `BS-${centreCodes[b.centre]}-${String(counters[b.centre]).padStart(4, "0")}`,
      centreId: b.centre,
      name: b.name,
      aliases: b.aliases ?? [],
      category: b.category,
      dateOfBirth: dob,
      expectedDeliveryDate: b.eddInDays != null ? addDays(today, b.eddInDays) : null,
      guardianName: b.guardian ?? null,
      sex: b.category === "child" ? (b.sex ?? (BOYS.has(b.id) ? "male" : "female")) : "female",
      createdBy: "usr_meena",
    });
    await db.insert(s.beneficiaryAssignments).values({
      id: `asg_${b.id}`,
      beneficiaryId: b.id,
      workerId: b.worker,
      assignedBy: b.centre === "ctr_other" ? "usr_rekha" : "usr_meena",
      reason: "initial assignment",
      startedAt: new Date(`${addDays(today, -120)}T04:30:00Z`),
    });
  }

  // Daily records for the past three weeks, with a few gaps. Today stays empty for the live demo.
  // Rampur days 14 to 16 stay empty because the end-to-end tests record those dates.
  const daily: (typeof s.dailyRecords.$inferInsert)[] = [];
  const workerOf: Record<string, string> = { ctr_rampur: "usr_sunita", ctr_kovil: "usr_kavitha", ctr_konda: "usr_lakshmi", ctr_other: "usr_anita" };
  for (const centre of Object.keys(workerOf)) {
    for (let d = 21; d >= 1; d--) {
      if ((centre === "ctr_konda" && d % 5 === 0) || (centre === "ctr_kovil" && d === 3)) continue;
      if (centre === "ctr_rampur" && d >= 14 && d <= 16) continue;
      const attendance = 22 + ((d * 7 + centre.length) % 9);
      const hotMeals = attendance - (d % 3);
      daily.push({
        id: `day_${centre}_${d}`,
        centreId: centre,
        workerId: workerOf[centre],
        recordDate: addDays(today, -d),
        attendance,
        hotMeals,
        thrDistributed: d % 7 === 0 ? 14 : null,
        reviewStatus: d > 2 ? "reviewed" : "pending",
        clientOpId: `seed-day-${centre}-${d}`,
      });
    }
  }
  await db.insert(s.dailyRecords).values(daily);
  await db.insert(s.recordVersions).values(
    daily.map((r) => ({
      id: `ver_${r.id}`,
      recordType: "daily_record",
      recordId: r.id!,
      version: 1,
      data: { date: r.recordDate, attendance: r.attendance, hotMeals: r.hotMeals, thrDistributed: r.thrDistributed ?? null },
      changedBy: r.workerId,
      reason: "created",
    })),
  );

  // Historical home visits. Priya R.'s last weight (14.2 kg) lets a new lower reading raise a
  // non-diagnostic "weight decreased since last visit" flag for supervisor review.
  const visits: (typeof s.homeVisits.$inferInsert)[] = [
    { id: "vis_priya_r_1", centreId: "ctr_rampur", workerId: "usr_sunita", beneficiaryId: "ben_priya_r", visitDate: addDays(today, -62), weightKg: 13.9, observations: [], reviewStatus: "reviewed", clientOpId: "seed-vis-1" },
    { id: "vis_priya_r_2", centreId: "ctr_rampur", workerId: "usr_sunita", beneficiaryId: "ben_priya_r", visitDate: addDays(today, -31), weightKg: 14.2, observations: [], reviewStatus: "reviewed", clientOpId: "seed-vis-2" },
    { id: "vis_priya_s_1", centreId: "ctr_rampur", workerId: "usr_sunita", beneficiaryId: "ben_priya_s", visitDate: addDays(today, -28), weightKg: 12.6, observations: [], reviewStatus: "reviewed", clientOpId: "seed-vis-3" },
    { id: "vis_aarav_1", centreId: "ctr_rampur", workerId: "usr_sunita", beneficiaryId: "ben_aarav", visitDate: addDays(today, -6), weightKg: 10.4, observations: [{ code: "cough", negated: false, evidence: { start: 25, end: 31, text: "khansi" } }, { code: "fever", negated: true, evidence: { start: 0, end: 18, text: "bukhar nahi hai" } }], notes: "Mother says cough for 3 days", reviewStatus: "pending", clientOpId: "seed-vis-4", evidence: { transcripts: [{ text: "bukhar nahi hai, par khansi hai teen din se, wajan 10.4 kilo", at: new Date().toISOString(), method: "deterministic" }], fields: {} } },
    { id: "vis_meena_k_1", centreId: "ctr_kovil", workerId: "usr_kavitha", beneficiaryId: "ben_meena_k", visitDate: addDays(today, -20), weightKg: 12.1, observations: [], reviewStatus: "reviewed", clientOpId: "seed-vis-5" },
    { id: "vis_sravani_m_1", centreId: "ctr_konda", workerId: "usr_lakshmi", beneficiaryId: "ben_sravani_m", visitDate: addDays(today, -15), weightKg: 15.0, observations: [], reviewStatus: "reviewed", clientOpId: "seed-vis-6" },
    { id: "vis_divya_1", centreId: "ctr_kovil", workerId: "usr_kavitha", beneficiaryId: "ben_divya", visitDate: addDays(today, -9), weightKg: 58.5, observations: [{ code: "swelling", negated: false }], notes: "Feet swelling reported by worker", reviewStatus: "pending", clientOpId: "seed-vis-7" },
  ];
  // Growth and antenatal visits for the wider roster: two readings a month apart, gaining weight.
  for (const [k, b] of bens.filter((x) => x.id.startsWith("ben_rmp_") || x.id.startsWith("ben_kvl_") || x.id.startsWith("ben_knd_")).entries()) {
    if (b.category === "lactating" || k % 3 === 2) continue;
    const base = b.category === "child" ? Math.round((4 + Math.min(b.ageMonths ?? 12, 60) * 0.2) * 10) / 10 : 52 + (k % 9);
    const worker = b.worker;
    [[-40 - (k % 6), 0], [-12 - (k % 5), b.category === "child" ? 0.3 : 1.2]].forEach(([days, gain], n) => {
      visits.push({
        id: `vis_${b.id.slice(4)}_${n + 1}`, centreId: b.centre, workerId: worker, beneficiaryId: b.id,
        visitDate: addDays(today, days), weightKg: Math.round((base + gain) * 10) / 10, observations: [],
        reviewStatus: n === 0 || k % 4 ? "reviewed" : "pending", clientOpId: `seed-vis-${b.id}-${n + 1}`,
      });
    });
  }
  await db.insert(s.homeVisits).values(visits);
  await db.insert(s.recordVersions).values(
    visits.map((v) => ({
      id: `ver_${v.id}`,
      recordType: "home_visit",
      recordId: v.id!,
      version: 1,
      data: { beneficiaryId: v.beneficiaryId, visitDate: v.visitDate, weightKg: v.weightKg ?? null, observations: v.observations ?? [], notes: v.notes ?? null },
      changedBy: v.workerId,
      reason: "created",
    })),
  );
  await db.insert(s.concernFlags).values([
    { id: "flag_aarav", centreId: "ctr_rampur", beneficiaryId: "ben_aarav", recordType: "home_visit", recordId: "vis_aarav_1", recordVersion: 1, kind: "worker_reported", detail: { observations: ["cough"] } },
    { id: "flag_divya", centreId: "ctr_kovil", beneficiaryId: "ben_divya", recordType: "home_visit", recordId: "vis_divya_1", recordVersion: 1, kind: "worker_reported", detail: { observations: ["swelling"] } },
  ]);

  // Tasks assigned by supervisors.
  const t = (o: Partial<typeof s.tasks.$inferInsert> & Pick<typeof s.tasks.$inferInsert, "id" | "type" | "assigneeId" | "centreId" | "dueDate">) => ({
    createdBy: o.centreId === "ctr_other" ? "usr_rekha" : "usr_meena",
    priority: "routine" as const,
    status: "assigned" as const,
    ...o,
  });
  await db.insert(s.tasks).values([
    t({ id: "tsk_priya_r", type: "home_visit", assigneeId: "usr_sunita", centreId: "ctr_rampur", beneficiaryId: "ben_priya_r", dueDate: today, priority: "soon", instructions: "Monthly growth check. Record weight." }),
    t({ id: "tsk_sita", type: "home_visit", assigneeId: "usr_sunita", centreId: "ctr_rampur", beneficiaryId: "ben_sita", dueDate: today, instructions: "Check that the take-home ration reached her this week." }),
    t({ id: "tsk_aarav_fu", type: "follow_up", assigneeId: "usr_sunita", centreId: "ctr_rampur", beneficiaryId: "ben_aarav", dueDate: addDays(today, -1), priority: "soon", instructions: "Follow up on the cough reported last week." }),
    t({ id: "tsk_rohan_ver", type: "verification", assigneeId: "usr_sunita", centreId: "ctr_rampur", beneficiaryId: "ben_rohan", dueDate: addDays(today, 2), instructions: "Confirm date of birth with the family." }),
    t({ id: "tsk_meena_s", type: "home_visit", assigneeId: "usr_kavitha", centreId: "ctr_kovil", beneficiaryId: "ben_meena_s", dueDate: today, instructions: "Growth check." }),
    t({ id: "tsk_divya_fu", type: "follow_up", assigneeId: "usr_kavitha", centreId: "ctr_kovil", beneficiaryId: "ben_divya", dueDate: addDays(today, 1), priority: "urgent", instructions: "Worker reported swelling. Make sure she attends the next antenatal check-up." }),
    t({ id: "tsk_sravani_k", type: "home_visit", assigneeId: "usr_lakshmi", centreId: "ctr_konda", beneficiaryId: "ben_sravani_k", dueDate: today, instructions: "Growth check." }),
    t({ id: "tsk_anusha", type: "home_visit", assigneeId: "usr_lakshmi", centreId: "ctr_konda", beneficiaryId: "ben_anusha", dueDate: addDays(today, -2), instructions: "Pregnancy home visit." }),
    t({ id: "tsk_pooja_x", type: "home_visit", assigneeId: "usr_anita", centreId: "ctr_other", beneficiaryId: "ben_pooja_x", dueDate: today }),
    // Wider roster: each demo worker has a daily-register task, overdue / today / upcoming visits and a clarification.
    t({ id: "tsk_daily_sunita", type: "daily_record", assigneeId: "usr_sunita", centreId: "ctr_rampur", dueDate: today, instructions: "Submit today's attendance, hot meals and take-home ration." }),
    t({ id: "tsk_usha", type: "home_visit", assigneeId: "usr_sunita", centreId: "ctr_rampur", beneficiaryId: "ben_rmp_usha", dueDate: addDays(today, -3), priority: "urgent", instructions: "Antenatal visit: due date is close. Check she has registered for delivery." }),
    t({ id: "tsk_anjali", type: "home_visit", assigneeId: "usr_sunita", centreId: "ctr_rampur", beneficiaryId: "ben_rmp_anjali", dueDate: addDays(today, 3), instructions: "Monthly growth check." }),
    t({ id: "tsk_clar_sunita", type: "record_clarification", assigneeId: "usr_sunita", centreId: "ctr_rampur", dueDate: addDays(today, 1), priority: "soon", instructions: "Hot meals on this day look lower than attendance. Please check the register and correct the record if needed.", parentReviewId: "rev_clar_sunita" }),
    t({ id: "tsk_asha_visit", type: "home_visit", assigneeId: "usr_asha", centreId: "ctr_rampur", beneficiaryId: "ben_neha", dueDate: today, instructions: "Antenatal home visit." }),
    t({ id: "tsk_asha_fu", type: "follow_up", assigneeId: "usr_asha", centreId: "ctr_rampur", beneficiaryId: "ben_kabir", dueDate: addDays(today, 2), instructions: "Check that he is eating the hot meal." }),
    t({ id: "tsk_daily_kavitha", type: "daily_record", assigneeId: "usr_kavitha", centreId: "ctr_kovil", dueDate: today, instructions: "Submit today's attendance, hot meals and take-home ration." }),
    t({ id: "tsk_revathi", type: "home_visit", assigneeId: "usr_kavitha", centreId: "ctr_kovil", beneficiaryId: "ben_kvl_revathi", dueDate: addDays(today, -2), priority: "soon", instructions: "Antenatal home visit." }),
    t({ id: "tsk_karthik_ver", type: "verification", assigneeId: "usr_kavitha", centreId: "ctr_kovil", beneficiaryId: "ben_kvl_karthik", dueDate: addDays(today, 4), instructions: "Confirm date of birth with the family." }),
    t({ id: "tsk_daily_lakshmi", type: "daily_record", assigneeId: "usr_lakshmi", centreId: "ctr_konda", dueDate: today, instructions: "Submit today's attendance, hot meals and take-home ration." }),
    t({ id: "tsk_swapna", type: "home_visit", assigneeId: "usr_lakshmi", centreId: "ctr_konda", beneficiaryId: "ben_knd_swapna", dueDate: today, priority: "soon", instructions: "Antenatal home visit." }),
    t({ id: "tsk_varun_fu", type: "follow_up", assigneeId: "usr_lakshmi", centreId: "ctr_konda", beneficiaryId: "ben_knd_varun", dueDate: addDays(today, 2), instructions: "Follow up on low appetite reported last month." }),
    t({ id: "tsk_done_1", type: "home_visit", assigneeId: "usr_sunita", centreId: "ctr_rampur", beneficiaryId: "ben_priya_s", dueDate: addDays(today, -28), status: "reviewed", completedRecordType: "home_visit", completedRecordId: "vis_priya_s_1", completedAt: new Date(`${addDays(today, -28)}T06:00:00Z`) }),
  ]);
  await db.update(s.homeVisits).set({ taskId: "tsk_done_1" }).where(sql`${s.homeVisits.id} = 'vis_priya_s_1'`);

  await db.insert(s.reviews).values({
    id: "rev_1",
    recordType: "home_visit",
    recordId: "vis_priya_s_1",
    recordVersion: 1,
    supervisorId: "usr_meena",
    workerId: "usr_sunita",
    action: "feedback",
    feedback: "Good visit. Please note the mother's phone number next time so we can remind her about the camp.",
  });
  await db.insert(s.reviews).values({
    id: "rev_clar_sunita",
    recordType: "daily_record",
    recordId: "day_ctr_rampur_2",
    recordVersion: 1,
    supervisorId: "usr_meena",
    workerId: "usr_sunita",
    action: "follow_up_assigned",
    feedback: "Hot meals look lower than attendance. Please check the register.",
    followUpTaskId: "tsk_clar_sunita",
  });

  for (const a of DEMO_ACCOUNTS) {
    await db.insert(s.userPreferences).values({ userId: a.id, responseLang: a.lang });
  }
  return { accounts: DEMO_ACCOUNTS.length, beneficiaries: bens.length, dailyRecords: daily.length, visits: visits.length };
}
