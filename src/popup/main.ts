import { buildExposureSummaryForAi } from "../shared/ai-context.js";
import { computeExposure, uniqueTournaments } from "../shared/exposure.js";
import type { BgRequest, BgResponse } from "../shared/messages.js";
import { computeSearchHits, type ExposureSearchHit } from "../shared/search-hits.js";
import { isLikelyTournamentUuid, tournamentDisplayName } from "../shared/tournaments.js";
import type { AiAssistantSettingsV1, PickRow } from "../shared/types.js";
import { DEFAULT_AI_ASSISTANT, STORAGE_KEYS } from "../shared/types.js";

const $ = (sel: string) => document.querySelector(sel) as HTMLElement;

const tourneySlotDash = document.querySelector("#tourneySlotDash") as HTMLElement;
const tourneySlotSettings = document.querySelector("#tourneySlotSettings") as HTMLElement;
const tourneyEl = document.querySelector("#tourney") as HTMLSelectElement;

const viewDashboard = document.querySelector("#view-dashboard") as HTMLElement;
const viewSettings = document.querySelector("#view-settings") as HTMLElement;

const btnSnapshotRefresh = document.querySelector("#btnSnapshotRefresh") as HTMLButtonElement;
const btnSettings = document.querySelector("#btnSettings") as HTMLButtonElement;
const btnBackFromSettings = document.querySelector("#btnBackFromSettings") as HTMLButtonElement;
const btnCloseWindow = document.querySelector("#btnCloseWindow") as HTMLButtonElement;

const fileEl = $("#file") as HTMLInputElement;
const pasteBtn = $("#pasteBtn") as HTMLButtonElement;
const refreshBtn = $("#refreshPlayers") as HTMLButtonElement;
const indexMeta = $("#indexMeta") as HTMLSpanElement;
const searchEl = $("#search") as HTMLInputElement;
const resultsEl = $("#results") as HTMLUListElement;
const detail = $("#detail") as HTMLElement;
const detailName = $("#detailName") as HTMLElement;
const detailPct = $("#detailPct") as HTMLElement;
const detailSub = $("#detailSub") as HTMLElement;
const statusEl = $("#status") as HTMLElement;
const settingsStatusEl = document.querySelector("#settingsStatus") as HTMLElement | null;

const dataLoadedEl = document.querySelector("#dataLoaded") as HTMLElement | null;
const tournamentNamePanel = document.querySelector("#tournamentNamePanel") as HTMLElement | null;
const tournamentNameFields = document.querySelector("#tournamentNameFields") as HTMLElement | null;

const openHintEl = document.querySelector("#openHint") as HTMLParagraphElement;
const openDetachedBtn = document.querySelector("#openDetachedBtn") as HTMLButtonElement;

const panelPlayers = document.querySelector("#panel-players") as HTMLElement;
const panelAssistant = document.querySelector("#panel-assistant") as HTMLElement;
const aiQuestion = document.querySelector("#aiQuestion") as HTMLTextAreaElement;
const aiReply = document.querySelector("#aiReply") as HTMLElement;
const btnAiAsk = document.querySelector("#btnAiAsk") as HTMLButtonElement;

const aiKey = document.querySelector("#aiKey") as HTMLInputElement;
const aiBase = document.querySelector("#aiBase") as HTMLInputElement;
const aiModel = document.querySelector("#aiModel") as HTMLInputElement;
const btnSaveAi = document.querySelector("#btnSaveAi") as HTMLButtonElement;

const dashContextPill = document.querySelector("#dashContextPill") as HTMLElement;

const isDetachedWindow =
  new URLSearchParams(window.location.search).get("mode") === "window";

if (isDetachedWindow) {
  document.body.classList.add("is-detached");
}
openDetachedBtn.hidden = isDetachedWindow;

let uiPanel: "dashboard" | "settings" = "dashboard";

function placeTourneySelect(slot: "dash" | "settings") {
  const parent = slot === "dash" ? tourneySlotDash : tourneySlotSettings;
  parent.appendChild(tourneyEl);
}

