import type { LivePickHint } from "./types.js";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function walkForLivePickIds(
  obj: unknown,
  depth: number,
  appearances: string[],
  draftEntries: string[],
): void {
  if (depth > 14 || obj === null || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    for (const x of obj) walkForLivePickIds(x, depth + 1, appearances, draftEntries);
    return;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = k.toLowerCase();
    if (typeof v === "string" && UUID_RE.test(v)) {
      if (key.includes("appearance")) appearances.push(v);
      else if (
        key.includes("draft_entry") ||
        key.includes("draftentry") ||
        key === "entry_id"
      ) {
        draftEntries.push(v);
      }
    } else if (typeof v === "object") walkForLivePickIds(v, depth + 1, appearances, draftEntries);
  }
}

export function buildLivePickHint(url: string, data: unknown): LivePickHint | null {
  const u = url.toLowerCase();
  if (!u.includes("underdog")) return null;
  if (!u.includes("draft") && !u.includes("pick") && !u.includes("entry")) return null;
  const appearanceIds: string[] = [];
  const draftEntryIds: string[] = [];
  walkForLivePickIds(data, 0, appearanceIds, draftEntryIds);
  if (appearanceIds.length === 0) return null;
  return {
    appearanceIds: [...new Set(appearanceIds)],
    draftEntryIds: [...new Set(draftEntryIds)],
    url,
  };
}

export function parseJsonBodyForLivePickHint(url: string, jsonText: string): LivePickHint | null {
  const data = JSON.parse(jsonText) as unknown;
  return buildLivePickHint(url, data);
}
