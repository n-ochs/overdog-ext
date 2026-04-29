import Papa from "papaparse";
import type { AppearanceId, PickRow } from "./types.js";

const EXPECTED_HEADERS = [
  "Appearance",
  "Draft Entry",
  "Tournament",
  "First Name",
  "Last Name",
  "Position",
  "Team",
  "Pick Number",
] as const;

function normalizeRow(raw: Record<string, string>): PickRow | null {
  const appearance = (raw["Appearance"] ?? "").trim();
  const draftEntry = (raw["Draft Entry"] ?? "").trim();
  if (!appearance || !draftEntry) return null;
  return {
    appearance,
    draftEntry,
    tournament: (raw["Tournament"] ?? "").trim(),
    firstName: (raw["First Name"] ?? "").trim(),
    lastName: (raw["Last Name"] ?? "").trim(),
    position: (raw["Position"] ?? "").trim(),
    team: (raw["Team"] ?? "").trim(),
    pickNumber: String(raw["Pick Number"] ?? "").trim(),
  };
}

export function parseExposureCsv(text: string): { rows: PickRow[]; warnings: string[] } {
  const warnings: string[] = [];
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  if (parsed.errors.length) {
    warnings.push(
      ...parsed.errors.slice(0, 5).map((e) => `${e.type}:${e.code} row ${e.row ?? "?"}`),
    );
  }
  const fields = parsed.meta.fields?.map((f) => f.trim()) ?? [];
  for (const h of EXPECTED_HEADERS) {
    if (!fields.includes(h)) {
      warnings.push(`Missing column "${h}" — check CSV export format.`);
    }
  }
  const rows: PickRow[] = [];
  for (const r of parsed.data) {
    const row = normalizeRow(r);
    if (row) rows.push(row);
  }
  return { rows, warnings };
}

export function uniqueTournaments(rows: PickRow[]): string[] {
  const s = new Set<string>();
  for (const r of rows) {
    if (r.tournament) s.add(r.tournament);
  }
  return [...s].sort();
}

export function computeExposure(
  rows: PickRow[],
  tournamentFilter: string | null,
): {
  denominator: number;
  exposureByAppearance: Record<AppearanceId, number>;
  scopedRows: PickRow[];
} {
  const scopedRows = tournamentFilter
    ? rows.filter((r) => r.tournament === tournamentFilter)
    : rows;
  const entryToApps = new Map<string, Set<string>>();
  for (const r of scopedRows) {
    let set = entryToApps.get(r.draftEntry);
    if (!set) {
      set = new Set();
      entryToApps.set(r.draftEntry, set);
    }
    set.add(r.appearance);
  }
  const denominator = entryToApps.size;
  const counts = new Map<string, number>();
  for (const [, apps] of entryToApps) {
    for (const a of apps) {
      counts.set(a, (counts.get(a) ?? 0) + 1);
    }
  }
  const exposureByAppearance: Record<string, number> = {};
  for (const [a, c] of counts) exposureByAppearance[a] = c;
  return { denominator, exposureByAppearance, scopedRows };
}

export function exposurePercent(count: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return (100 * count) / denominator;
}

export function formatPlayerLabel(row: PickRow): string {
  const name = [row.firstName, row.lastName].filter(Boolean).join(" ").trim();
  const bits = [name, row.position, row.team].filter(Boolean);
  return bits.join(" · ");
}
