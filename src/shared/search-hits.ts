import { computeExposure, exposurePercent } from "./exposure.js";
import type { AppearanceId, PickRow, PlayerIndexEntry } from "./types.js";

export type ExposureSearchHit = {
  id: AppearanceId;
  label: string;
  pct: number;
};

function labelFromIndex(id: AppearanceId, ix: Record<string, PlayerIndexEntry>): string {
  const e = ix[id];
  if (!e) return id;
  const name = [e.firstName, e.lastName].filter(Boolean).join(" ").trim();
  return name ? `${name} · ${e.position}` : id;
}

const DEFAULT_LIMIT = 40;

/**
 * Pure list + sort used by the popup player search. The popup must re-run this after every
 * successful snapshot refresh (import / filter / index refresh); otherwise the UI can show
 * stale order or empty results while in-memory state is already updated.
 */
export function computeSearchHits(
  picks: PickRow[],
  playerIndex: Record<string, PlayerIndexEntry>,
  tournamentFilter: string | null,
  query: string,
  limit = DEFAULT_LIMIT,
): ExposureSearchHit[] {
  const q = query.trim().toLowerCase();
  const { exposureByAppearance, denominator: denom } = computeExposure(picks, tournamentFilter);
  const ids = new Set<string>([...Object.keys(playerIndex), ...Object.keys(exposureByAppearance)]);
  const hits: ExposureSearchHit[] = [];
  for (const id of ids) {
    const label = labelFromIndex(id, playerIndex);
    const rowMatch = picks.some(
      (p) =>
        p.appearance === id && `${p.firstName} ${p.lastName}`.toLowerCase().includes(q),
    );
    const match =
      !q || id.toLowerCase().includes(q) || label.toLowerCase().includes(q) || rowMatch;
    if (!match) continue;
    const c = exposureByAppearance[id] ?? 0;
    hits.push({ id, label, pct: exposurePercent(c, denom) });
  }
  hits.sort((a, b) => b.pct - a.pct || a.label.localeCompare(b.label));
  return hits.slice(0, limit);
}
