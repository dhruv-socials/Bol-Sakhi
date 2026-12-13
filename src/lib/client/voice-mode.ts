"use client";

/**
 * Voice mode is a per-phone switch (off by default): when on, Sakhi drives the
 * app hands-free. Kept on the device, like a ringer switch, so it never starts
 * the microphone on a phone where the worker didn't turn it on.
 */
import { useCallback, useSyncExternalStore } from "react";

const KEY = "bolsakhi:voiceMode";
const listeners = new Set<() => void>();

function read() {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) cb(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(cb); window.removeEventListener("storage", onStorage); };
}

export function setVoiceModeStored(on: boolean) {
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* private mode */ }
  listeners.forEach((cb) => cb());
}

export function useVoiceMode(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false);
  return [on, useCallback((value: boolean) => setVoiceModeStored(value), [])];
}
