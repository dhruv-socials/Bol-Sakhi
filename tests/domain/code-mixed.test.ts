/**
 * Code-switching: workers mix English words into Hindi, Tamil and Telugu (and the reverse),
 * in native script or romanised. Records, visits, registration and app commands must all work.
 */
import { describe, expect, it } from "vitest";
import { extract, parseCommand, type Lang } from "@/lib/domain";
import { CANDIDATES, TODAY } from "./helpers";

const fields = (text: string, lang: Lang, draftKind?: "daily_record" | "home_visit" | "register_beneficiary") => {
  const ex = extract(text, { lang, today: TODAY, draftKind });
  return { values: Object.fromEntries(Object.entries(ex.fields).map(([k, f]) => [k, f?.value])), ex };
};

describe("daily register, code-mixed", () => {
  it.each<[string, Lang]>([
    ["aaj 28 bachche aaye, 25 ko hot meal diya, 30 THR packets", "hi"],
    ["today 28 bachche present the, 25 ko garam khana, 30 ration packet", "hi"],
    ["आज 28 बच्चे आए, hot meal 25, ration 30 packet", "hi"],
    ["आज attendance 28, गरम खाना 25, THR 30", "hi"],
    ["இன்று attendance 28, hot meals 25, ரேஷன் 30", "ta"],
    ["இன்று 28 குழந்தைகள் வந்தாங்க, meals 25, ration packets 30", "ta"],
    ["ఈరోజు attendance 28, meals 25, THR 30", "te"],
    ["ఈరోజు 28 మంది పిల్లలు వచ్చారు, hot meals 25, రేషన్ 30", "te"],
  ])("%s", (said, lang) => {
    expect(fields(said, lang, "daily_record").values).toMatchObject({ attendance: 28, hotMeals: 25, thrDistributed: 30 });
  });
});

describe("home visit, code-mixed", () => {
  it.each<[string, Lang]>([
    ["Priya ke ghar gayi, weight 10.5 kilo, fever nahi hai", "hi"],
    ["प्रिया के घर गई, weight 10.5 kg, cough है", "hi"],
  ])("%s", (said, lang) => {
    const { values } = fields(said, lang, "home_visit");
    expect(values.weightKg).toBe(10.5);
    expect(String(values.beneficiaryName ?? "")).toMatch(/priya|प्रिया/i);
  });
  it("negated symptom in Hinglish ('fever nahi hai') is not reported as fever", () => {
    const { ex } = fields("weight 10.5 kilo, fever nahi hai", "hi", "home_visit");
    expect(ex.observations.find((o) => o.code === "fever")?.negated ?? true).toBe(true);
  });
});

describe("registration, code-mixed", () => {
  it.each<[string, Lang, Record<string, unknown>]>([
    ["new registration Ravi, 2 saal ka ladka, mother Kamla", "hi", { name: "Ravi", category: "child", sex: "male", ageMonths: 24, guardianName: "Kamla" }],
    ["naya registration Meera, pregnant hai, 24 years, husband Suresh", "hi", { name: "Meera", category: "pregnant", ageMonths: 288, guardianName: "Suresh" }],
  ])("%s", (said, lang, expected) => {
    expect(fields(said, lang, "register_beneficiary").values).toMatchObject(expected);
  });
});

describe("app commands, code-mixed", () => {
  const ctx = (lang: Lang) => ({ lang, today: TODAY, candidates: CANDIDATES });
  it.each<[string, Lang, Record<string, unknown>]>([
    ["tasks dikhao", "hi", { kind: "go", to: "tasks" }],
    ["profile kholo", "hi", { kind: "go", to: "settings" }],
    ["Sakhi, records dikhao", "hi", { kind: "go", to: "records" }],
    ["सखी, tasks दिखाओ", "hi", { kind: "go", to: "tasks" }],
    ["home pe jao", "hi", { kind: "go", to: "home" }],
    ["daily record shuru karo", "hi", { kind: "start", draft: "daily_record" }],
    ["new registration karna hai", "hi", { kind: "start", draft: "register_beneficiary" }],
    ["bas, thank you", "hi", { kind: "sleep" }],
    ["records காட்டு", "ta", { kind: "go", to: "records" }],
    ["சகி tasks", "ta", { kind: "go", to: "tasks" }],
    ["records చూపించు", "te", { kind: "go", to: "records" }],
    ["సఖి tasks", "te", { kind: "go", to: "tasks" }],
  ])("%s", (said, lang, expected) => {
    expect(parseCommand(said, ctx(lang))).toMatchObject(expected);
  });
});

describe("real transcripts returned by the live recogniser (Sarvam, code-mixed)", () => {
  it.each<[string, Lang, Record<string, unknown>]>([
    ["आज 28 बच्चे आए, hot meal 25 को दिया और 30 THR packets दिए।", "hi", { attendance: 28, hotMeals: 25, thrDistributed: 30 }],
    ["இன்று attendance 28, hot meals 25, ration packets 30.", "ta", { attendance: 28, hotMeals: 25, thrDistributed: 30 }],
    ["ఈరోజు attendance 28, hot meals 25, ration 30 packets.", "te", { attendance: 28, hotMeals: 25, thrDistributed: 30 }],
  ])("%s", (said, lang, expected) => {
    expect(fields(said, lang, "daily_record").values).toMatchObject(expected);
  });
  it("प्रिया के घर गई। Weight 10.5 kg है। Fever नहीं है।", () => {
    const { values, ex } = fields("प्रिया के घर गई। Weight 10.5 kg है। Fever नहीं है।", "hi", "home_visit");
    expect(values.weightKg).toBe(10.5);
    expect(String(values.beneficiaryName)).toMatch(/प्रिया|priya/i);
    expect(ex.observations.find((o) => o.code === "fever")?.negated ?? true).toBe(true);
  });
});