function setOpenHints() {
  if (isDetachedWindow) {
    openHintEl.textContent =
      "Detached window — keep it on another monitor if you like. (Chrome cannot make it always-on-top.)";
  } else {
    openHintEl.innerHTML =
      "Import your CSV below, or open a <strong>separate window</strong> so this UI stays available while you browse.";
  }
}
setOpenHints();

function setStatus(msg: string, err = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle("err", err);
}

function setSettingsStatus(msg: string, err = false) {
  if (!settingsStatusEl) return;
  settingsStatusEl.textContent = msg;
  settingsStatusEl.classList.toggle("err", err);
}

function scopeSummaryLabel(filter: string | null, labels: Record<string, string>): string {
  if (!filter) return "All tournaments";
  return tournamentDisplayName(filter, labels);
}

function updateDataLoadedBanner(
  rows: number,
  entries: number,
  filter: string | null,
  labels: Record<string, string>,
) {
  if (!dataLoadedEl) return;
  if (rows === 0) {
    dataLoadedEl.hidden = true;
    dataLoadedEl.textContent = "";
    return;
  }
  dataLoadedEl.hidden = false;
  dataLoadedEl.textContent = `Saved ${rows} pick rows · ${entries} entries · ${scopeSummaryLabel(filter, labels)}`;
}

function updateDashContextPill(
  rows: number,
  entries: number,
  filter: string | null,
  labels: Record<string, string>,
) {
  if (rows === 0) {
    dashContextPill.textContent = "No picks loaded — open Settings to import.";
    return;
  }
  dashContextPill.textContent = `${entries} entries · ${rows} pick rows · ${scopeSummaryLabel(filter, labels)}`;
}

async function send<T extends BgResponse>(req: BgRequest): Promise<T> {
  return chrome.runtime.sendMessage(req) as Promise<T>;
}

type Snapshot = Extract<BgResponse, { type: "SNAPSHOT" }>["payload"];

let latest: Snapshot | null = null;

const labelSaveTimers = new Map<string, number>();

function renderTournamentLabelRows(rows: PickRow[], labels: Record<string, string>) {
  if (!tournamentNamePanel || !tournamentNameFields) return;
  const uuidTourneys = uniqueTournaments(rows).filter(isLikelyTournamentUuid);
  if (uuidTourneys.length === 0) {
    tournamentNamePanel.hidden = true;
    tournamentNameFields.innerHTML = "";
    return;
  }
  tournamentNamePanel.hidden = false;
  tournamentNameFields.innerHTML = "";
  for (const raw of uuidTourneys) {
    const wrap = document.createElement("div");
    wrap.className = "tourney-label-row";
    const short = document.createElement("div");
    short.className = "tourney-label-meta";
    short.textContent = `ID ${raw.slice(0, 8)}…`;
    const input = document.createElement("input");
    input.type = "text";
    input.className = "tourney-label-input";
    input.placeholder = "e.g. Best Ball Mania VI";
    input.value = labels[raw] ?? "";
    input.addEventListener("input", () => {
      const v = input.value;
      window.clearTimeout(labelSaveTimers.get(raw));
      labelSaveTimers.set(
        raw,
        window.setTimeout(() => {
          void persistTournamentLabels({ [raw]: v });
        }, 450),
      );
    });
    wrap.appendChild(short);
    wrap.appendChild(input);
    tournamentNameFields.appendChild(wrap);
  }
}

async function persistTournamentLabels(labels: Record<string, string>) {
  await send({ type: "SET_TOURNAMENT_LABELS", payload: { labels } });
  if (!latest) return;
  const next = { ...latest.tournamentLabels };
  for (const [k, v] of Object.entries(labels)) {
    const t = v.trim();
    if (t) next[k] = t;
    else delete next[k];
  }
  latest.tournamentLabels = next;
  const sel = tourneyEl.value;
  rebuildTournamentOptions(latest.picks, next);
  tourneyEl.value = Array.from(tourneyEl.options).some((o) => o.value === sel) ? sel : "";
  const filter = tourneyEl.value || null;
  const { denominator } = computeExposure(latest.picks, filter);
  updateDataLoadedBanner(latest.picks.length, denominator, filter, next);
  updateDashContextPill(latest.picks.length, denominator, filter, next);
  setStatus(
    latest.picks.length === 0
      ? ""
      : `Ready — ${latest.picks.length} rows, ${denominator} entries (${scopeSummaryLabel(filter, next)})`,
  );
  renderResults(runSearch(searchEl.value));
}

