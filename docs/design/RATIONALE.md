# Bol Sakhi design rationale

## Directions tried (`/design/explore`, screenshot `screens/explore-directions-1280.png`)
- **A. Neel & Haldi** (chosen): indigo ink on a cool white/slate page, turmeric voice disc.
- B. Mor & genda: peacock teal. Friendlier, but the voice disc blended into ordinary actions.
- C. Slate board: Anganwadi chalkboard, dark. Distinctive, but dark UIs wash out in direct sun.

A won because workers use phones outdoors: a light theme with indigo-black ink (15.6:1) reads in sunlight, and
turmeric is reserved for one element only, the voice disc, so the most important control is never ambiguous.
Both colours come from the subject: indigo dye and haldi, a kitchen staple tied to nutrition.

## Tokens (`src/app/globals.css`, Tailwind v4 `@theme`)
- Colour: page `#eef0f3`, surface `#fff`, ink `#161c45`, ink-soft `#3a4170`, muted `#5c6385`, neel `#2b3a9b`,
  haldi `#f4b400`; semantic success/warning/danger/info/offline/pending, each with a `-wash`; focus `#1b6cff`.
- Evidence field colours `field-1..6`, each paired with a different underline style (solid, double, dashed,
  wavy, dotted) so highlights are not colour-only.
- Chart series `chart-1..3` (`#4152c8`, `#b27600`, `#c2417f`), checked with the dataviz validator (CVD ΔE ≥ 13, 3:1).
- Radius by size: xs 4 (chips), sm 8 (controls), md 14 (panels), lg 24 (sheets), full (voice disc).
- Two elevations (raised, overlay) plus a dock shadow. Motion: 120/200/360 ms, ease-out and spring.
- 48px minimum targets on worker surfaces (`touch`), 56px for confirm/change.

## Type
Anek (Ek Type) in four matched cuts, Latin, Devanagari, Tamil and Telugu, all with weight and width axes. Code-mixed
speech ("attendance 28 बच्चे") stays in one rhythm. Indic cuts are not preloaded and load by unicode-range.
`:lang(hi|ta|te)` rules lead with the matching cut and add leading. Tamil is narrowed slightly to avoid wraps.
Signature: condensed bold numerals (`.num`, width 78) for read-backs and metrics.

## Motion
Only the voice disc moves on its own. It breathes slowly when idle, its rings follow the real mic level while
listening (written to a CSS variable from `subscribeLevel`, with no React re-render), it orbits while thinking and
pulses outward while speaking. Under `prefers-reduced-motion`, animations stop and a plain level bar replaces the rings.

## Accessibility
Every state has an icon and text. The disc's accessible name is the action a press will take. Captions sit in a
polite live region. Focus rings are always visible. Dialogs become bottom sheets on phones. Charts carry a written
summary and a table view.
