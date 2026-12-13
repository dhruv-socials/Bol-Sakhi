import { describe, expect, it } from "vitest";
import { findWake, parseCommand } from "@/lib/domain";

describe("hearing 'Sakhi' however the recogniser spells it", () => {
  it.each(["Sakhi", "hey Sakhi", "Hey Saki", "hi sakhee", "OK Sachi", "hey sucky", "hey socky", "Sakhi ji", "सखी", "हे सखी", "अरे सकी", "सखी सुनो", "சகி", "హే సఖి", "sa key"])(
    "wakes on %s", (said) => expect(findWake(said)).not.toBeNull(),
  );

  it.each(["aaj kya karna hai", "sahi hai", "for god's sake", "this is sucky", "सच्ची बात है", "soccer practice"])(
    "stays asleep for %s", (said) => expect(findWake(said)).toBeNull(),
  );

  it("keeps the request said after her name", () => {
    expect(findWake("Hey Sakhi, go to profile")?.rest).toBe("go to profile");
    expect(findWake("सखी काम दिखाओ")?.rest).toBe("काम दिखाओ");
  });
});

describe("waking and sleeping by voice", () => {
  const ctx = { lang: "en" as const, today: "2026-12-13", candidates: [] };
  it.each(["Sakhi", "hey sakhi", "hi saki"])("'%s' wakes her", (said) => expect(parseCommand(said, ctx).kind).toBe("wake"));
  it.each(["go to sleep", "thank you", "thank you Sakhi", "ok bye", "that's it", "okay thank you so much, that's all for now", "bas", "so jao", "good night sakhi"])(
    "'%s' puts her to sleep", (said) => expect(parseCommand(said, ctx).kind).toBe("sleep"),
  );
  it("'Sakhi, go to profile' does what follows her name", () => {
    expect(parseCommand("Sakhi, go to profile", ctx)).toMatchObject({ kind: "go", to: "settings" });
  });
});
