import type { ApiSettings, ExposureSnapshot, LivePickHint, PlayerIndexEntry } from "./types.js";

export type BgRequest =
  | { type: "IMPORT_CSV"; payload: { csvText: string; tournamentFilter: string | null } }
  | { type: "GET_SNAPSHOT" }
  | { type: "REFRESH_PLAYER_INDEX" }
  | { type: "LOOKUP"; payload: { appearanceId: string } }
  | { type: "SET_API_SETTINGS"; payload: ApiSettings }
  | { type: "SET_TOURNAMENT_FILTER"; payload: { tournamentFilter: string | null } }
  | { type: "SET_TOURNAMENT_LABELS"; payload: { labels: Record<string, string> } }
  | { type: "REPORT_LIVE_PICK"; payload: { hint: LivePickHint } }
  | { type: "OPEN_DETACHED_WINDOW" };

export type BgResponse =
  | {
      type: "IMPORT_CSV_RESULT";
      payload: { ok: true; warnings: string[] } | { ok: false; error: string };
    }
  | {
      type: "SNAPSHOT";
      payload: ExposureSnapshot & { playerIndex: Record<string, PlayerIndexEntry> };
    }
  | {
      type: "LOOKUP_RESULT";
      payload: {
        appearanceId: string;
        count: number;
        denominator: number;
        pct: number;
        label: string | null;
      };
    }
  | {
      type: "REFRESH_PLAYER_INDEX_RESULT";
      payload: { ok: true } | { ok: false; error: string };
    }
  | {
      type: "OPEN_DETACHED_WINDOW_RESULT";
      payload: { ok: true } | { ok: false; error: string };
    }
  | { type: "OK" };

export const INJECT_MSG_SOURCE = "overdog-exposure-inject" as const;

export interface InjectToPageMessage {
  source: typeof INJECT_MSG_SOURCE;
  kind: "live_pick_hint";
  hint: LivePickHint;
}
