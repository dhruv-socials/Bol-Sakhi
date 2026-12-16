"use client";

import * as React from "react";
import { UserRound, Baby, HeartHandshake } from "lucide-react";
import type { BeneficiaryCandidate, Lang } from "@/lib/domain/types";
import { t } from "@/lib/i18n";
import { cn } from "@/components/ui/cn";
import { categoryKey, fmtAge } from "@/components/labels";

/** REVIEW: native speaker. Spoken ordinals the flow accepts. */
const ordinals: Record<Lang, string[]> = {
  en: ["first", "second", "third", "fourth"],
  hi: ["पहला", "दूसरा", "तीसरा", "चौथा"],
  ta: ["முதல்", "இரண்டாவது", "மூன்றாவது", "நான்காவது"],
  te: ["మొదటి", "రెండవ", "మూడవ", "నాలుగవ"],
};

const hint: Record<Lang, (a: string, b: string) => string> = {
  en: (a, b) => `Say “${a}” or “${b}”, or tap a name`,
  hi: (a, b) => `“${a}” या “${b}” बोलें, या नाम दबाएँ`,
  ta: (a, b) => `“${a}” அல்லது “${b}” சொல்லுங்கள், அல்லது பெயரைத் தட்டவும்`,
  te: (a, b) => `“${a}” లేదా “${b}” అనండి, లేదా పేరు నొక్కండి`,
};

const noneLabel: Record<Lang, string> = {
  en: "None of these",
  hi: "इनमें से कोई नहीं",
  ta: "இவற்றில் யாரும் இல்லை",
  te: "వీరిలో ఎవరూ కాదు",
};

const question: Record<Lang, (name: string) => string> = {
  en: (n) => `Which ${n}?`,
  hi: (n) => `कौन सी ${n}?`,
  ta: (n) => `எந்த ${n}?`,
  te: (n) => `ఏ ${n}?`,
};

/** When no name was heard (or candidates differ), ask about the person instead. */
const questionAny: Record<Lang, string> = {
  en: "Which person do you mean?",
  hi: "आप किसकी बात कर रही हैं?",
  ta: "யாரைச் சொல்கிறீர்கள்?",
  te: "మీరు ఎవరి గురించి చెబుతున్నారు?",
};

/** The heard name, or the first name every candidate shares, or nothing. */
function askedName(heard: string, candidates: BeneficiaryCandidate[]) {
  const name = heard.trim();
  if (name) return name;
  const firsts = new Set(candidates.map((c) => c.name.trim().split(/\s+/)[0]?.toLowerCase()));
  return firsts.size === 1 ? candidates[0]?.name.trim().split(/\s+/)[0] ?? "" : "";
}

export interface DisambiguationChooserProps {
  lang: Lang;
  /** The name as heard, for example "Meena". */
  heardName: string;
  /** 2 to 4 candidates. */
  candidates: BeneficiaryCandidate[];
  onSelect: (id: string) => void;
  /** None of these: offers register/search instead. */
  onNoneOfThese?: () => void;
  /** Candidate the flow pre-highlights after a spoken ordinal. */
  selectedId?: string;
  className?: string;
}

/**
 * "Which Meena?" Shows only what tells people apart: name, ID, age or
 * category, guardian. Each option is numbered because it is a spoken sequence.
 */
export function DisambiguationChooser({ lang, heardName, candidates, onSelect, onNoneOfThese, selectedId, className }: DisambiguationChooserProps) {
  const list = candidates.slice(0, 4);
  const o = ordinals[lang];
  const name = askedName(heardName, list);
  return (
    <section aria-labelledby="disambig-h" className={cn("flex flex-col gap-3", className)}>
      <div>
        <h2 id="disambig-h" className="text-xl font-semibold">
          {name ? question[lang](name) : questionAny[lang]}
        </h2>
        <p className="text-sm text-ink-soft">{hint[lang](o[0], o[1])}</p>
      </div>
      <ol className="flex flex-col gap-2">
        {list.map((c, i) => {
          const Icon = c.category === "child" ? Baby : c.category === "pregnant" ? HeartHandshake : UserRound;
          const sel = selectedId === c.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onSelect(c.id)}
                aria-pressed={sel}
                className={cn(
                  "flex w-full min-h-20 items-center gap-3 rounded-md border-2 bg-surface px-3 py-3 text-left transition-colors",
                  sel ? "border-neel bg-neel-wash" : "border-line hover:border-line-strong",
                )}
              >
                <span className="flex w-14 shrink-0 flex-col items-center">
                  <span className="num text-2xl leading-none text-neel">{i + 1}</span>
                  <span className="text-xs text-muted">{o[i]}</span>
                </span>
                <span className="flex flex-1 min-w-0 flex-col">
                  <span className="text-lg font-semibold leading-tight">{c.name}</span>
                  <span className="flex flex-wrap items-center gap-x-2 text-sm text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <Icon aria-hidden className="size-4" />
                      {c.category === "child" && c.ageMonths !== undefined ? fmtAge(c.ageMonths) : t(lang, categoryKey[c.category])}
                    </span>
                    {c.guardianName && <span>{t(lang, "beneficiaries.guardianLabel")}: {c.guardianName}</span>}
                  </span>
                  <span className="text-xs text-muted">{c.displayId}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {onNoneOfThese && (
        <button type="button" onClick={onNoneOfThese} className="self-start h-12 font-semibold text-neel underline decoration-2 underline-offset-4">
          {noneLabel[lang]}
        </button>
      )}
    </section>
  );
}
