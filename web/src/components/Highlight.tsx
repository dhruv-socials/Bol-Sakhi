/**
 * "What I understood": her sentence with the words that produced each field highlighted in
 * that field's colour. The same colour marks the field's row on the card, so she can see
 * exactly why a number ended up where it did. This is what makes it more than speech-to-text.
 */
import type { Evidence } from '../types';

/** Field → highlight colour index (1–6, see --hl-N in styles.css). */
export const FIELD_COLOR: Record<string, number> = {
  attendance: 1, hotMeals: 2, thrChildren: 3, thrPregnant: 4, thrLactating: 5,
  // Daily records have no concerns, so the daily date can use colour 6 without clashing.
  name: 1, beneficiaryType: 3, weightKg: 2, concerns: 6, date: 6, visitDate: 5, registeredOn: 5,
};

export const colorOf = (field: string) => FIELD_COLOR[field] ?? 1;

interface Segment { text: string; field: string | null }

export function segments(text: string, evidence: Evidence[]): Segment[] {
  const owner: (string | null)[] = new Array(text.length).fill(null);
  for (const e of evidence) {
    for (const [s, end] of e.spans) {
      for (let i = Math.max(0, s); i < Math.min(text.length, end); i++) if (owner[i] === null) owner[i] = e.field;
    }
  }
  const out: Segment[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1];
    if (last && last.field === owner[i]) last.text += text[i];
    else out.push({ text: text[i], field: owner[i] });
  }
  return out;
}

export function Highlight({ text, evidence, labels }: { text: string; evidence: Evidence[]; labels?: Record<string, string> }) {
  return (
    <p className="hl-text">
      {segments(text, evidence).map((s, i) =>
        s.field
          ? <mark key={i} className={`hl hl-${colorOf(s.field)}`} title={labels?.[s.field] ?? s.field}>{s.text}</mark>
          : <span key={i}>{s.text}</span>,
      )}
    </p>
  );
}