function rebuildTournamentOptions(rows: PickRow[], labels: Record<string, string>) {
  const opts = uniqueTournaments(rows);
  tourneyEl.innerHTML = "";
  const all = document.createElement("option");
  all.value = "";
  all.textContent = "All tournaments";
  tourneyEl.appendChild(all);
  for (const t of opts) {
    const o = document.createElement("option");
    o.value = t;
    o.textContent = tournamentDisplayName(t, labels);
    tourneyEl.appendChild(o);
  }
}

function syncChromeUi() {
  const hasData = latest !== null && latest.picks.length > 0;
  if (!hasData) {
    uiPanel = "settings";
    viewDashboard.hidden = true;
    viewSettings.hidden = false;
    placeTourneySelect("settings");
    btnSettings.hidden = true;
    btnBackFromSettings.hidden = true;
    return;
  }
  btnSettings.hidden = false;
  if (uiPanel === "dashboard") {
    viewDashboard.hidden = false;
    viewSettings.hidden = true;
    placeTourneySelect("dash");
    btnBackFromSettings.hidden = true;
  } else {
    viewDashboard.hidden = true;
    viewSettings.hidden = false;
    placeTourneySelect("settings");
    btnBackFromSettings.hidden = false;
  }
}

async function refreshSnapshot(selectTournament?: string | null) {
  const snap = await send<Extract<BgResponse, { type: "SNAPSHOT" }>>({ type: "GET_SNAPSHOT" });
  if (snap.type !== "SNAPSHOT") {
    setStatus("Could not load snapshot.", true);
    return;
  }
  latest = snap.payload;
  rebuildTournamentOptions(snap.payload.picks, snap.payload.tournamentLabels);
  renderTournamentLabelRows(snap.payload.picks, snap.payload.tournamentLabels);
  if (selectTournament !== undefined) {
    const v = selectTournament ?? "";
    tourneyEl.value = Array.from(tourneyEl.options).some((o) => o.value === v) ? v : "";
  } else {
    tourneyEl.value = snap.payload.tournamentFilter ?? "";
  }
  const idxTime = await chrome.storage.local.get("overdog_player_index_at_v1");
  const at = idxTime.overdog_player_index_at_v1;
  indexMeta.textContent = at ? `Index: ${new Date(String(at)).toLocaleString()}` : "No index yet";
  const filter = tourneyEl.value || null;
  const { denominator } = computeExposure(snap.payload.picks, filter);
  const rows = snap.payload.picks.length;
  const labels = snap.payload.tournamentLabels;
  updateDataLoadedBanner(rows, denominator, filter, labels);
  updateDashContextPill(rows, denominator, filter, labels);
  if (rows === 0) {
    setStatus("");
    setSettingsStatus("Import a CSV to get started.");
  } else {
    setStatus(
      `${rows} pick rows · ${denominator} entries · ${scopeSummaryLabel(filter, labels)} — edit scope in Settings if needed.`,
    );
    setSettingsStatus("");
  }
  renderResults(runSearch(searchEl.value));
  syncChromeUi();
}

async function importCsvText(text: string) {
  const tournamentFilter = tourneyEl.value ? tourneyEl.value : null;
  const res = await send<Extract<BgResponse, { type: "IMPORT_CSV_RESULT" }>>({
    type: "IMPORT_CSV",
    payload: { csvText: text, tournamentFilter },
  });
  if (res.type !== "IMPORT_CSV_RESULT") {
    setSettingsStatus("Unexpected import response.", true);
    return;
  }
  if (!res.payload.ok) {
    setSettingsStatus(res.payload.error, true);
    return;
  }
  const warns = res.payload.warnings;
  setSettingsStatus(
    warns.length
      ? `Upload saved. ${warns.slice(0, 3).join(" ")}`
      : "Upload saved — open the Exposure tab to search.",
  );
  uiPanel = "dashboard";
  await refreshSnapshot(tournamentFilter);
}

