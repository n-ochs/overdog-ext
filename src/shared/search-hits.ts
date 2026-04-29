import {
  appearanceDisplayParts,
  computeExposure,
  exposurePercent,
  formatPlayerPipeLine,
} from "./exposure.js";
import type { AppearanceId, PickRow, PlayerIndexEntry } from "./types.js";

export type ExposureSearchHit = {
  id: AppearanceId;
  /** Sort / filter string (pipe line). */
  label: string;
  name: string;
  position: string;
  team: string;
  pct: number;
};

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
    const parts = appearanceDisplayParts(id, picks, playerIndex);
    const label = formatPlayerPipeLine(parts.name, parts.position, parts.team);
    const labelLower = label.toLowerCase();
    const rowMatch = picks.some(
      (p) =>
        p.appearance === id && `${p.firstName} ${p.lastName}`.toLowerCase().includes(q),
    );
    const match =
      !q ||
      id.toLowerCase().includes(q) ||
      labelLower.includes(q) ||
      parts.name.toLowerCase().includes(q) ||
      parts.position.toLowerCase().includes(q) ||
      parts.team.toLowerCase().includes(q) ||
      rowMatch;
    if (!match) continue;
    const c = exposureByAppearance[id] ?? 0;
    hits.push({
      id,
      label,
      name: parts.name,
      position: parts.position,
      team: parts.team,
      pct: exposurePercent(c, denom),
    });
  }
  hits.sort((a, b) => b.pct - a.pct || a.label.localeCompare(b.label));
  return hits.slice(0, limit);
}
