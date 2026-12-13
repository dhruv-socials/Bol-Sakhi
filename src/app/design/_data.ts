/* Synthetic demo content for the styleguide. All people and places are fictional. */
import type { BeneficiaryCandidate } from "@/lib/domain/types";
import type { BeneficiaryView, RecordView, TaskView, VisitEntry } from "@/components/types";
import type { EvidenceField } from "@/components/voice/EvidenceTranscript";

export const TODAY = "2026-12-13";

export const tasks: TaskView[] = [
  { id: "t1", type: "home_visit", status: "assigned", priority: "urgent", dueDate: "2026-12-12", beneficiaryName: "Meena K.", beneficiaryDisplayId: "BS-AWC12-0042", instructions: "Weigh the baby. Ask if the take-home ration was received.", assignedByName: "Kavitha R." },
  { id: "t2", type: "follow_up", status: "in_progress", priority: "soon", dueDate: TODAY, beneficiaryName: "Lakshmi D.", beneficiaryDisplayId: "BS-AWC12-0017" },
  { id: "t3", type: "daily_record", status: "assigned", priority: "routine", dueDate: TODAY },
  { id: "t4", type: "verification", status: "assigned", priority: "routine", dueDate: "2026-12-15", beneficiaryName: "Anita P.", beneficiaryDisplayId: "BS-AWC12-0031" },
  { id: "t5", type: "home_visit", status: "completed", priority: "routine", dueDate: "2026-12-11", beneficiaryName: "Sunita B.", beneficiaryDisplayId: "BS-AWC12-0008" },
];

export const beneficiaries: BeneficiaryView[] = [
  { id: "b1", displayId: "BS-AWC12-0042", name: "Meena K.", category: "child", ageMonths: 14, guardianName: "Radha K.", lastVisit: "2026-11-29", flag: "Follow-up due" },
  { id: "b2", displayId: "BS-AWC12-0043", name: "Meena S.", category: "child", ageMonths: 31, guardianName: "Gita S.", lastVisit: "2026-12-02" },
  { id: "b3", displayId: "BS-AWC12-0017", name: "Lakshmi D.", category: "pregnant", guardianName: "Ravi D.", lastVisit: "2026-12-05" },
  { id: "b4", displayId: "BS-AWC12-0031", name: "Anita P.", category: "lactating", lastVisit: "2026-11-20" },
  { id: "b5", displayId: "BS-AWC12-0008", name: "Sunita B.", category: "child", ageMonths: 8, guardianName: "Pooja B.", lastVisit: "2026-12-11" },
];

export const candidates: BeneficiaryCandidate[] = [
  { id: "b1", displayId: "BS-AWC12-0042", name: "Meena K.", category: "child", ageMonths: 14, guardianName: "Radha K." },
  { id: "b2", displayId: "BS-AWC12-0043", name: "Meena S.", category: "child", ageMonths: 31, guardianName: "Gita S." },
  { id: "b6", displayId: "BS-AWC12-0058", name: "Meena Devi", category: "pregnant", guardianName: "Suresh" },
];

export const visits: VisitEntry[] = [
  { id: "v3", visitDate: "2026-12-13", weightKg: 8.9, observations: ["fever"], sync: "pending", workerName: "Priya S." },
  { id: "v2", visitDate: "2026-11-29", weightKg: 9.3, workerName: "Priya S." },
  { id: "v1", visitDate: "2026-11-14", weightKg: 9.1, notes: "Mother says child eats well.", workerName: "Priya S." },
];

export const records: RecordView[] = [
  { id: "r1", kind: "daily_record", title: "Daily record", summary: "Attendance 28, hot meals 26, take-home ration 12", date: TODAY, version: 1, sync: "pending", review: "pending" },
  { id: "r2", kind: "home_visit", title: "Meena K.", summary: "8.9 kg, fever", date: TODAY, version: 1, sync: "failed", review: "pending" },
  { id: "r3", kind: "daily_record", title: "Daily record", summary: "Attendance 25, hot meals 25, take-home ration 0", date: "2026-12-12", version: 2, sync: "synced", review: "reviewed", feedback: { from: "Kavitha R.", text: "Thanks for correcting the meal count.", at: "2026-12-12" } },
  { id: "r4", kind: "home_visit", title: "Lakshmi D.", summary: "Check-up missed", date: "2026-12-05", version: 1, sync: "synced", review: "clarification_requested", feedback: { from: "Kavitha R.", text: "Which week was the check-up due? Please add it.", at: "2026-12-06" } },
];

/** Code-mixed Hindi transcript with evidence offsets computed from substrings. */
export const transcriptHi = "आज 28 बच्चे आए थे, hot meal 26 को मिला, और THR के 12 packet बाँटे";

function span(t: string, s: string) {
  const start = t.indexOf(s);
  return { start, end: start + s.length };
}

export const fieldsHi: EvidenceField[] = [
  { key: "attendance", label: "Attendance", value: "28", evidence: [span(transcriptHi, "28 बच्चे आए")], confidence: 0.95 },
  { key: "hotMeals", label: "Hot meals", value: "26", evidence: [span(transcriptHi, "hot meal 26")], confidence: 0.92 },
  { key: "thrDistributed", label: "Take-home ration", value: "12", evidence: [span(transcriptHi, "12 packet बाँटे")], confidence: 0.64 },
];

export const transcriptVisit = "Meena ka weight 8.9 kilo hai, do din se bukhar hai, khana thoda kam kha rahi hai";
export const fieldsVisit: EvidenceField[] = [
  { key: "beneficiaryName", label: "Name", value: "Meena K.", evidence: [span(transcriptVisit, "Meena")], confidence: 0.6 },
  { key: "weightKg", label: "Weight", value: "8.9 kg", evidence: [span(transcriptVisit, "weight 8.9 kilo")], confidence: 0.97 },
  { key: "fever", label: "Fever", value: "Yes", evidence: [span(transcriptVisit, "bukhar hai")], confidence: 0.9 },
  { key: "not_eating", label: "Eating less", value: "Yes", evidence: [span(transcriptVisit, "khana thoda kam kha rahi")], confidence: 0.75 },
];

export const trend = [
  { date: "2026-11-15", visits: 18, records: 22, concerns: 3 },
  { date: "2026-11-22", visits: 21, records: 24, concerns: 5 },
  { date: "2026-11-29", visits: 19, records: 25, concerns: 2 },
  { date: "2026-12-06", visits: 26, records: 27, concerns: 4 },
  { date: "2026-12-13", visits: 31, records: 28, concerns: 6 },
];

export const workers = [
  { id: "w1", name: "Priya S.", centreName: "AWC-12 Rampur", openTasks: 9, overdue: 2, completedThisWeek: 14, pendingReview: 4, lastActive: "20 min ago" },
  { id: "w2", name: "Lakshmi N.", centreName: "AWC-07 Kalyanpur", openTasks: 13, overdue: 4, completedThisWeek: 8, pendingReview: 6, lastActive: "2 h ago" },
  { id: "w3", name: "Revathi M.", centreName: "AWC-03 Tirupur", openTasks: 4, overdue: 0, completedThisWeek: 11, pendingReview: 1, lastActive: "yesterday" },
  { id: "w4", name: "Sravani K.", centreName: "AWC-19 Nellore", openTasks: 7, overdue: 1, completedThisWeek: 9, pendingReview: 0, lastActive: "5 h ago" },
];
