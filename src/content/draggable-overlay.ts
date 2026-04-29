import { clamp } from "../shared/clamp.js";
import { STORAGE_KEYS } from "../shared/types.js";
import type { OverlayUiStateV1 } from "../shared/types.js";

const HOST_ID = "overdog-exposure-host";
const FAB_ID = "overdog-exposure-fab-host";

const DEFAULT_STATE: OverlayUiStateV1 = {
  version: 1,
  left: null,
  top: null,
  minimized: false,
  hidden: false,
};

async function loadState(): Promise<OverlayUiStateV1> {
  const raw = await chrome.storage.local.get(STORAGE_KEYS.overlayUi);
  const v = raw[STORAGE_KEYS.overlayUi] as OverlayUiStateV1 | undefined;
  if (!v || v.version !== 1) return { ...DEFAULT_STATE };
  return {
    version: 1,
    left: v.left ?? null,
    top: v.top ?? null,
    minimized: !!v.minimized,
    hidden: !!v.hidden,
  };
}

let saveTimer: number | undefined;
function scheduleSave(state: OverlayUiStateV1): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    void chrome.storage.local.set({ [STORAGE_KEYS.overlayUi]: state });
  }, 200);
}

export type ExposureOverlayHandles = {
  setBodyHtml: (html: string) => void;
  setBodyText: (text: string) => void;
};

/**
 * In-page panel: drag handle, minimize, hide + FAB restore. Vanilla DOM (no framework) to keep
 * the content script small; Vue/Solid could replace this module later if the UI grows.
 */
