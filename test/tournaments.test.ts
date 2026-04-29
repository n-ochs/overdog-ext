import { describe, expect, it } from "vitest";
import { isLikelyTournamentUuid, tournamentDisplayName } from "../src/shared/tournaments.js";

describe("isLikelyTournamentUuid", () => {
  it("accepts standard UUID lowercase", () => {
    expect(isLikelyTournamentUuid("8f9df7e5-d6ab-4a51-87e1-f91f5c806912")).toBe(true);
  });

  it("rejects human-readable slugs", () => {
    expect(isLikelyTournamentUuid("tourney-little")).toBe(false);
    expect(isLikelyTournamentUuid("Best Ball")).toBe(false);
  });
});

describe("tournamentDisplayName", () => {
  it("uses the user label when set", () => {
    const labels = { "8f9df7e5-d6ab-4a51-87e1-f91f5c806912": "My BBM draft" };
    expect(tournamentDisplayName("8f9df7e5-d6ab-4a51-87e1-f91f5c806912", labels)).toBe(
      "My BBM draft",
    );
  });

  it("passes through non-uuid values", () => {
    expect(tournamentDisplayName("tourney-little", {})).toBe("tourney-little");
  });

  it("shows a short placeholder for unnamed uuid keys", () => {
    expect(tournamentDisplayName("8f9df7e5-d6ab-4a51-87e1-f91f5c806912", {})).toBe(
      "Contest 8f9df7e5…",
    );
  });
});
