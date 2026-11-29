/**
 * A tiny history-API router (no dependency). The server already serves index.html for any
 * non-API path, so deep links like /people/meena or /supervisor work on reload.
 */
import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'today' }
  | { name: 'visits' }
  | { name: 'people' }
  | { name: 'person'; key: string }
  | { name: 'records'; tab: string | null }
  | { name: 'supervisor' };

export function parseRoute(pathname: string, search = ''): Route {
  const parts = pathname.replace(/\/+$/, '').split('/').filter(Boolean);
  const q = new URLSearchParams(search);
  switch (parts[0]) {
    case 'visits': return { name: 'visits' };
    case 'people': return parts[1] ? { name: 'person', key: decodeURIComponent(parts[1]) } : { name: 'people' };
    case 'records': return { name: 'records', tab: q.get('tab') };
    case 'supervisor': return { name: 'supervisor' };
    default: return { name: 'today' };
  }
}

const EVENT = 'bolsakhi:navigate';

export function navigate(path: string) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname + window.location.search !== path) window.history.pushState({}, '', path);
  window.dispatchEvent(new Event(EVENT));
  document.querySelector('.screen')?.scrollTo?.({ top: 0 });
}

export const personPath = (key: string) => `/people/${encodeURIComponent(key)}`;

function subscribe(fn: () => void) {
  window.addEventListener('popstate', fn);
  window.addEventListener(EVENT, fn);
  return () => { window.removeEventListener('popstate', fn); window.removeEventListener(EVENT, fn); };
}

const snapshot = () => window.location.pathname + window.location.search;

export function useRoute(): Route {
  const loc = useSyncExternalStore(subscribe, snapshot, () => '/');
  const q = loc.indexOf('?');
  return parseRoute(q === -1 ? loc : loc.slice(0, q), q === -1 ? '' : loc.slice(q));
}
