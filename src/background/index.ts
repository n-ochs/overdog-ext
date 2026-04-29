import {
  computeExposure,
  exposurePercent,
  parseExposureCsv,
} from "../shared/exposure.js";
import type { BgRequest, BgResponse } from "../shared/messages.js";
import type { ApiSettings, LivePickHint, PickRow, PlayerIndexEntry } from "../shared/types.js";
import { DEFAULT_API_SETTINGS, STORAGE_KEYS } from "../shared/types.js";

async function getSettings(): Promise<ApiSettings> {
  const r = await chrome.storage.local.get(STORAGE_KEYS.apiSettings);
  const v = r[STORAGE_KEYS.apiSettings] as ApiSettings | undefined;
  return v ?? DEFAULT_API_SETTINGS;
}

function buildPlayersUrl(s: ApiSettings): string {
  const q = new URLSearchParams({
    product: s.product,
    product_experience_id: s.productExperienceId,
    state_config_id: s.stateConfigId,
  });
  return `https://stats.underdogfantasy.com/v1/slates/${s.slateId}/players?${q}`;
}

function buildAppearancesUrl(s: ApiSettings): string {
  const q = new URLSearchParams({
    product: s.product,
    product_experience_id: s.productExperienceId,
    state_config_id: s.stateConfigId,
  });
  return `https://stats.underdogfantasy.com/v1/slates/${s.slateId}/scoring_types/${s.scoringTypeId}/appearances?${q}`;
}

interface PlayersResponse {
  players?: Array<{
    id: string;
    first_name?: string;
    last_name?: string;
    position_name?: string;
    team_id?: string;
  }>;
}

interface AppearancesResponse {
  appearances?: Array<{
    id: string;
    player_id?: string;
  }>;
}

