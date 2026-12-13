/*
 * EXPLORATION (kept for the record, not used by the app).
 * Three quick directions for the worker home + voice control, compared side by
 * side. Direction A "Neel & Haldi" was chosen; see docs/design/RATIONALE.md.
 */

type Dir = {
  id: string;
  name: string;
  page: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  voice: string;
  voiceInk: string;
  radius: number;
  note: string;
};

const DIRS: Dir[] = [
  {
    id: "A",
    name: "A. Neel & Haldi",
    page: "#eef0f3",
    surface: "#ffffff",
    ink: "#161c45",
    muted: "#5c6385",
    accent: "#2b3a9b",
    voice: "#f4b400",
    voiceInk: "#161c45",
    radius: 14,
    note: "Indigo ink, turmeric voice disc. Highest sunlight contrast.",
  },
  {
    id: "B",
    name: "B. Mor (peacock) & genda",
    page: "#e9f1ef",
    surface: "#ffffff",
    ink: "#0d2b2a",
    muted: "#4c6563",
    accent: "#0f5c5c",
    voice: "#0f5c5c",
    voiceInk: "#ffffff",
    radius: 20,
    note: "Peacock teal, softer and friendlier; voice disc blends with actions.",
  },
  {
    id: "C",
    name: "C. Slate board",
    page: "#1d2420",
    surface: "#27302b",
    ink: "#f1f3ea",
    muted: "#a9b4a6",
    accent: "#e9e3c9",
    voice: "#f1f3ea",
    voiceInk: "#1d2420",
    radius: 6,
    note: "Anganwadi chalkboard. Distinctive, but dark washes out in sun.",
  },
];

function Phone({ d }: { d: Dir }) {
  return (
    <section aria-label={d.name} className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{d.name}</h2>
      <p className="text-sm text-[#5c6385] max-w-[340px]">{d.note}</p>
      <div
        className="w-[360px] max-w-full h-[720px] flex flex-col overflow-hidden border border-black/10"
        style={{ background: d.page, color: d.ink, borderRadius: 28 }}
      >
        <header className="px-5 pt-6 pb-3 flex items-center justify-between">
          <div>
            <p className="text-sm" style={{ color: d.muted }}>
              AWC-12 Rampur
            </p>
            <p className="text-2xl font-semibold">Namaste, Priya</p>
          </div>
          <span className="text-sm px-3 py-1" style={{ background: d.surface, borderRadius: 999 }}>
            हिन्दी
          </span>
        </header>
        <div className="px-5 flex flex-col gap-2">
          {[
            ["4", "visits due today"],
            ["2", "follow-ups"],
            ["—", "daily record pending"],
          ].map(([n, l]) => (
            <div
              key={l}
              className="flex items-baseline gap-4 px-4 py-3"
              style={{ background: d.surface, borderRadius: d.radius }}
            >
              <span className="num text-4xl" style={{ color: d.accent }}>
                {n}
              </span>
              <span>{l}</span>
            </div>
          ))}
          <div className="px-4 py-3 text-sm" style={{ borderLeft: `3px solid ${d.accent}` }}>
            <p style={{ color: d.muted }}>Kavitha R., supervisor</p>
            <p>“Good weights recorded for Rampur. Please visit Meena’s baby on Friday.”</p>
          </div>
        </div>
        <div className="mt-auto flex flex-col items-center gap-3 pb-8 pt-6" style={{ background: d.surface }}>
          <div className="relative grid place-items-center" style={{ width: 132, height: 132 }}>
            <span
              className="absolute inset-0 rounded-full"
              style={{ background: d.voice, opacity: 0.18, transform: "scale(1.18)" }}
            />
            <span
              className="absolute inset-0 rounded-full"
              style={{ background: d.voice, opacity: 0.3, transform: "scale(1.06)" }}
            />
            <span
              className="relative grid place-items-center rounded-full text-4xl"
              style={{ width: 112, height: 112, background: d.voice, color: d.voiceInk }}
            >
              ●
            </span>
          </div>
          <p className="text-lg font-semibold">Tap to speak</p>
          <p className="text-sm" style={{ color: d.muted }}>
            “आज 28 बच्चे आए, 26 को खाना मिला”
          </p>
        </div>
      </div>
    </section>
  );
}

export default function ExplorePage() {
  return (
    <main className="p-6 flex flex-wrap gap-10 bg-white">
      {DIRS.map((d) => (
        <Phone key={d.id} d={d} />
      ))}
    </main>
  );
}