fileEl.addEventListener("change", async () => {
  const f = fileEl.files?.[0];
  if (!f) return;
  const text = await f.text();
  await importCsvText(text);
  fileEl.value = "";
});

pasteBtn.addEventListener("click", async () => {
  try {
    const text = await navigator.clipboard.readText();
    if (!text.trim()) {
      setSettingsStatus("Clipboard empty.", true);
      return;
    }
    await importCsvText(text);
  } catch {
    setSettingsStatus("Clipboard read denied.", true);
  }
});

openDetachedBtn.addEventListener("click", async () => {
  setSettingsStatus("Opening window…", false);
  const r = await send<Extract<BgResponse, { type: "OPEN_DETACHED_WINDOW_RESULT" }>>({
    type: "OPEN_DETACHED_WINDOW",
  });
  if (r.type !== "OPEN_DETACHED_WINDOW_RESULT") {
    setSettingsStatus("Could not open window.", true);
    return;
  }
  if (!r.payload.ok) {
    setSettingsStatus(r.payload.error, true);
    return;
  }
  setSettingsStatus(
    isDetachedWindow ? "Brought window to front." : "Detached window opened.",
    false,
  );
});

btnSnapshotRefresh.addEventListener("click", () => {
  void refreshSnapshot();
});

btnSettings.addEventListener("click", () => {
  uiPanel = "settings";
  syncChromeUi();
});

btnBackFromSettings.addEventListener("click", () => {
  uiPanel = "dashboard";
  syncChromeUi();
});

btnCloseWindow.addEventListener("click", () => {
  window.close();
});

tourneyEl.addEventListener("change", async () => {
  const v = tourneyEl.value || null;
  await send({ type: "SET_TOURNAMENT_FILTER", payload: { tournamentFilter: v } });
  await refreshSnapshot(v);
});

refreshBtn.addEventListener("click", async () => {
  setSettingsStatus("Refreshing player index…", false);
  const r = await send<Extract<BgResponse, { type: "REFRESH_PLAYER_INDEX_RESULT" }>>({
    type: "REFRESH_PLAYER_INDEX",
  });
  if (r.type !== "REFRESH_PLAYER_INDEX_RESULT") {
    setSettingsStatus("Unexpected refresh response.", true);
    return;
  }
  if (!r.payload.ok) {
    setSettingsStatus(r.payload.error, true);
    return;
  }
  setSettingsStatus("Player index refreshed.", false);
  await refreshSnapshot();
});

document.querySelectorAll(".subtab").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = (btn as HTMLButtonElement).dataset.tab;
    document.querySelectorAll(".subtab").forEach((b) => {
      b.classList.toggle("active", b === btn);
    });
    const isPlayers = tab === "players";
    panelPlayers.hidden = !isPlayers;
    panelAssistant.hidden = isPlayers;
  });
});

function runSearch(q: string): ExposureSearchHit[] {
  if (!latest) return [];
  return computeSearchHits(
    latest.picks,
    latest.playerIndex,
    tourneyEl.value || null,
    q,
  );
}

function renderResults(hits: ExposureSearchHit[]) {
  resultsEl.innerHTML = "";
  for (const h of hits) {
    const li = document.createElement("li");
    li.className = "hit-row";
    li.dataset.id = h.id;
    const name = document.createElement("span");
    name.className = "hit-name";
    name.textContent = h.name;
    const sep1 = document.createElement("span");
    sep1.className = "hit-sep";
    sep1.textContent = "|";
    const pos = document.createElement("span");
    pos.className = "hit-pos";
    pos.textContent = h.position.trim() || "—";
    const sep2 = document.createElement("span");
    sep2.className = "hit-sep";
    sep2.textContent = "|";
    const team = document.createElement("span");
    team.className = "hit-team";
    team.textContent = h.team.trim() || "—";
    const pct = document.createElement("span");
    pct.className = "pct-pill";
    pct.textContent = `${h.pct.toFixed(1)}%`;
    li.append(name, sep1, pos, sep2, team, pct);
    resultsEl.appendChild(li);
  }
}

