import { describe, expect, it } from "vitest";
import { detectScripts, editDistance, phoneticKey, tokenize, toAsciiDigits, transliterate } from "@/lib/domain/script";

describe("script", () => {
  it("detects scripts in code-mixed text", () => {
    expect(detectScripts("இன்னைக்கு 28 children வந்தாங்க")).toEqual(["tamil", "latin"]);
    expect(detectScripts("आज attendance")).toEqual(["devanagari", "latin"]);
    expect(detectScripts("ఈరోజు")).toEqual(["telugu"]);
    expect(detectScripts("28 ...")).toEqual([]);
  });
  it("converts native digits", () => {
    expect(toAsciiDigits("२८ ௨௬ ౧౦")).toBe("28 26 10");
  });
  it("tokenizes with original offsets", () => {
    const s = "Priya's  वज़न 10.5kg, ok";
    for (const t of tokenize(s)) expect(s.slice(t.start, t.end)).toBe(t.text);
    const kinds = tokenize(s).map((t) => t.kind);
    expect(kinds).toEqual(["word", "word", "num", "word", "punct", "word"]);
  });
  it("normalizes native digits inside tokens", () => {
    expect(tokenize("२८")[0].norm).toBe("28");
  });
  it("transliterates Devanagari / Tamil / Telugu", () => {
    expect(transliterate("प्रिया")).toBe("priyaa");
    expect(transliterate("சுனிதா")).toBe("sunitaa");
    expect(transliterate("ప్రియ")).toBe("priya");
  });
  it.each([
    ["Priya", "प्रिया"], ["Priya", "ప్రియ"], ["Priyaa", "Priya"], ["Sunita", "सुनीता"], ["Sunita", "சுனிதா"], ["Sunita", "సునీత"],
    ["Lakshmi", "Laxmi"], ["Bhavna", "Bavna"], ["Vinita", "Winita"], ["Shanti", "Santi"], ["Zeenat", "Jeenat"], ["Kavitha", "Kavita"],
  ])("phonetic key %s ≈ %s", (a, b) => {
    expect(phoneticKey(a)).toBe(phoneticKey(b));
  });
  it("Tamil epenthetic vowel stays within edit distance 1", () => {
    expect(editDistance(phoneticKey("பிரியா"), phoneticKey("Priya"))).toBe(1);
  });
});
