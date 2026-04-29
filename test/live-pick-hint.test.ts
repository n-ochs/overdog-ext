import { describe, expect, it } from "vitest";
import { buildLivePickHint, parseJsonBodyForLivePickHint } from "../src/shared/live-pick-hint.js";

describe("buildLivePickHint", () => {
  it("returns a hint from real-shaped draft JSON (no mocks)", () => {
    const url = "https://api.underdogfantasy.com/v1/draft_entries/abc/pick";
    const body = {
      draft_entry_id: "11111111-1111-4111-8111-111111111111",
      appearance_id: "22222222-2222-4222-8222-222222222222",
    };
    const hint = buildLivePickHint(url, body);
    expect(hint).not.toBeNull();
    expect(hint?.appearanceIds).toContain("22222222-2222-4222-8222-222222222222");
    expect(hint?.draftEntryIds).toContain("11111111-1111-4111-8111-111111111111");
  });

  it("returns null when URL does not look like draft traffic", () => {
    const url = "https://stats.underdogfantasy.com/v1/slates/x/players";
    const hint = buildLivePickHint(url, { appearance_id: "22222222-2222-4222-8222-222222222222" });
    expect(hint).toBeNull();
  });

  it("walks nested arrays in payloads", () => {
    const url = "https://underdogfantasy.com/draft/pick";
    const body = {
      items: [
        { appearance_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
        { draft_entry_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" },
      ],
    };
    const hint = buildLivePickHint(url, body);
    expect(hint).not.toBeNull();
    expect(hint?.appearanceIds).toContain("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    expect(hint?.draftEntryIds).toContain("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  });

  it("parses JSON text without mocking parse", () => {
    const url = "https://underdogfantasy.com/beta/entries/zzz/draft";
    const text = JSON.stringify({
      pick: { appearance_id: "33333333-3333-4333-8333-333333333333" },
      draft_entry_id: "44444444-4444-4444-8444-444444444444",
    });
    const hint = parseJsonBodyForLivePickHint(url, text);
    expect(hint).not.toBeNull();
    expect(hint?.appearanceIds).toContain("33333333-3333-4333-8333-333333333333");
    expect(hint?.draftEntryIds).toContain("44444444-4444-4444-8444-444444444444");
  });
});
