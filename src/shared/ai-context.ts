import { appearanceDisplayParts, computeExposure, exposurePercent } from "./exposure.js";
import { tournamentDisplayName } from "./tournaments.js";
import type { PickRow, PlayerIndexEntry } from "./types.js";

/**
 * Build a compact, non-secret text block for an LLM: entry count, scope, top exposures by %.
 * Uses player names from index/CSV only (user’s own export).
 */
export function buildExposureSummaryForAi(
  picks: PickRow[],
  playerIndex: Record<string, PlayerIndexEntry>,
  tournamentFilter: string | null,
  tournamentLabels: Record<string, string>,
  topN = 18,
): string {
  const { denominator, exposureByAppearance } = computeExposure(picks, tournamentFilter);
  const scope =
    tournamentFilter === null
      ? "All tournaments (all CSV rows)"
      : `Tournament scope: ${tournamentDisplayName(tournamentFilter, tournamentLabels)}`;
  const lines: string[] = [];
  lines.push(`Distinct entries in scope: ${denominator}`);
  lines.push(scope);
  if (denominator <= 0) {
    lines.push("No entries to analyze.");
    return lines.join("\n");
  }
  const ranked = Object.entries(exposureByAppearance)
    .map(([appearanceId, count]) => {
      const parts = appearanceDisplayParts(appearanceId, picks, playerIndex);
      const pct = exposurePercent(count, denominator);
      return { appearanceId, count, pct, line: `${parts.name} | ${parts.position} | ${parts.team}` };
    })
    .sort((a, b) => b.pct - a.pct || a.line.localeCompare(b.line))
    .slice(0, topN);
  lines.push(`Top ${ranked.length} appearances by % of entries:`);
  for (const r of ranked) {
    lines.push(`- ${r.line}: ${r.pct.toFixed(1)}% (${r.count}/${denominator} entries)`);
  }
  return lines.join("\n");
}
