# AGENTS.md — Overdog Exposure Assistant

Guides AI/human contributors working in this repo: product context, rules of the contests we support, what the extension does, and **how we keep quality high (tests + coverage)**.

## What this project is

A **Chrome Manifest V3 extension** that helps **[Underdog Fantasy](https://underdogfantasy.com/)** best-ball drafters track **portfolio exposure**: how often a given player (slate **appearance** UUID) appears across their **entries** (draft / draft-entry IDs), as a **percentage of distinct teams**.

Data sources:

1. **CSV export** of the user’s own picks (from Underdog).
2. **Optional live updates** via a page-injected `fetch` hook that infers picks from JSON responses (heuristic; may need tuning as APIs change).
3. **Public stats API** (`stats.underdogfantasy.com`) for **players** and **appearances** to resolve appearance IDs to names/positions.

Storage is **`chrome.storage.local`** (no separate server). Optional **BYO AI** settings and API key live under `STORAGE_KEYS.aiAssistant` and are **not** included in content-script snapshots.

---

## Contest context: Best Ball Mania–style tournaments (summary)

Underdog **best ball** drafts use **snake drafts**; after the draft, **there are no waivers, trades, or lineup changes**. Each NFL week, the platform **automatically starts** each entry’s highest scorers at each required position; only those scores count.

Tournaments are **structured in rounds** (e.g. Round 1 = many small groups; top entries advance; later rounds are larger combined groups until a final). **Regular-season** prizes may apply before playoff rounds; **round lengths** map to **NFL weeks** (e.g. Round 1 over weeks 1–14, later rounds single-week). Exact payout tables and dates are on Underdog’s official rules for each contest.

**For this extension**, the detailed payout ladder matters less than:

- One **CSV row = one pick** on one **entry**.
- **`Appearance`** column = slate appearance id (links to stats API).
- **`Draft Entry`** = one roster/team in the user’s export.
- **`Tournament`** (and related columns) scopes which rows count toward exposure when the user filters in the popup.

Always respect **Underdog’s Terms of Use** and use only **your own** exports and public endpoints.

---

## Goals of the overlay and extension

| Piece | Goal |
|--------|------|
| **Popup / detached window** | Same UI as toolbar **action popup** or **separate Chrome window**; import CSV; **tournament scope** (friendly names for UUID-like `Tournament` column values via `tournamentLabels` storage); player index refresh; search (`name | position | team` list) with debounced, sorted results. |
| **In-page overlay** | **Movable, minimizable** panel (Shadow DOM) over `underdogfantasy.com`: on hover, detect appearance UUIDs near the cursor and show **exposure %** and counts; persist **position / minimized / hidden** in storage; FAB chip to restore when hidden. |
| **Background** | Store picks, filters, player index; serve snapshots and lookups; optional **alarms** to refresh the player index; merge heuristic **live pick** hints. |
| **Inject script** | Wrap `window.fetch`, post hints for draft-like JSON to the content script (debounced). |

Non-goals unless explicitly asked: cloud sync, multi-account backends, scraping other users’ drafts.

---

## Architecture (high level)

```text
popup (import / search)  ──messages──▶  background (storage, API fetch)
content script (overlay)  ──messages──▶  background
page world (inject.js)    ──postMessage──▶  content ──messages──▶  background
stats.underdogfantasy.com ◀──────── fetch ────────  background
```

Important **shared** modules (prefer tests here): `src/shared/exposure.ts`, `src/shared/search-hits.ts`, `src/shared/live-pick-hint.ts`, `src/shared/clamp.ts`, `src/shared/messages.ts`, `src/shared/types.ts`.

---

## Package manager

This repo uses **[pnpm](https://pnpm.io/)** only. The lockfile is **`pnpm-lock.yaml`**; do not commit **`package-lock.json`** or **`yarn.lock`**. The `packageManager` field in `package.json` pins a pnpm version for Corepack-compatible workflows.

Enable pnpm via Corepack: `corepack enable` then `corepack prepare pnpm@10.11.0 --activate`, or install pnpm globally.

---

## Testing & coverage expectations

**Default rule for agents:** When you add or change behavior, **add or update tests in the same change** whenever the code is testable without mocking core logic (we prefer **real** CSV fixtures, **real** `fetch` to public stats URLs where practical, and **real** Papa Parse / JSON parsing).

- Run **`pnpm test`** before considering work done.
- Run **`pnpm test:coverage`** before merge-worthy changes; HTML report is written under **`coverage/`** (gitignored).

### Coverage scope (enforced)

Vitest **`coverage.thresholds`** apply to **`src/shared/**/*.ts` only** — the **pure** logic (CSV, exposure math, search ordering, pick-hint extraction, `clamp`, message constants). Extension **entrypoints** (`background`, `content`, `popup`, page **`inject`**) depend on `chrome.*`, the DOM, and page `window`; they are **not** counted toward thresholds so CI stays honest without brittle mocks.

**Aim:** keep **statement/line coverage in the high 90s** on `src/shared/**` as it grows. **Branch coverage** should stay **≥ 60%** (raising over time is welcome). When you add logic under `shared/`, **add tests**; if you add chrome-only glue, **extract helpers into `shared/`** when it keeps the code testable.

If thresholds fail, **add tests** (or split pure logic) rather than lowering bars without a maintainer decision.

---

## Commands

| Command | Purpose |
|---------|---------|
| `pnpm install` | Install dependencies (creates/updates `pnpm-lock.yaml`). |
| `pnpm run build` | Production bundle to `dist/` (load unpacked in Chrome). |
| `pnpm run watch` | Rebuild on change. |
| `pnpm test` | Vitest once. |
| `pnpm run test:watch` | Vitest watch mode. |
| `pnpm run test:coverage` | Vitest with coverage report. |

---

## File map (indicative)

- `AGENTS.md` — contributor / AI agent context (this file)
- `src/background/index.ts` — service worker  
- `src/popup/main.ts`, `popup.html`, `src/popup/popup.css` — popup UI  
- `src/content/draft.ts` — overlay mount + hover lookup + live hints bridge  
- `src/content/draggable-overlay.ts` — draggable/minimize/hide panel + FAB  
- `src/content/inject.ts` — page `fetch` wrapper (built as `inject.js`)  
- `src/shared/*` — parsing, exposure math, search sorting, pick hints, `clamp`  
- `test/**` — Vitest specs + fixtures  

---

## Vue / UI frameworks

The overlay and popup are **vanilla TS + DOM** to keep content-script weight low. If the UI grows (tabs, large tables), migrating the overlay shell to **Vue** (author preference) or **Solid** is acceptable; **React** is intentionally avoided as too heavy for this use case. Any migration should preserve Shadow DOM isolation and storage behavior, and **add/adjust tests** for extracted logic.
