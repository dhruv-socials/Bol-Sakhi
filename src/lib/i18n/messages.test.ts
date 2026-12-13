import { describe, expect, it } from "vitest";

import { messages } from "./messages";
import {
  LANG_LABELS,
  LANGS,
  t,
  type Lang,
  type MessageKey,
} from "./index";

type Flat = Record<string, string>;

function flatten(value: unknown, prefix = "", out: Flat = {}): Flat {
  if (typeof value === "string") {
    out[prefix] = value;
    return out;
  }
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  }
  return out;
}

function placeholders(text: string): string[] {
  const found = new Set<string>();
  for (const match of text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)) {
    found.add(match[1]);
  }
  return [...found].sort();
}

const tables = Object.fromEntries(
  LANGS.map((lang) => [lang, flatten(messages[lang])]),
) as Record<Lang, Flat>;

const englishKeys = Object.keys(tables.en).sort();

describe("messages catalogue", () => {
  it("has the same keys in all four languages", () => {
    expect(englishKeys.length).toBeGreaterThan(0);
    for (const lang of LANGS) {
      expect(Object.keys(tables[lang]).sort(), `keys for ${lang}`).toEqual(
        englishKeys,
      );
    }
  });

  it("covers every required namespace", () => {
    const namespaces = [
      "common",
      "nav",
      "auth",
      "home",
      "voice",
      "tasks",
      "beneficiaries",
      "records",
      "sync",
      "errors",
      "supervisor",
      "diagnostics",
    ];
    const present = new Set(englishKeys.map((key) => key.split(".")[0]));
    expect([...present].sort()).toEqual([...namespaces].sort());
  });

  it("stays in the 150-200 key range", () => {
    expect(englishKeys.length).toBeGreaterThanOrEqual(150);
    expect(englishKeys.length).toBeLessThanOrEqual(200);
  });

  it("has no empty or untrimmed strings", () => {
    for (const lang of LANGS) {
      for (const key of englishKeys) {
        const value = tables[lang][key];
        expect(value, `${lang}.${key} is missing`).toBeTypeOf("string");
        expect(value.trim(), `${lang}.${key} is empty`).not.toBe("");
        expect(value, `${lang}.${key} has stray whitespace`).toBe(
          value.trim(),
        );
      }
    }
  });

  it("uses identical placeholders in every language", () => {
    for (const key of englishKeys) {
      const expected = placeholders(tables.en[key]);
      for (const lang of LANGS) {
        expect(placeholders(tables[lang][key]), `${lang}.${key}`).toEqual(
          expected,
        );
      }
    }
  });

  it("keeps the count placeholder on the pending-sync label", () => {
    for (const lang of LANGS) {
      expect(tables[lang]["sync.pending"]).toContain("{count}");
    }
  });
});

describe("t()", () => {
  it("returns the requested language", () => {
    expect(t("en", "common.save")).toBe("Save");
    expect(t("hi", "common.save")).toBe("सेव करें");
    expect(t("ta", "common.save")).toBe("சேமி");
    expect(t("te", "common.save")).toBe("సేవ్ చేయండి");
  });

  it("interpolates string and number params", () => {
    expect(t("en", "home.visitsDueCount", { count: 3 })).toBe("3 visits due");
    expect(t("hi", "home.greeting", { name: "सीमा" })).toBe("नमस्ते, सीमा");
    expect(t("te", "tasks.assignedBy", { name: "రాజు" })).toBe(
      "రాజు కేటాయించారు",
    );
  });

  it("leaves unknown placeholders untouched", () => {
    expect(t("en", "home.greeting", {})).toBe("Namaste, {name}");
  });

  it("falls back to English for an unknown language at runtime", () => {
    expect(t("xx" as Lang, "common.save")).toBe("Save");
  });

  it("falls back to English when a translation is blank", () => {
    const hindi = messages.hi.common as unknown as Record<string, string>;
    const original = hindi.save;
    try {
      hindi.save = "";
      expect(t("hi", "common.save")).toBe("Save");
      hindi.save = "   ";
      expect(t("hi", "common.save")).toBe("Save");
    } finally {
      hindi.save = original;
    }
  });

  it("returns the key itself when it exists nowhere", () => {
    expect(t("hi", "missing.key" as MessageKey)).toBe("missing.key");
  });
});

describe("LANG_LABELS", () => {
  it("names every language in its own script", () => {
    expect(Object.keys(LANG_LABELS).sort()).toEqual([...LANGS].sort());
    for (const lang of LANGS) {
      expect(LANG_LABELS[lang].trim()).not.toBe("");
    }
    expect(LANG_LABELS.hi).toBe("हिन्दी");
    expect(LANG_LABELS.ta).toBe("தமிழ்");
    expect(LANG_LABELS.te).toBe("తెలుగు");
  });
});
