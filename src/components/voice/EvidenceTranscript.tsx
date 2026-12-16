import * as React from "react";
import { cn } from "@/components/ui/cn";

/** One extracted field with the transcript spans it came from. */
export interface EvidenceField {
  /** Field key, for example "attendance". */
  key: string;
  /** Localised label, for example "Attendance". */
  label: string;
  /** Display value, already formatted, for example "28" or "12.4 kg". */
  value: string;
  /** Character offsets into the transcript (end exclusive). */
  evidence: { start: number; end: number }[];
  /** 0..1; below 0.7 the chip asks the worker to check it. */
  confidence?: number;
  /** Set when the value was typed rather than heard. */
  manual?: boolean;
}

/*
 * Field colours come with a second, non-colour cue: each slot has its own
 * underline style, so highlights stay distinguishable for colour-blind users
 * and on washed-out screens in sunlight.
 */
export const FIELD_SLOTS = [
  { color: "var(--color-field-1)", style: "solid", bg: "rgb(43 58 155 / 0.08)" },
  { color: "var(--color-field-2)", style: "double", bg: "rgb(20 112 74 / 0.08)" },
  { color: "var(--color-field-3)", style: "dashed", bg: "rgb(176 90 0 / 0.09)" },
  { color: "var(--color-field-4)", style: "wavy", bg: "rgb(163 36 107 / 0.08)" },
  { color: "var(--color-field-5)", style: "dotted", bg: "rgb(15 111 128 / 0.08)" },
  { color: "var(--color-field-6)", style: "solid", bg: "rgb(106 63 176 / 0.08)" },
] as const;

export function slotFor(index: number) {
  return FIELD_SLOTS[index % FIELD_SLOTS.length];
}

export interface EvidenceTranscriptProps {
  transcript: string;
  fields: EvidenceField[];
  /** Field currently focused (for example a chip being edited); others dim. */
  activeKey?: string;
  /** Hide the legend (when chips already act as legend). */
  hideLegend?: boolean;
  lang?: string;
  className?: string;
  /** Visual size: "lg" on worker phones, "md" in supervisor detail. */
  size?: "md" | "lg";
}

type Seg = { text: string; fieldIndex?: number };

function segments(transcript: string, fields: EvidenceField[]): Seg[] {
  const marks: { start: number; end: number; fieldIndex: number }[] = [];
  fields.forEach((f, fi) =>
    f.evidence.forEach((e) => {
      const start = Math.max(0, Math.min(transcript.length, e.start));
      const end = Math.max(start, Math.min(transcript.length, e.end));
      if (end > start) marks.push({ start, end, fieldIndex: fi });
    }),
  );
  marks.sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Seg[] = [];
  let pos = 0;
  for (const m of marks) {
    if (m.start < pos) continue; // drop overlaps; first (longest) wins
    if (m.start > pos) out.push({ text: transcript.slice(pos, m.start) });
    out.push({ text: transcript.slice(m.start, m.end), fieldIndex: m.fieldIndex });
    pos = m.end;
  }
  if (pos < transcript.length) out.push({ text: transcript.slice(pos) });
  return out;
}

/**
 * The worker's own words, with the parts Sakhi used underlined in the colour
 * and line style of the field they filled. Shows which words produced each value.
 */
export function EvidenceTranscript({
  transcript,
  fields,
  activeKey,
  hideLegend,
  lang,
  className,
  size = "lg",
}: EvidenceTranscriptProps) {
  const segs = React.useMemo(() => segments(transcript, fields), [transcript, fields]);
  return (
    <figure className={cn("flex flex-col gap-3", className)}>
      <blockquote
        lang={lang}
        className={cn("text-ink", size === "lg" ? "text-xl leading-[1.9]" : "text-base leading-[1.85]")}
      >
        {segs.map((s, i) => {
          if (s.fieldIndex === undefined) return <React.Fragment key={i}>{s.text}</React.Fragment>;
          const f = fields[s.fieldIndex];
          const slot = slotFor(s.fieldIndex);
          const dim = activeKey && activeKey !== f.key;
          return (
            <mark
              key={i}
              className={cn("evidence text-ink transition-opacity", dim && "opacity-70")}
              style={{
                textDecorationColor: slot.color,
                textDecorationStyle: slot.style,
                backgroundColor: slot.bg,
              }}
            >
              {s.text}
              <span className="sr-only"> ({f.label})</span>
            </mark>
          );
        })}
      </blockquote>
      {!hideLegend && fields.length > 0 && (
        <figcaption>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-soft">
            {fields.map((f, i) => {
              const slot = slotFor(i);
              return (
                <li key={f.key} className="inline-flex items-center gap-2">
                  <svg aria-hidden width="22" height="8" viewBox="0 0 22 8" className="shrink-0">
                    <line
                      x1="1"
                      y1="4"
                      x2="21"
                      y2="4"
                      stroke={slot.color}
                      strokeWidth="3"
                      strokeDasharray={slot.style === "dashed" ? "5 3" : slot.style === "dotted" ? "1.5 3" : undefined}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>
                    {f.label} <span className="font-semibold text-ink">{f.value}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </figcaption>
      )}
    </figure>
  );
}
