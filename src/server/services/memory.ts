/**
 * Optional Lighthouse Memory integration (https://docs.lighthouse.storage/memory).
 *
 * Verified contract (2026-12-13): hosted MCP endpoint `POST https://memory-api.lighthouse.storage/mcp`
 * (stateless Streamable HTTP, JSON-RPC), `Authorization: Bearer <lm_ key>`. Tools used:
 * memory_remember {content, tags}, memory_list {limit, tags}, memory_forget {id}, memory_status {}.
 *
 * Privacy boundary. The server sends ONLY non-sensitive interaction preferences:
 * response language, quiet mode, noisy-place mode, hands-free. Never beneficiary data, transcripts,
 * observations, weights, audio, names or credentials. Users are pseudonymised with a salted hash tag,
 * memory is opt-in per user, and deletion removes every memory carrying that user's tag.
 *
 * Calls never block. A failure comes back as a status and is never thrown into the request path.
 * PostgreSQL (user_preferences) remains the source of truth.
 */
import { createHash } from "node:crypto";

const ENDPOINT = process.env.LIGHTHOUSE_MEMORY_URL ?? "https://memory-api.lighthouse.storage/mcp";
const TIMEOUT_MS = 4000;

export type MemoryStatus = {
  enabled: boolean;
  synced: boolean;
  reason?: "not_configured" | "user_not_opted_in" | "storage_not_attached" | "unreachable" | "error" | "deleted";
};

type ToolResult = { content?: { type: string; text?: string }[]; isError?: boolean };

function key() {
  return process.env.LIGHTHOUSE_API_KEY?.trim() || null;
}

async function callTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const k = key();
  if (!k) throw new Error("not_configured");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        authorization: `Bearer ${k}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: "tools/call", params: { name, arguments: args } }),
    });
    if (!res.ok) throw new Error(`http_${res.status}`);
    const text = await res.text();
    const dataLine = text.split("\n").find((l) => l.startsWith("data:"));
    const msg = JSON.parse(dataLine ? dataLine.slice(5) : text) as { result?: ToolResult; error?: { message: string } };
    if (msg.error) throw new Error(msg.error.message);
    return msg.result ?? {};
  } finally {
    clearTimeout(timer);
  }
}

const textOf = (r: ToolResult) => (r.content ?? []).map((c) => c.text ?? "").join("\n");

/** Pseudonymous, stable per-user tag (no raw ids or names leave the server). */
export function userTag(userId: string) {
  const salt = process.env.BETTER_AUTH_SECRET ?? "bolsakhi";
  return "u-" + createHash("sha256").update(`${salt}:${userId}`).digest("hex").slice(0, 16);
}

const LANG_NAMES: Record<string, string> = { en: "English", hi: "Hindi", ta: "Tamil", te: "Telugu" };

export interface PreferencePayload {
  responseLang?: string | null;
  quietMode?: boolean;
  noisyMode?: boolean;
  handsFree?: boolean;
  memoryOptIn?: boolean;
}

/** Build the exact non-sensitive text that would be stored (exported for tests and audits). */
export function preferenceMemoryText(prefs: PreferencePayload, uiLang: string) {
  return [
    "Bol Sakhi voice-assistant interaction preferences (non-sensitive):",
    `interface language ${LANG_NAMES[uiLang] ?? uiLang};`,
    `spoken reply language ${LANG_NAMES[prefs.responseLang ?? uiLang] ?? prefs.responseLang};`,
    `quiet mode ${prefs.quietMode ? "on" : "off"};`,
    `noisy-place mode ${prefs.noisyMode ? "on" : "off"};`,
    `hands-free listening ${prefs.handsFree === false ? "off" : "on"}.`,
  ].join(" ");
}

async function forgetTagged(tag: string) {
  const listed = await callTool("memory_list", { limit: 50, tags: [tag] });
  const ids = Array.from(textOf(listed).matchAll(/"id"\s*:\s*"([A-Za-z0-9_.:-]+)"/g)).map((m) => m[1]);
  for (const id of ids) await callTool("memory_forget", { id });
  return ids.length;
}

function classify(e: unknown): MemoryStatus {
  const m = e instanceof Error ? e.message : String(e);
  if (m === "not_configured") return { enabled: false, synced: false, reason: "not_configured" };
  if (/storage/i.test(m)) return { enabled: true, synced: false, reason: "storage_not_attached" };
  if (/abort|fetch failed|http_5/i.test(m)) return { enabled: true, synced: false, reason: "unreachable" };
  return { enabled: true, synced: false, reason: "error" };
}

export async function syncPreferenceMemory(userId: string, prefs: PreferencePayload | null, uiLang: string): Promise<MemoryStatus> {
  if (!key()) return { enabled: false, synced: false, reason: "not_configured" };
  const tag = userTag(userId);
  try {
    if (!prefs?.memoryOptIn) {
      // Opt-out also deletes anything previously stored for this user.
      const n = await forgetTagged(tag).catch(() => 0);
      return { enabled: true, synced: false, reason: n ? "deleted" : "user_not_opted_in" };
    }
    await forgetTagged(tag);
    const r = await callTool("memory_remember", {
      content: preferenceMemoryText(prefs, uiLang),
      tags: ["bolsakhi", "preference", tag],
    });
    if (r.isError) {
      const t = textOf(r);
      return /storage/i.test(t) ? { enabled: true, synced: false, reason: "storage_not_attached" } : { enabled: true, synced: false, reason: "error" };
    }
    return { enabled: true, synced: true };
  } catch (e) {
    return classify(e);
  }
}

export async function deleteUserMemory(userId: string): Promise<MemoryStatus> {
  if (!key()) return { enabled: false, synced: false, reason: "not_configured" };
  try {
    await forgetTagged(userTag(userId));
    return { enabled: true, synced: false, reason: "deleted" };
  } catch (e) {
    return classify(e);
  }
}

/** Connectivity check for diagnostics: authenticates and reports storage attachment. */
export async function memoryHealth(): Promise<MemoryStatus & { reachable: boolean }> {
  if (!key()) return { enabled: false, synced: false, reachable: false, reason: "not_configured" };
  try {
    const r = await callTool("memory_status", {});
    const t = textOf(r);
    if (r.isError && /storage/i.test(t)) return { enabled: true, synced: false, reachable: true, reason: "storage_not_attached" };
    if (r.isError) return { enabled: true, synced: false, reachable: true, reason: "error" };
    return { enabled: true, synced: true, reachable: true };
  } catch (e) {
    return { ...classify(e), reachable: false };
  }
}
