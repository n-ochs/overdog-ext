# Overdog Exposure Assistant

Chrome **Manifest V3** extension for **[Underdog Fantasy](https://underdogfantasy.com/)** best-ball drafters: track how often a player (**appearance** UUID) shows up across your **entries**, as a share of distinct teams. Data comes from your **CSV export**, optional **live draft** hints via an injected `fetch` bridge, and the public **stats API** for names and positions.

## Requirements

- **Node.js** 20 or newer
- **[pnpm](https://pnpm.io/)** 10.x — with [Corepack](https://nodejs.org/api/corepack.html): `corepack enable` then `corepack prepare pnpm@10.11.0 --activate` (version is also pinned in `package.json` under `packageManager`).

## Setup

```bash
pnpm install
pnpm run build
```

Output goes to **`dist/`**. In Chrome, open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked** → select the **`dist`** folder.

For iterative work: `pnpm run watch` rebuilds on change; reload the extension in `chrome://extensions` after each build.

## Using the extension

**Toolbar popup:** Click the **puzzle** (extensions) menu → **Overdog Exposure Assistant**, or pin the extension and click its icon.

**Detached window (stays open while you browse):** In the toolbar popup, click **Open in separate window**. That opens the same UI in its own Chrome window and focuses it again if you already have one open. Close that window when you are finished.

The **in-page overlay** on **underdogfantasy.com** is separate: hover draft UI that exposes appearance UUIDs to see exposure; you can move or minimize it without opening the popup or detached window.

## What it does

| Area | Behavior |
|------|------------|
| **Popup / detached window** | Import exposure CSV, tournament scope, player search, refresh player index from stats API; optional **separate window** so the UI stays open while you browse. |
| **In-page overlay** | On Underdog sites, hover elements that expose appearance UUIDs to see exposure %; panel is movable and its UI state is persisted. |
| **Background** | `chrome.storage.local`, snapshots, API-backed player map, live-pick merge. |
| **Inject script** | Page-world `fetch` wrapper that posts draft-like responses to the content script (heuristic). |

Use only **your own** exports and public endpoints, in line with **Underdog’s Terms of Use**.

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm install` | Install dependencies. |
| `pnpm run build` | Production bundle to `dist/`. |
| `pnpm run watch` | Rebuild on file changes. |
| `pnpm test` | Run Vitest once. |
| `pnpm run test:watch` | Vitest watch mode. |
| `pnpm run test:coverage` | Tests with coverage (report under `coverage/`). |

## Contributing

Product context, contest rules summary, architecture, and testing expectations for agents and humans are in **[`AGENTS.md`](./AGENTS.md)**.
