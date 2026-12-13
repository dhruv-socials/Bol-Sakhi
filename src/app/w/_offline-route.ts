"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export function useWorkerHash() {
  return useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
}

export function offlineDetailHref(href: string) {
  const [, , section, ...parts] = href.split("/");
  return "/w/" + section + "#detail=" + parts.join("/");
}

export function openWorkerDetail(online: boolean, href: string, navigate: (route: string) => void) {
  if (online) navigate(href);
  else window.location.assign(offlineDetailHref(href));
}

export function detailHash(hash: string) {
  if (!hash.startsWith("detail=")) return [];
  try {
    return hash.slice(7).split("/").map(decodeURIComponent);
  } catch {
    return [];
  }
}
