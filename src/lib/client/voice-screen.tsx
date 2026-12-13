"use client";

/**
 * What the current worker screen offers to voice: a short spoken summary, the
 * items on it ("first", "second", or a person's name) and the main next step
 * ("yes" / "start"). Pages register it with `useVoiceScreen`; the Sakhi dock
 * reads it to drive the app hands-free in Voice mode.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface VoiceItem {
  /** Spoken and shown name, e.g. "Priya R." */
  name: string;
  href: string;
  /** Other ways the item may be said (aliases, native script). */
  aliases?: string[];
}

export interface VoiceScreen {
  /** Spoken when the screen opens in Voice mode. */
  summary: string;
  /** Ordered items the worker can pick by position or name. */
  items?: VoiceItem[];
  /** What "yes" / "start" / "next" does here. */
  primary?: { href: string; label: string };
}

interface Registry {
  screen: VoiceScreen | null;
  set: (screen: VoiceScreen | null) => void;
}

const VoiceScreenContext = createContext<Registry | null>(null);

export function VoiceScreenProvider({ children }: { children: ReactNode }) {
  const [screen, set] = useState<VoiceScreen | null>(null);
  const value = useMemo(() => ({ screen, set }), [screen]);
  return <VoiceScreenContext.Provider value={value}>{children}</VoiceScreenContext.Provider>;
}

/** The screen currently registered (null while a page has not registered one). */
export function useCurrentVoiceScreen() {
  return useContext(VoiceScreenContext)?.screen ?? null;
}

/**
 * Registers this page's voice screen while it is mounted. Pass a stable value
 * (build it with useMemo): it is re-registered whenever it changes.
 */
export function useVoiceScreen(screen: VoiceScreen | null) {
  const set = useContext(VoiceScreenContext)?.set;
  useEffect(() => {
    if (!set) return;
    set(screen);
    return () => set(null);
  }, [set, screen]);
}

/**
 * Declarative form of useVoiceScreen for pages with early returns: render it
 * once the page has its data. Re-registers only when the content changes.
 */
export function VoiceScreenHint(props: VoiceScreen) {
  const key = JSON.stringify(props);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by content
  const screen = useMemo(() => props, [key]);
  useVoiceScreen(screen);
  return null;
}