let searchTimer: number | undefined;
searchEl.addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    renderResults(runSearch(searchEl.value));
  }, 120);
});

resultsEl.addEventListener("click", async (e) => {
  const t = (e.target as HTMLElement).closest("li.hit-row") as HTMLLIElement | null;
  const id = t?.dataset.id;
  if (!id) return;
  const res = await send<Extract<BgResponse, { type: "LOOKUP_RESULT" }>>({
    type: "LOOKUP",
    payload: { appearanceId: id },
  });
  if (res.type !== "LOOKUP_RESULT") return;
  const { label, pct, count, denominator } = res.payload;
  detail.hidden = false;
  detailName.textContent = label ?? id;
  detailPct.textContent = `${pct.toFixed(1)}%`;
  detailSub.textContent = `${count} of ${denominator} entries`;
});

async function loadAiForm() {
  const raw = await chrome.storage.local.get(STORAGE_KEYS.aiAssistant);
  const v = raw[STORAGE_KEYS.aiAssistant] as Partial<AiAssistantSettingsV1> | undefined;
  const s =
    v && typeof v === "object" && v.version === 1
      ? (v as AiAssistantSettingsV1)
      : DEFAULT_AI_ASSISTANT;
  aiKey.value = s.apiKey ?? "";
  aiBase.value = s.baseUrl || DEFAULT_AI_ASSISTANT.baseUrl;
  aiModel.value = s.model || DEFAULT_AI_ASSISTANT.model;
}

btnSaveAi.addEventListener("click", async () => {
  const next: AiAssistantSettingsV1 = {
    version: 1,
    apiKey: aiKey.value.trim(),
    baseUrl: (aiBase.value.trim() || DEFAULT_AI_ASSISTANT.baseUrl).replace(/\/$/, ""),
    model: (aiModel.value.trim() || DEFAULT_AI_ASSISTANT.model).trim(),
  };
  await chrome.storage.local.set({ [STORAGE_KEYS.aiAssistant]: next });
  setSettingsStatus("AI settings saved.", false);
});

async function callAiAssistant(userQuestion: string): Promise<string> {
  const raw = await chrome.storage.local.get(STORAGE_KEYS.aiAssistant);
  const v = raw[STORAGE_KEYS.aiAssistant] as Partial<AiAssistantSettingsV1> | undefined;
  const settings: AiAssistantSettingsV1 =
    v && typeof v === "object" && v.version === 1
      ? (v as AiAssistantSettingsV1)
      : DEFAULT_AI_ASSISTANT;
  if (!settings.apiKey?.trim()) {
    throw new Error("Add an API key in Settings first.");
  }
  if (!latest || latest.picks.length === 0) {
    throw new Error("Import a CSV before running the assistant.");
  }
  const summary = buildExposureSummaryForAi(
    latest.picks,
    latest.playerIndex,
    tourneyEl.value || null,
    latest.tournamentLabels,
  );
  const base = settings.baseUrl.replace(/\/$/, "");
  const url = `${base}/chat/completions`;
  const body = {
    model: settings.model,
    messages: [
      {
        role: "system",
        content:
          "You help best-ball fantasy players interpret their own Underdog exposure export. Be concise with short bullets. Informational only; no promises about outcomes.",
      },
      {
        role: "user",
        content: `Exposure data (user's export):\n${summary}\n\nQuestion: ${userQuestion.trim() || "What stands out in this portfolio exposure?"}`,
      },
    ],
    temperature: 0.35,
    max_tokens: 700,
  };
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`API ${res.status}: ${t.slice(0, 240)}`);
  }
  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Empty model response");
  return text;
}

btnAiAsk.addEventListener("click", () => {
  setStatus("Thinking…", false);
  aiReply.hidden = true;
  void (async () => {
    try {
      const out = await callAiAssistant(aiQuestion.value);
      aiReply.textContent = out;
      aiReply.hidden = false;
      setStatus("Done.", false);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e), true);
    }
  })();
});

void loadAiForm();
void refreshSnapshot();
