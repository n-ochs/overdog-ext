import type { BgRequest, BgResponse, InjectToPageMessage } from "../shared/messages.js";
import { INJECT_MSG_SOURCE } from "../shared/messages.js";
import { mountDraggableExposureOverlay } from "./draggable-overlay.js";

let livePickDebounce: number | undefined;

function injectScript(): void {
  const src = chrome.runtime.getURL("inject.js");
  const s = document.createElement("script");
  s.src = src;
  s.onload = () => s.remove();
  (document.head || document.documentElement).appendChild(s);
}

injectScript();

window.addEventListener("message", (ev: MessageEvent) => {
  if (ev.source !== window) return;
  const d = ev.data as Partial<InjectToPageMessage>;
  if (d.source !== INJECT_MSG_SOURCE || d.kind !== "live_pick_hint" || !d.hint) return;
  const hint = d.hint;
  window.clearTimeout(livePickDebounce);
  livePickDebounce = window.setTimeout(() => {
    const req: BgRequest = { type: "REPORT_LIVE_PICK", payload: { hint } };
    void chrome.runtime.sendMessage(req);
  }, 450);
});

const uuidInString = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function extractUuidFromElement(start: Element | null): string | null {
  let cur: Element | null = start;
  for (let depth = 0; depth < 12 && cur; depth++, cur = cur.parentElement) {
    for (const attr of cur.getAttributeNames()) {
      const val = cur.getAttribute(attr);
      if (!val) continue;
      const m = val.match(uuidInString);
      if (m) return m[0];
    }
  }
  return null;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

void (async () => {
  const overlay = await mountDraggableExposureOverlay();
  let lastId: string | null = null;
  let hoverTimer: number | null = null;

  document.addEventListener(
    "mousemove",
    (e) => {
      const id = extractUuidFromElement(e.target as Element);
      if (id === lastId) return;
      lastId = id;
      if (hoverTimer !== null) window.clearTimeout(hoverTimer);
      hoverTimer = window.setTimeout(() => {
        void (async () => {
          const cur = lastId;
          if (!cur) {
            overlay.setBodyHtml(
              escapeHtml(
                "Hover a pick on the draft page — we need an Underdog player id in the page near your cursor (layout-dependent).",
              ),
            );
            return;
          }
          const res = (await chrome.runtime.sendMessage({
            type: "LOOKUP",
            payload: { appearanceId: cur },
          } satisfies BgRequest)) as BgResponse;
          if (res.type !== "LOOKUP_RESULT") {
            overlay.setBodyText("Lookup failed.");
            return;
          }
          const { pct, count, denominator, label } = res.payload;
          const name = label ?? `${cur.slice(0, 8)}…`;
          overlay.setBodyHtml(`
          <div style="opacity:.88;margin-bottom:4px">${escapeHtml(name)}</div>
          <div style="font-size:20px;font-weight:760">${pct.toFixed(1)}%</div>
          <div style="opacity:.74;margin-top:4px;font-size:12px">${count} / ${denominator} entries</div>
        `);
        })();
      }, 140);
    },
    true,
  );
})();
