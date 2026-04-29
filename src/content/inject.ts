import { INJECT_MSG_SOURCE } from "../shared/messages.js";
import { buildLivePickHint } from "../shared/live-pick-hint.js";

const orig = window.fetch.bind(window);
window.fetch = async function fetchPatched(
  ...args: Parameters<typeof fetch>
): Promise<Response> {
  const input = args[0];
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input instanceof Request
          ? input.url
          : String(input);
  const response = await orig(...args);
  try {
    const ct = response.headers.get("content-type") ?? "";
    if (!ct.includes("application/json")) return response;
    const clone = response.clone();
    const text = await clone.text();
    if (text.length > 750_000) return response;
    const data = JSON.parse(text) as unknown;
    const hint = buildLivePickHint(url, data);
    if (hint) {
      window.postMessage(
        {
          source: INJECT_MSG_SOURCE,
          kind: "live_pick_hint",
          hint,
        },
        "*",
      );
    }
  } catch {
    /* ignore malformed JSON or parse errors */
  }
  return response;
};