async function refreshPlayerIndex(): Promise<{ ok: true } | { ok: false; error: string }> {
  const s = await getSettings();
  try {
    const [playersRes, appRes] = await Promise.all([
      fetch(buildPlayersUrl(s)),
      fetch(buildAppearancesUrl(s)),
    ]);
    if (!playersRes.ok) return { ok: false, error: `players HTTP ${playersRes.status}` };
    if (!appRes.ok) return { ok: false, error: `appearances HTTP ${appRes.status}` };
    const playersJson = (await playersRes.json()) as PlayersResponse;
    const appsJson = (await appRes.json()) as AppearancesResponse;
    const playerById = new Map<
      string,
      { firstName: string; lastName: string; position: string; teamId: string }
    >();
    for (const p of playersJson.players ?? []) {
      playerById.set(p.id, {
        firstName: p.first_name ?? "",
        lastName: p.last_name ?? "",
        position: p.position_name ?? "",
        teamId: p.team_id ?? "",
      });
    }
    const index: Record<string, PlayerIndexEntry> = {};
    for (const a of appsJson.appearances ?? []) {
      const pid = a.player_id;
      if (!pid) continue;
      const meta = playerById.get(pid);
      if (!meta) continue;
      index[a.id] = {
        playerId: pid,
        firstName: meta.firstName,
        lastName: meta.lastName,
        position: meta.position,
        teamId: meta.teamId,
      };
    }
    await chrome.storage.local.set({
      [STORAGE_KEYS.playerIndex]: index,
      [STORAGE_KEYS.playerIndexAt]: new Date().toISOString(),
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

async function loadPicks(): Promise<PickRow[]> {
  const r = await chrome.storage.local.get(STORAGE_KEYS.picks);
  return (r[STORAGE_KEYS.picks] as PickRow[] | undefined) ?? [];
}

async function loadTournamentFilter(): Promise<string | null> {
  const r = await chrome.storage.local.get(STORAGE_KEYS.tournamentFilter);
  const v = r[STORAGE_KEYS.tournamentFilter];
  if (v === undefined || v === null || v === "") return null;
  return String(v);
}

async function loadPlayerIndex(): Promise<Record<string, PlayerIndexEntry>> {
  const r = await chrome.storage.local.get(STORAGE_KEYS.playerIndex);
  return (r[STORAGE_KEYS.playerIndex] as Record<string, PlayerIndexEntry> | undefined) ?? {};
}

async function loadImportedAt(): Promise<string | null> {
  const r = await chrome.storage.local.get(STORAGE_KEYS.importedAt);
  const v = r[STORAGE_KEYS.importedAt];
  return v ? String(v) : null;
}

function labelForAppearance(
  appearanceId: string,
  picks: PickRow[],
  index: Record<string, PlayerIndexEntry>,
): string | null {
  const ix = index[appearanceId];
  if (ix) {
    const name = [ix.firstName, ix.lastName].filter(Boolean).join(" ").trim();
    const parts = [name, ix.position].filter(Boolean);
    return parts.join(" · ") || null;
  }
  const fromCsv = picks.find((p) => p.appearance === appearanceId);
  if (fromCsv) {
    const name = [fromCsv.firstName, fromCsv.lastName].filter(Boolean).join(" ").trim();
    const parts = [name, fromCsv.position, fromCsv.team].filter(Boolean);
    return parts.join(" · ") || null;
  }
  return null;
}

async function snapshot(): Promise<BgResponse & { type: "SNAPSHOT" }> {
  const picks = await loadPicks();
  const tournamentFilter = await loadTournamentFilter();
  const { denominator, exposureByAppearance } = computeExposure(picks, tournamentFilter);
  const playerIndex = await loadPlayerIndex();
  return {
    type: "SNAPSHOT",
    payload: {
      picks,
      tournamentFilter,
      importedAt: await loadImportedAt(),
      denominator,
      exposureByAppearance,
      playerIndex,
    },
  };
}

async function mergeLivePick(hint: LivePickHint): Promise<void> {
  const appearance = hint.appearanceIds[0];
  const draftEntry = hint.draftEntryIds[0];
  if (!appearance || !draftEntry) return;
  const picks = await loadPicks();
  const dup = picks.some((p) => p.draftEntry === draftEntry && p.appearance === appearance);
  if (dup) return;
  const tf = await loadTournamentFilter();
  const tournamentForLive = tf ?? "";
  const index = await loadPlayerIndex();
  const meta = index[appearance];
  picks.push({
    draftEntry,
    appearance,
    tournament: tournamentForLive,
    firstName: meta?.firstName ?? "",
    lastName: meta?.lastName ?? "",
    position: meta?.position ?? "",
    team: "",
    pickNumber: "",
  });
  await chrome.storage.local.set({ [STORAGE_KEYS.picks]: picks });
}

async function dispatch(req: BgRequest): Promise<BgResponse> {
  switch (req.type) {
    case "IMPORT_CSV": {
      try {
        const { rows, warnings } = parseExposureCsv(req.payload.csvText);
        await chrome.storage.local.set({
          [STORAGE_KEYS.picks]: rows,
          [STORAGE_KEYS.tournamentFilter]: req.payload.tournamentFilter ?? null,
          [STORAGE_KEYS.importedAt]: new Date().toISOString(),
        });
        return { type: "IMPORT_CSV_RESULT", payload: { ok: true, warnings } };
      } catch (e) {
        return {
          type: "IMPORT_CSV_RESULT",
          payload: { ok: false, error: e instanceof Error ? e.message : String(e) },
        };
      }
    }
    case "GET_SNAPSHOT":
      return snapshot();
    case "REFRESH_PLAYER_INDEX": {
      const r = await refreshPlayerIndex();
      return r.ok
        ? { type: "REFRESH_PLAYER_INDEX_RESULT", payload: { ok: true } }
        : { type: "REFRESH_PLAYER_INDEX_RESULT", payload: { ok: false, error: r.error } };
    }
    case "LOOKUP": {
      const picks = await loadPicks();
      const tournamentFilter = await loadTournamentFilter();
      const { denominator, exposureByAppearance } = computeExposure(picks, tournamentFilter);
      const id = req.payload.appearanceId;
      const c = exposureByAppearance[id] ?? 0;
      const playerIndex = await loadPlayerIndex();
      return {
        type: "LOOKUP_RESULT",
        payload: {
          appearanceId: id,
          count: c,
          denominator,
          pct: exposurePercent(c, denominator),
          label: labelForAppearance(id, picks, playerIndex),
        },
      };
    }
    case "SET_API_SETTINGS": {
      await chrome.storage.local.set({ [STORAGE_KEYS.apiSettings]: req.payload });
      return { type: "OK" };
    }
    case "SET_TOURNAMENT_FILTER": {
      await chrome.storage.local.set({
        [STORAGE_KEYS.tournamentFilter]: req.payload.tournamentFilter,
      });
      return { type: "OK" };
    }
    case "REPORT_LIVE_PICK": {
      await mergeLivePick(req.payload.hint);
      return { type: "OK" };
    }
    default: {
      const _exhaustive: never = req;
      void _exhaustive;
      return { type: "OK" };
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("refreshPlayerIndex", { periodInMinutes: 240 });
  void refreshPlayerIndex();
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.create("refreshPlayerIndex", { periodInMinutes: 240 });
});

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "refreshPlayerIndex") void refreshPlayerIndex();
});

chrome.runtime.onMessage.addListener(
  (message: BgRequest, _sender, sendResponse: (r: BgResponse) => void) => {
    void dispatch(message).then(sendResponse);
    return true;
  },
);
