import { describe, expect, it } from "vitest";
import { DEFAULT_API_SETTINGS } from "../src/shared/types.js";

function buildPlayersUrl(s: typeof DEFAULT_API_SETTINGS): string {
  const q = new URLSearchParams({
    product: s.product,
    product_experience_id: s.productExperienceId,
    state_config_id: s.stateConfigId,
  });
  return `https://stats.underdogfantasy.com/v1/slates/${s.slateId}/players?${q}`;
}

function buildAppearancesUrl(s: typeof DEFAULT_API_SETTINGS): string {
  const q = new URLSearchParams({
    product: s.product,
    product_experience_id: s.productExperienceId,
    state_config_id: s.stateConfigId,
  });
  return `https://stats.underdogfantasy.com/v1/slates/${s.slateId}/scoring_types/${s.scoringTypeId}/appearances?${q}`;
}

describe("Underdog stats API (real HTTP, no mocks)", () => {
  it("fetches players and appearances JSON from public endpoints", async () => {
    const s = DEFAULT_API_SETTINGS;
    const [playersRes, appearancesRes] = await Promise.all([
      fetch(buildPlayersUrl(s)),
      fetch(buildAppearancesUrl(s)),
    ]);
    expect(playersRes.ok).toBe(true);
    expect(appearancesRes.ok).toBe(true);
    const players = (await playersRes.json()) as { players?: unknown[] };
    const appearances = (await appearancesRes.json()) as { appearances?: unknown[] };
    expect(Array.isArray(players.players)).toBe(true);
    expect((players.players ?? []).length).toBeGreaterThan(10);
    expect(Array.isArray(appearances.appearances)).toBe(true);
    expect((appearances.appearances ?? []).length).toBeGreaterThan(10);
  });
});