export async function mountDraggableExposureOverlay(): Promise<ExposureOverlayHandles> {
  let state = await loadState();

  let host = document.getElementById(HOST_ID) as HTMLElement | null;
  let fabWrap = document.getElementById(FAB_ID) as HTMLElement | null;

  if (!host) {
    host = document.createElement("div");
    host.id = HOST_ID;
    Object.assign(host.style, {
      position: "fixed",
      zIndex: "2147483647",
      fontFamily: "system-ui, sans-serif",
      fontSize: "13px",
      pointerEvents: "none",
    });
    document.documentElement.appendChild(host);
  }

  const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = `
    * { box-sizing: border-box; }
    .panel {
      pointer-events: auto;
      min-width: 280px;
      max-width: 360px;
      background: rgba(15, 18, 28, 0.96);
      color: #e8eaef;
      border-radius: 12px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45);
      overflow: hidden;
      line-height: 1.35;
    }
    .panel.minimized .body-wrap { display: none; }
    .titlebar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 10px;
      background: rgba(255, 255, 255, 0.04);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
    }
    .titlebar:active { cursor: grabbing; }
    .title {
      flex: 1;
      font-weight: 650;
      font-size: 12px;
      letter-spacing: 0.02em;
      opacity: 0.95;
    }
    .btn {
      pointer-events: auto;
      border: none;
      background: rgba(255, 255, 255, 0.08);
      color: #e8eaef;
      width: 26px;
      height: 26px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .btn:hover { background: rgba(255, 255, 255, 0.14); }
    .body-wrap { padding: 10px 12px 12px; }
    .body { font-size: 13px; }
  `;

  const panel = document.createElement("div");
  panel.className = "panel";

  const titlebar = document.createElement("div");
  titlebar.className = "titlebar";

  const title = document.createElement("div");
  title.className = "title";
  title.textContent = "Overdog exposure";

  const btnMin = document.createElement("button");
  btnMin.type = "button";
  btnMin.className = "btn";
  btnMin.title = "Minimize";
  btnMin.setAttribute("aria-label", "Minimize");
  btnMin.textContent = "−";

  const btnClose = document.createElement("button");
  btnClose.type = "button";
  btnClose.className = "btn";
  btnClose.title = "Hide (show again from corner chip)";
  btnClose.setAttribute("aria-label", "Hide overlay");
  btnClose.textContent = "×";

  titlebar.append(title, btnMin, btnClose);

  const bodyWrap = document.createElement("div");
  bodyWrap.className = "body-wrap";
  const body = document.createElement("div");
  body.className = "body";
  body.id = "body";
  body.textContent = "Hover draft rows — UUIDs in data-attributes are detected.";
  bodyWrap.appendChild(body);

  panel.append(titlebar, bodyWrap);

  shadow.replaceChildren(style, panel);

  function applyHostPosition(): void {
    if (state.left != null && state.top != null) {
      const rect = host!.getBoundingClientRect();
      const w = rect.width || 300;
      const h = rect.height || 120;
      const left = clamp(state.left, 0, Math.max(0, window.innerWidth - w));
      const top = clamp(state.top, 0, Math.max(0, window.innerHeight - h));
      state = { ...state, left, top };
      Object.assign(host!.style, {
        left: `${left}px`,
        top: `${top}px`,
        right: "auto",
        bottom: "auto",
      });
    } else {
      Object.assign(host!.style, {
        left: "auto",
        top: "auto",
        right: "12px",
        bottom: "12px",
      });
    }
  }

  function applyPanelChrome(): void {
    panel.classList.toggle("minimized", state.minimized);
    btnMin.textContent = state.minimized ? "+" : "−";
    btnMin.title = state.minimized ? "Expand" : "Minimize";
    host!.style.display = state.hidden ? "none" : "";
    syncFab();
  }

  function syncFab(): void {
    if (!fabWrap) {
      fabWrap = document.createElement("div");
      fabWrap.id = FAB_ID;
      Object.assign(fabWrap.style, {
        position: "fixed",
        zIndex: "2147483646",
        right: "12px",
        bottom: "12px",
        pointerEvents: "none",
      });
      const fab = document.createElement("button");
      fab.type = "button";
      fab.textContent = "Exposure";
      Object.assign(fab.style, {
        pointerEvents: "auto",
        border: "none",
        borderRadius: "999px",
        padding: "8px 14px",
        fontSize: "12px",
        fontWeight: "600",
        cursor: "pointer",
        background: "linear-gradient(135deg, #34d399, #38bdf8)",
        color: "#04120a",
        boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
      });
      fab.addEventListener("click", () => {
        state = { ...state, hidden: false };
        scheduleSave(state);
        applyPanelChrome();
        applyHostPosition();
      });
      fabWrap.appendChild(fab);
      document.documentElement.appendChild(fabWrap);
    }
    fabWrap.style.display = state.hidden ? "block" : "none";
  }

  btnMin.addEventListener("click", (e) => {
    e.stopPropagation();
    state = { ...state, minimized: !state.minimized };
    scheduleSave(state);
    applyPanelChrome();
  });

  btnClose.addEventListener("click", (e) => {
    e.stopPropagation();
    state = { ...state, hidden: true };
    scheduleSave(state);
    applyPanelChrome();
  });

  let dragStartX = 0;
  let dragStartY = 0;
  let originLeft = 0;
  let originTop = 0;
  let dragging = false;

  function onPointerMove(ev: PointerEvent): void {
    if (!dragging) return;
    const dx = ev.clientX - dragStartX;
    const dy = ev.clientY - dragStartY;
    const rect = host!.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    let left = originLeft + dx;
    let top = originTop + dy;
    left = clamp(left, 0, Math.max(0, window.innerWidth - w));
    top = clamp(top, 0, Math.max(0, window.innerHeight - h));
    state = { ...state, left, top };
    Object.assign(host!.style, {
      left: `${left}px`,
      top: `${top}px`,
      right: "auto",
      bottom: "auto",
    });
  }

  function onPointerUp(): void {
    if (!dragging) return;
    dragging = false;
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", onPointerUp);
    scheduleSave(state);
  }

  titlebar.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const rect = host!.getBoundingClientRect();
    if (state.left == null || state.top == null) {
      state = { ...state, left: rect.left, top: rect.top };
      Object.assign(host!.style, {
        left: `${rect.left}px`,
        top: `${rect.top}px`,
        right: "auto",
        bottom: "auto",
      });
    }
    originLeft = state.left!;
    originTop = state.top!;
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
  });

  window.addEventListener(
    "resize",
    () => {
      applyHostPosition();
    },
    { passive: true },
  );

  applyHostPosition();
  applyPanelChrome();

  return {
    setBodyHtml(html: string) {
      body.innerHTML = html;
    },
    setBodyText(text: string) {
      body.textContent = text;
    },
  };
}
