/**
 * The phone's centre profile (centre name, worker name). No login: it is only a label so the
 * demo supervisor console can tell centres apart. A default is created on first use, so the
 * main screen always shows straight away.
 */
import type { CentreProfile } from '../types';

const KEY = 'bolsakhi.profile.v1';
export const DEFAULT_CENTRE_NAME = 'Demo Anganwadi Centre';

function newId(): string {
  const c = globalThis.crypto;
  return c && 'randomUUID' in c ? c.randomUUID() : `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

let memory: CentreProfile | null = null;
const listeners = new Set<() => void>();

export function loadProfile(): CentreProfile {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<CentreProfile>;
      if (p.centreId) memory = { centreId: p.centreId, centreName: p.centreName || DEFAULT_CENTRE_NAME, workerName: p.workerName ?? '' };
    }
  } catch { /* storage blocked: fall through to a fresh profile */ }
  if (!memory) {
    memory = { centreId: newId(), centreName: DEFAULT_CENTRE_NAME, workerName: '' };
    try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* ignore */ }
  }
  return memory;
}

export function saveProfile(patch: Partial<Omit<CentreProfile, 'centreId'>>): CentreProfile {
  memory = { ...loadProfile(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* ignore */ }
  listeners.forEach((f) => f());
  return memory;
}

export function subscribeProfile(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
