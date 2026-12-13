import { expect } from "vitest";
import type { BeneficiaryCandidate, ExtractionResult, FlowDeps } from "@/lib/domain/types";
import { DEFAULT_LIMITS } from "@/lib/domain/validate";

export const TODAY = "2026-12-13";

export function values(r: ExtractionResult): Record<string, unknown> {
  return Object.fromEntries(Object.entries(r.fields).map(([k, v]) => [k, v?.value]));
}

/** Every evidence span must slice back to its text in the ORIGINAL transcript. */
export function expectEvidenceValid(r: ExtractionResult) {
  for (const [k, f] of Object.entries(r.fields)) {
    expect(f!.evidence.length, `field ${k} has evidence`).toBeGreaterThan(0);
    for (const e of f!.evidence) expect(r.transcript.slice(e.start, e.end), k).toBe(e.text);
  }
  for (const o of r.observations) expect(r.transcript.slice(o.evidence.start, o.evidence.end)).toBe(o.evidence.text);
  for (const n of r.unassignedNumbers) expect(r.transcript.slice(n.evidence.start, n.evidence.end)).toBe(n.evidence.text);
}

export const PRIYAS: BeneficiaryCandidate[] = [
  { id: "b-ps", displayId: "BS-AWC12-0041", name: "Priya S", aliases: ["प्रिया एस"], category: "child", ageMonths: 36, guardianName: "Sunita" },
  { id: "b-pr", displayId: "BS-AWC12-0042", name: "Priya R", aliases: ["प्रिया आर"], category: "child", ageMonths: 48, guardianName: "Rekha" },
];
export const CANDIDATES: BeneficiaryCandidate[] = [
  ...PRIYAS,
  { id: "b-an", displayId: "BS-AWC12-0007", name: "Anjali Verma", aliases: ["अंजलि"], category: "pregnant", guardianName: "Ramesh" },
  { id: "b-ka", displayId: "BS-AWC12-0011", name: "Kavitha", aliases: ["கவிதா", "కవిత"], category: "child", ageMonths: 20, guardianName: "Meena" },
  { id: "b-la", displayId: "BS-AWC12-0015", name: "Lakshmi", aliases: ["लक्ष्मी", "லட்சுமி", "లక్ష్మి"], category: "lactating" },
];

export function makeDeps(candidates: BeneficiaryCandidate[] = CANDIDATES): FlowDeps {
  let i = 0;
  return {
    candidates,
    limits: DEFAULT_LIMITS,
    today: TODAY,
    newId: () => `draft-${++i}`,
    now: () => "2026-12-13T10:00:00.000Z",
  };
}
