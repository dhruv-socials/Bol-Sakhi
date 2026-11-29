/**
 * A small line of recorded weights over time. It shows only what was recorded: no growth
 * bands, no WHO classification, no colours that suggest "good" or "bad" (PRD: no advice).
 */
import type { PersonVisit } from '../extract/schedule';

export function WeightTrend({ visits, unit }: { visits: PersonVisit[]; unit: string }) {
  const pts = visits.filter((v) => v.weightKg !== null) as (PersonVisit & { weightKg: number })[];
  if (pts.length === 0) return null;
  const W = 340;
  const H = 150;
  const pad = { l: 34, r: 16, t: 22, b: 26 };
  const ws = pts.map((p) => p.weightKg);
  let lo = Math.min(...ws);
  let hi = Math.max(...ws);
  if (hi - lo < 1) { lo -= 0.5; hi += 0.5; }
  const x = (i: number) => (pts.length === 1 ? (W - pad.l - pad.r) / 2 + pad.l : pad.l + (i * (W - pad.l - pad.r)) / (pts.length - 1));
  const y = (w: number) => pad.t + ((hi - w) * (H - pad.t - pad.b)) / (hi - lo);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.weightKg).toFixed(1)}`).join(' ');
  const short = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
  return (
    <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={pts.map((p) => `${p.date}: ${p.weightKg} ${unit}`).join(', ')}>
      <line x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} className="trend-axis" />
      <text x={4} y={y(hi) + 4} className="trend-tick">{hi.toFixed(1)}</text>
      <text x={4} y={y(lo) + 4} className="trend-tick">{lo.toFixed(1)}</text>
      {pts.length > 1 && <path d={line} className="trend-line" />}
      {pts.map((p, i) => (
        <g key={p.recordId}>
          <circle cx={x(i)} cy={y(p.weightKg)} r={5} className="trend-dot" />
          <text x={x(i)} y={y(p.weightKg) - 10} textAnchor="middle" className="trend-val">{p.weightKg}</text>
          <text x={x(i)} y={H - 8} textAnchor="middle" className="trend-tick">{short(p.date)}</text>
        </g>
      ))}
    </svg>
  );
}
