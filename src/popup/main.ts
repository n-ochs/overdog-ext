import { computeExposure, uniqueTournaments } from "../shared/exposure.js";
import type { BgRequest, BgResponse } from "../shared/messages.js";
import { computeSearchHits, type ExposureSearchHit } from "../shared/search-hits.js";
import type { PickRow } from "../shared/types.js";

const $ = (sel: string) => document.querySelector(sel) as HTMLElement;

const fileEl = $("#file") as HTMLInputElement;
const pasteBtn = $("#pasteBtn") as HTMLButtonElement;
const tourneyEl = $("#tourney") as HTMLSelectElement;
const refreshBtn = $("#refreshPlayers") as HTMLButtonElement;
const indexMeta = $("#indexMeta") as HTMLSpanElement;
const searchEl = $("#search") as HTMLInputElement;
const resultsEl = $("#results") as HTMLUListElement;
const detail = $("#detail") as HTMLElement;
const detailName = $("#detailName") as HTMLElement;
const detailPct = $("#detailPct") as HTMLElement;
const detailSub = $("#detailSub") as HTMLElement;
const statusEl = $("#status") as HTMLElement;
const dataLoadedEl = document.querySelector("#dataLoaded") as HTMLElement | null;

function setStatus(msg: string, err = false) {
  statusEl.textContent = msg;
  statusEl.classList.toggle("err", err);
}

function scopeSummaryLabel(filter: string | null): string {
  if (!filter) return "All tournaments (every row in your CSV counts)";
  return `Only “${filter}”`;
}

function updateDataLoadedBanner(rows: number, entries: number, filter: string | null) {
  if (!dataLoadedEl) return;
  if (rows === 0) {
    dataLoadedEl.hidden = true;
    dataLoadedEl.textContent = "";
    return;
  }
  dataLoadedEl.hidden = false;
  dataLoadedEl.textContent = `Loaded ${rows} pick rows · ${entries} entries in current scope · ${scopeSummaryLabel(filter)}`;
}

async function send<T extends BgResponse>(req: BgRequest): Promise<T> {
  return chrome.runtime.sendMessage(req) as Promise<T>;
}

type Snapshot = Extract<BgResponse, { type: "SNAPSHOT" }>["payload"];

let latest: Snapshot | null = null;

function rebuildTournamentOptions(rows: PickRow[]) {
  const opts = uniqueTournaments(rows);
  tourneyEl.innerHTML = "";
  const all = document.createElement("option");
  all.value = "";
  all.textContent = "All tournaments — use entire CSV";
  tourneyEl.appendChild(all);
  for (const t of opts) {
    const o = document.createElement("option");
    o.value = t;
    o.textContent = t;
    tourneyEl.appendChild(o);
  }
}

async function refreshSnapshot(selectTournament?: string | null) {
  const snap = await send<Extract<BgResponse, { type: "SNAPSHOT" }>>({ type: "GET_SNAPSHOT" });
  if (snap.type !== "SNAPSHOT") {
    setStatus("Could not load snapshot.", true);
    return;
  }
  latest = snap.payload;
  rebuildTournamentOptions(snap.payload.picks);
  if (selectTournament !== undefined) {
    const v = selectTournament ?? "";
    tourneyEl.value = Array.from(tourneyEl.options).some((o) => o.value === v) ? v : "";
  } else {
    tourneyEl.value = snap.payload.tournamentFilter ?? "";
  }
  const idxTime = await chrome.storage.local.get("overdog_player_index_at_v1");
  const at = idxTime.overdog_player_index_at_v1;
  indexMeta.textContent = at ? `Index updated ${new Date(String(at)).toLocaleString()}` : "No index yet";
  const filter = tourneyEl.value || null;
  const { denominator } = computeExposure(snap.payload.picks, filter);
  const rows = snap.payload.picks.length;
  updateDataLoadedBanner(rows, denominator, filter);
  setStatus(
    rows === 0
      ? "No picks in storage yet — import your Underdog CSV above."
      : `Ready: ${rows} pick rows, ${denominator} entries. Scope: ${scopeSummaryLabel(filter)}. Change scope with the dropdown below if needed.`,
  );
  renderResults(runSearch(searchEl.value));
}

async function importCsvText(text: string) {
  const tournamentFilter = tourneyEl.value ? tourneyEl.value : null;
  const res = await send<Extract<BgResponse, { type: "IMPORT_CSV_RESULT" }>>({
    type: "IMPORT_CSV",
    payload: { csvText: text, tournamentFilter },
  });
  if (res.type !== "IMPORT_CSV_RESULT") {
    setStatus("Unexpected import response.", true);
    return;
  }
  if (!res.payload.ok) {
    setStatus(res.payload.error, true);
    return;
  }
  const warns = res.payload.warnings;
  setStatus(
    warns.length
      ? `Upload saved. ${warns.slice(0, 3).join(" ")} — check tournament scope below.`
      : "Upload saved — pick rows are stored. Adjust tournament scope below if you want to filter.",
  );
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
      setStatus("Clipboard empty.", true);
      return;
    }
    await importCsvText(text);
  } catch {
    setStatus("Clipboard read denied.", true);
  }
});

tourneyEl.addEventListener("change", async () => {
  const v = tourneyEl.value || null;
  await send({ type: "SET_TOURNAMENT_FILTER", payload: { tournamentFilter: v } });
  await refreshSnapshot(v);
});

refreshBtn.addEventListener("click", async () => {
  setStatus("Refreshing player index…");
  const r = await send<Extract<BgResponse, { type: "REFRESH_PLAYER_INDEX_RESULT" }>>({
    type: "REFRESH_PLAYER_INDEX",
  });
  if (r.type !== "REFRESH_PLAYER_INDEX_RESULT") {
    setStatus("Unexpected refresh response.", true);
    return;
  }
  if (!r.payload.ok) {
    setStatus(r.payload.error, true);
    return;
  }
  setStatus("Player index refreshed.");
  await refreshSnapshot();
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
    li.dataset.id = h.id;
    const left = document.createElement("span");
    left.textContent = h.label;
    const right = document.createElement("span");
    right.className = "pct-pill";
    right.textContent = `${h.pct.toFixed(1)}%`;
    li.appendChild(left);
    li.appendChild(right);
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
  const t = (e.target as HTMLElement).closest("li") as HTMLLIElement | null;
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

void refreshSnapshot();
