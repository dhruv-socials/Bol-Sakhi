/** Date helpers. All "today" logic uses India Standard Time (UTC+05:30, no DST). */

const IST_OFFSET_MS = 5.5 * 3600 * 1000;

export function todayIST(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function ageInMonths(dobIso: string, todayIso: string): number {
  const [y1, m1, d1] = dobIso.split("-").map(Number);
  const [y2, m2, d2] = todayIso.split("-").map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1) months -= 1;
  return Math.max(0, months);
}

export function formatAge(months: number | undefined | null): string {
  if (months == null) return "";
  if (months < 24) return `${months} mo`;
  return `${Math.floor(months / 12)} y`;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86400_000);
}
