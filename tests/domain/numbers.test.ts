import { describe, expect, it } from "vitest";
import { parseNumber, parseNumbers, parseNumberWord } from "@/lib/domain/numbers";

describe("numbers: integers across scripts", () => {
  it.each([
    ["28", 28], ["२८", 28], ["௨௮", 28], ["౨౮", 28],
    ["twenty eight", 28], ["twenty-eight", 28], ["Twenty Six", 26], ["one hundred", 100], ["a hundred", 100], ["zero", 0], ["nineteen", 19],
    ["atthais", 28], ["athais", 28], ["chhabbis", 26], ["chabbis", 26], ["pachchis", 25], ["untis", 29], ["battis", 32], ["chalis", 40],
    ["pachas", 50], ["saath", 60], ["saat", 7], ["assi", 80], ["nabbe", 90], ["sau", 100], ["gyarah", 11], ["unnis", 19], ["bees", 20],
    ["अट्ठाईस", 28], ["छब्बीस", 26], ["पच्चीस", 25], ["बत्तीस", 32], ["उनतालीस", 39], ["इक्यावन", 51], ["निन्यानबे", 99], ["सौ", 100], ["पाँच", 5], ["पांच", 5],
    ["இருபத்தெட்டு", 28], ["இருபத்தாறு", 26], ["இருபத்தைந்து", 25], ["இருபது எட்டு", 28], ["முப்பத்திரண்டு", 32], ["பத்து", 10], ["பன்னிரண்டு", 12], ["நாற்பது", 40], ["நூறு", 100],
    ["ఇరవై ఎనిమిది", 28], ["ఇరవై ఆరు", 26], ["ఇరవైఆరు", 26], ["ముప్పై రెండు", 32], ["పది", 10], ["పదిహేను", 15], ["యాభై", 50], ["వంద", 100],
  ])("%s → %d", (text, value) => {
    expect(parseNumber(text, "hi")).toBe(value);
  });

  it("phonetic fallback handles a misspelled romanized Hindi number", () => {
    expect(parseNumberWord("atthaees")).toBe(28);
    expect(parseNumberWord("chhabbees")).toBe(26);
  });

  it("does not read English 'do'/'to' as Hindi two in English mode", () => {
    expect(parseNumberWord("do", "en")).toBeUndefined();
    expect(parseNumberWord("do", "hi")).toBe(2);
    expect(parseNumberWord("to", "hi")).toBeUndefined();
  });

  it("romanized Tamil/Telugu compounds only in ta/te", () => {
    expect(parseNumberWord("irupathettu", "ta")).toBe(28);
    expect(parseNumberWord("iravai", "te")).toBe(20);
    expect(parseNumberWord("padi", "hi")).toBeUndefined();
  });
});

describe("numbers: decimals and fractions", () => {
  it.each([
    ["10.5", 10.5], ["das point paanch", 10.5], ["dus dashamlav paanch", 10.5], ["दस दशमलव पाँच", 10.5], ["दस पत्ती पाँच", 10.5],
    ["साढ़े दस", 10.5], ["saadhe das", 10.5], ["sava das", 10.25], ["paune das", 9.75], ["dedh", 1.5], ["dhai", 2.5], ["डेढ़", 1.5], ["ढाई", 2.5],
    ["ten point five", 10.5], ["ten point two five", 10.25], ["ten and a half", 10.5], ["10 point 5", 10.5],
    ["பத்தரை", 10.5], ["இரண்டரை", 2.5], ["பத்து புள்ளி ஐந்து", 10.5],
    ["పదిన్నర", 10.5], ["రెండున్నర", 2.5], ["పది పాయింట్ ఐదు", 10.5],
  ])("%s → %d", (text, value) => {
    expect(parseNumber(text, "hi")).toBeCloseTo(value, 6);
  });
});

describe("numbers: units and evidence", () => {
  it("attaches kg units in all scripts", () => {
    for (const t of ["10.5 kg", "10.5kg", "das point paanch kilo", "साढ़े दस किलो", "பத்தரை கிலோ", "పదిన్నర కిలో", "ten point five kilograms"]) {
      const [n] = parseNumbers(t, { lang: "hi" });
      expect(n.unit, t).toBe("kg");
      expect(n.kg, t).toBeCloseTo(10.5);
    }
  });
  it("converts grams and kilo+gram", () => {
    expect(parseNumbers("800 grams")[0].kg).toBeCloseTo(0.8);
    expect(parseNumbers("10 kilo 500 gram")[0].value).toBeCloseTo(10.5);
  });
  it("evidence offsets slice back to the original text", () => {
    const text = "Aaj  अट्ठाईस बच्चे, twenty-six ko khana, ௨௮ aur ఇరవై ఎనిమిది";
    const ns = parseNumbers(text, { lang: "hi" });
    expect(ns.map((n) => n.value)).toEqual([28, 26, 28, 28]);
    for (const n of ns) expect(text.slice(n.start, n.end)).toBe(n.text);
  });
  it("finds multiple numbers in sequence", () => {
    expect(parseNumbers("28 aur 26").map((n) => n.value)).toEqual([28, 26]);
  });
});
