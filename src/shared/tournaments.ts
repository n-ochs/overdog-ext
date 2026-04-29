/** UUID shape often used in Underdog exports for tournament keys. */
const TOURNAMENT_UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isLikelyTournamentUuid(s: string): boolean {
  return TOURNAMENT_UUID_RE.test(s.trim());
}

/**
 * User-facing label for the raw `Tournament` column value from CSV.
 * Human-readable values pass through; UUID-like keys use saved names or a short placeholder.
 */
export function tournamentDisplayName(
  raw: string,
  labels: Record<string, string>,
): string {
  const key = raw.trim();
  const custom = labels[key]?.trim();
  if (custom) return custom;
  if (isLikelyTournamentUuid(key)) return `Contest ${key.slice(0, 8)}…`;
  return key || "—";
}
